# Multi-Source Candidate Data Transformer

A decoupled, scale-ready data pipeline built in Node.js designed to ingest structured (CSV) and unstructured (free-text recruiter notes) candidate records, deduplicate them into a unified canonical profile using Email as a strict primary key, and dynamically shape the output schema at runtime using a JSON configuration.

## Features & Architecture
- **Isolated Parsing (`parsers.js`)**: Robust data extractions utilizing streams for structured datasets and deterministic regex/whitelist dictionary matching for prose.
- **Deterministic Merge Engine (`mergeEngine.js`)**: Merges profiles with zero duplicate data. Implements a "Highest Confidence Wins" conflict resolution strategy (CSV baseline = 0.9, Text notes = 0.4) while preserving a full audit trail inside a `provenance` log.
- **Dynamic Projection Layer (`projection.js`)**: Reshapes canonical data structures into completely arbitrary layouts requested via dynamic runtime blueprints.

## Installation
Ensure you have Node.js installed (v18+ recommended).
```
npm install
```


## Running the Pipeline via CLI

Scenario A: Output the Default Canonical Schema Only
Omitting the `--config` flag forces the engine to gracefully degrade and emit only the core, un-manipulated system profile schema:
```
node main.js --csv ./data/candidates.csv ./data/candidates_engineering.csv --notes ./data/notes.txt ./data/recruiter_feedback.txt
```

Scenario B: Output with Dynamic Layout Transformation
To filter, rename, and transform fields dynamically using a runtime configuration blueprint, append the `--config` flag:
```
node main.js --csv ./data/candidates.csv ./data/candidates_engineering.csv --notes ./data/notes.txt ./data/recruiter_feedback.txt --config ./config.json
```