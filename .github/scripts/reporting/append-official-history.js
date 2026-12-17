const fs = require('node:fs');
const { buildHistoricalRecord } = require('../core/official-history');
const { updateStore } = require('../core/persistent-history');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const directory = 'official-history-store/history';
const target = directory + '/official-history-store.json';
const legacy = directory + '/previous-summary.json';

try {
    const record = buildHistoricalRecord({
        context: read('official-reporting-results/execution-context.json'),
        manifest: read('official-reporting-results/multi-suite-manifest.json'),
        config: read('.github/config/official-reporting.json'),
        eventPayload: read(process.env.GITHUB_EVENT_PATH),
        env: process.env
    });
    const policy = read('.github/config/historical-retention.json');
    const migrating = !fs.existsSync(target);
    if (!migrating && fs.existsSync(legacy)) {
        throw new Error('Both legacy and authoritative historical files exist; investigate.');
    }
    // Neither missing storage nor a corrupted store can be silently reset.
    const previous = read(migrating ? legacy : target);
    const result = updateStore({ previous, legacy: migrating, record, policy });

    if (result.changed) {
        const temporary = target + '.tmp-' + process.pid;
        try {
            fs.writeFileSync(temporary, JSON.stringify(result.store, null, 2) + '\n', { flag: 'wx' });
            fs.renameSync(temporary, target);
        } finally {
            if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
        }
        // Both changes must be committed together by the retention job.
        if (migrating) fs.unlinkSync(legacy);
    }
    console.log('Historical storage: ' + JSON.stringify({
        migrated: migrating,
        appended: result.appended,
        changed: result.changed,
        pruned: result.pruned,
        archives: result.store.archives.length,
        activeRuns: result.store.runs.length,
        indexedRuns: result.store.runIndex.length
    }));
} catch (error) {
    console.error('Official history rejected: ' + error.message);
    process.exitCode = 1;
}