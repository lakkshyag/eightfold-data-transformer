import fs from 'fs/promises';
import path from 'path';
import { parseCSV, parseNotes } from './parsers.js';
import { mergeCandidates } from './mergeEngine.js';
import { projectProfile } from './projection.js';

// Helper utility to collect multiple arguments following a flag
function getMultiArgValues(flag) {
  const values = [];
  const index = process.argv.indexOf(flag);
  if (index === -1) return values;

  // Gather all items after the flag until hitting the next flag or running out of args
  for (let i = index + 1; i < process.argv.length; i++) {
    if (process.argv[i].startsWith('--')) break;
    values.push(process.argv[i]);
  }
  return values;
}

async function runPipeline() {
  // Collect arrays of files dynamically
  const csvArgs = getMultiArgValues('--csv');
  const notesArgs = getMultiArgValues('--notes');
  const configArgs = getMultiArgValues('--config'); // Usually just one, but safe to grab

  const configPathString = configArgs[0];

  // Structural guard checks
  if (csvArgs.length === 0 || notesArgs.length === 0) {
    console.error(`
      Missing required execution arguments.
      Usage:
        node main.js --csv <file1.csv> <file2.csv> --notes <notes1.txt> <notes2.txt> --config <config.json>

      Example:
        node main.js --csv ./data/candidates.csv --notes ./data/notes.txt --config ./config.json
    `);
    process.exit(1);
  }

  // 1. Read Client Output Configuration
  let config = null;
  if (configPathString) {
    try {
      config = JSON.parse(await fs.readFile(path.resolve(configPathString), 'utf-8'));
    } catch (e) {
      console.error(`Critical Fault: Unable to parse config JSON file: ${e.message}`);
      process.exit(1);
    }
  }

  const allRawRecords = [];
  
  for (const csvFile of csvArgs) {
    try {
      const records = await parseCSV(path.resolve(csvFile));
      allRawRecords.push(...records);
      console.log(`Structured source ingested: ${csvFile} (${records.length} records).`);
    } catch (err) {
      console.error(`Robustness Warning: Bypassing CSV file "${csvFile}" due to error: ${err.message}`);
    }
  }
  
  for (const notesFile of notesArgs) {
    try {
      const records = await parseNotes(path.resolve(notesFile));
      allRawRecords.push(...records);
      console.log(`Unstructured source ingested: ${notesFile} (${records.length} records).`);
    } catch (err) {
      console.error(`Robustness Warning: Bypassing Notes file "${notesFile}" due to error: ${err.message}`);
    }
  }

  const canonicalProfiles = mergeCandidates(allRawRecords);
  
  // Requirement Check: Emit Default Schema Format
  console.log('=============================================');
  console.log('OUTPUT 1: DEFAULT CANONICAL PROFILE SCHEMA');
  console.log('=============================================');
  // Strip out the internal _confidences tracking variable for presentation
  const defaultSchemaView = canonicalProfiles.map(({ _confidences, ...cleanProfile }) => cleanProfile);
  console.log(JSON.stringify(defaultSchemaView, null, 2));

  // Requirement Check: Emit Custom Config Projection
  if (config) {
      console.log('\n=============================================');
      console.log('OUTPUT 2: CUSTOM CONFIG PROJECTED SCHEMA');
      console.log('=============================================');
      try {
        const customProjectedView = canonicalProfiles.map(profile => projectProfile(profile, config));
        console.log(JSON.stringify(customProjectedView, null, 2));
      } catch (validationError) {
        console.error(`Custom Projection Failed: ${validationError.message}`);
      }
  }
}

runPipeline();