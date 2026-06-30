export function mergeCandidates(recordsList) {
  const candidatesMap = new Map();

  // Helper to find a unique key (email) for grouping
  function getCandidateKey(record) {
    return record.emails && record.emails[0] ? record.emails[0] : null;
  }

  // Iterate over every record from every source
  recordsList.forEach(record => {
    const key = getCandidateKey(record);
    if (!key) return; // Skip if no primary email found to bind them

    if (!candidatesMap.has(key)) {
      // Initialize an empty canonical profile structure
      candidatesMap.set(key, {
        name: null,
        emails: [],
        phones: [],
        experience: [],
        skills: [],
        provenance: [],
        _confidences: {} // Track individual field confidences internally
      });
    }

    const canonical = candidatesMap.get(key);
    const sourceName = record._meta.source;
    const currentConfidence = record._meta.confidence;

    // 1. Merge Single-Value Fields (Name) using Highest Confidence Wins
    if (record.name) {
      const existingConf = canonical._confidences.name || 0;
      if (currentConfidence > existingConf) {
        canonical.name = record.name;
        canonical._confidences.name = currentConfidence;
        
        // Log provenance
        canonical.provenance.push({ field: 'name', source: sourceName, method: 'highest_confidence_win' });
      }
    }

    // 2. Merge Arrays (Emails, Phones, Skills) with Deduplication
    record.emails.forEach(email => {
      if (!canonical.emails.includes(email)) {
        canonical.emails.push(email);
        canonical.provenance.push({ field: 'emails', source: sourceName, method: 'append' });
      }
    });

    record.phones.forEach(phone => {
      if (phone && !canonical.phones.includes(phone)) {
        canonical.phones.push(phone);
        canonical.provenance.push({ field: 'phones', source: sourceName, method: 'append' });
      }
    });

    record.skills.forEach(skill => {
      if (!canonical.skills.includes(skill)) {
        canonical.skills.push(skill);
        canonical.provenance.push({ field: 'skills', source: sourceName, method: 'keyword_extraction' });
      }
    });

    // 3. Merge Complex Arrays (Experience)
    record.experience.forEach(exp => {
      // Basic deduplication check by company name
      const exists = canonical.experience.some(e => e.company === exp.company);
      if (!exists) {
        canonical.experience.push(exp);
        canonical.provenance.push({ field: 'experience', source: sourceName, method: 'structured_append' });
      }
    });
  });

  // Calculate overall confidence for each merged profile
  const mergedProfiles = Array.from(candidatesMap.values()).map(profile => {
    // Basic calculation: average of the single field confidences, or default baseline
    const confValues = Object.values(profile._confidences);
    const overall_confidence = confValues.length > 0 
      ? parseFloat((confValues.reduce((a, b) => a + b, 0) / confValues.length).toFixed(2))
      : 0.5;

    return {
      ...profile,
      overall_confidence
    };
  });

  return mergedProfiles;
}