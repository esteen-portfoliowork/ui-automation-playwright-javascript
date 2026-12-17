// Validate an already downloaded snapshot. This command never writes history.
const fs = require('node:fs');
const { validateStore, validateLegacyHistory } = require('../core/persistent-history');

try {
    const file = process.argv[2];
    const repository = process.env.GITHUB_REPOSITORY;
    if (!file || !repository) throw new Error('Snapshot path and repository identity are required.');
    const snapshot = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (process.argv[3] === '--legacy') {
        validateLegacyHistory(snapshot, repository);
        console.log('Validated legacy Ticket 10 history snapshot.');
    } else {
        validateStore(snapshot, repository);
        console.log('Validated persistent official history snapshot.');
    }
} catch (error) {
    console.error('Historical storage validation failed: ' + error.message);
    process.exitCode = 1;
}
