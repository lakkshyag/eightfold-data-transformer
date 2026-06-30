function getValueByPath(obj, path) {
  if (!path) return null;
  if (path.includes('[')) {
    const [arrayName, indexPart] = path.split('[');
    const index = parseInt(indexPart.replace(']', ''), 10);
    return obj[arrayName]?.[index];
  }
  return obj[path];
}

export function projectProfile(canonicalProfile, config) {
  const projected = {};

  for (const field of config.fields) {
    const lookupPath = field.from || field.path;
    let value = getValueByPath(canonicalProfile, lookupPath);

    // 1. Handle Missing Values
    if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
      if (field.required && config.on_missing === 'error') {
        throw new Error(`Schema Validation Failure: Required field "${field.path}" is missing.`);
      }
      if (config.on_missing === 'omit') continue;
      value = null;
    }

    // 2. Normalization Toggles
    if (value && field.normalize === 'canonical' && Array.isArray(value)) {
      value = value.map(val => typeof val === 'string' ? val.toLowerCase().trim() : val);
    }

    // 3. Strict Validation Layer Against Requested Schema Types
    if (value !== null) {
      if (field.type === 'string' && typeof value !== 'string') {
        value = String(value); 
      } else if (field.type === 'string[]' && !Array.isArray(value)) {
        value = [String(value)]; 
      }
    }

    projected[field.path] = field.type === 'string[]' && value === null ? [] : value;
  }

  if (config.include_confidence) {
    projected.overall_confidence = canonicalProfile.overall_confidence;
    projected.provenance = canonicalProfile.provenance;
  }

  return projected;
}