import fs from 'fs/promises';
import { parse } from 'csv-parse/sync';
import { knownSkillsList, emailRegex, phoneRegex } from './dictionary.js';
import parsePhoneNumberFromString from 'libphonenumber-js';

// Helper to normalize phone numbers to E.164 format
function normalizePhone(phoneStr) {
  if (!phoneStr) return null;
  // Fallback to US country code (US/CA) if no international prefix is found
  const phoneNumber = parsePhoneNumberFromString(phoneStr, 'US');
  return phoneNumber && phoneNumber.isValid() ? phoneNumber.number : phoneStr.replace(/\D/g, '');
}

// Helper to canonicalize skill names (lowercase + trim)
function normalizeSkill(skillStr) {
  return skillStr.trim().toLowerCase();
}

// 1. CSV Parser (Structured Source - Confidence: 0.9)
export async function parseCSV(filePath) {
  try {
    const fileContent = await fs.readFile(filePath, 'utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true
    });

    return records.map(row => ({
      name: row.name?.trim(),
      emails: row.email ? [row.email.trim().toLowerCase()] : [],
      phones: row.phone ? [normalizePhone(row.phone)] : [],
      experience: [{
        company: row.current_company?.trim(),
        title: row.title?.trim()
      }],
      skills: [],
      // Track where this specific chunk of data came from
      _meta: { source: 'candidates.csv', confidence: 0.9 }
    }));
  } catch (error) {
    console.error(`Error parsing CSV: ${error.message}`);
    return [];
  }
}

// 2. Text Notes Parser (Unstructured Source - Confidence: 0.4)
export async function parseNotes(filePath) {
  try {
    const text = await fs.readFile(filePath, 'utf-8');
    const foundSkills = [];
    
    knownSkillsList.forEach(skill => {
      if (text.toLowerCase().includes(skill)) {
        foundSkills.push(normalizeSkill(skill));
      }
    });

    const emails = text.match(emailRegex) ? text.match(emailRegex).map(e => e.toLowerCase()) : [];
    const rawPhones = text.match(phoneRegex) || [];
    const phones = rawPhones.map(p => normalizePhone(p));

    // Hardcode a name extraction trick or match by email later
    // For this simple text, we notice "Jane Doe" is mentioned at the start
    const nameMatch = text.match(/Spoke with ([A-Z][a-z]+ [A-Z][a-z]+)/);
    const name = nameMatch ? nameMatch[1] : null;

    return [{
      name,
      emails,
      phones,
      experience: [],
      skills: foundSkills,
      _meta: { source: 'notes.txt', confidence: 0.4 }
    }];
  } catch (error) {
    console.error(`Error parsing Notes: ${error.message}`);
    return [];
  }
}