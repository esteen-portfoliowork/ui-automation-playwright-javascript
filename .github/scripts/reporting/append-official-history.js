// This is intentionally separate from the read-only trend generator.
const fs = require('node:fs');
const { buildHistoricalRecord, appendHistoricalRecord } = require('../core/official-history');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

try {
    const record = buildHistoricalRecord({
        context: read('official-reporting-results/execution-context.json'),
        manifest: read('official-reporting-results/multi-suite-manifest.json'),
        config: read('.github/config/official-reporting.json'),
        eventPayload: read(process.env.GITHUB_EVENT_PATH),
        env: process.env
    });
    const target = 'official-history-store/history/previous-summary.json';
    // Missing or malformed durable history must not be silently recreated.
    const result = appendHistoricalRecord(read(target), record);
    if (result.appended) {
        const temporary = target + '.tmp-' + process.pid;
        try {
            fs.writeFileSync(temporary, JSON.stringify(result.history, null, 2) + '\n', { flag: 'wx' });
            fs.renameSync(temporary, target);
        } finally {
            if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
        }
    }
    console.log(result.appended ? 'Official history record appended.' : 'Run already retained; no change.');
} catch (error) {
    console.error('Official history rejected: ' + error.message);
    process.exitCode = 1;
}
