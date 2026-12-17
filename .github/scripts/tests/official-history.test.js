const test = require('node:test');
const assert = require('node:assert/strict');
const { createExecutionContext } = require('../core/execution-context');
const { createPublicationIdentity, SUITE_IDS } = require('../core/suite-execution');
const { buildHistoricalRecord, appendHistoricalRecord } = require('../core/official-history');
const config = require('../../config/official-reporting.json');

function fixture({release = false, failed = false, runId = '123', attempt = '1'} = {}) {
    const eventPayload = release ? {created:true, deleted:false, forced:false} : {};
    const env = {
        GITHUB_ACTIONS: 'true', GITHUB_WORKFLOW: '📊 Official Reporting Execution',
        QA_OFFICIAL_HISTORY_WRITE: 'true', GITHUB_REPOSITORY: 'owner/repo',
        GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: attempt, GITHUB_RUN_NUMBER: '22',
        GITHUB_SHA: 'a'.repeat(40), GITHUB_EVENT_NAME: release ? 'push' : 'schedule',
        GITHUB_REF: release ? 'refs/tags/v0.8.0' : 'refs/heads/main'
    };
    const context = createExecutionContext({
        eventName: env.GITHUB_EVENT_NAME, ref: env.GITHUB_REF, sha: env.GITHUB_SHA,
        repository: env.GITHUB_REPOSITORY, runId, runAttempt: attempt, runNumber: '22',
        eventPayload, config
    });
    const identity = createPublicationIdentity(context);
    const suites = SUITE_IDS.map(suiteId => {
        const isFailed = failed && suiteId === 'end-to-end';
        const status = isFailed ? 'FAILED' : 'PASSED';
        const metrics = { total: 10, executed: 9, passed: isFailed ? 8 : 9, failed: isFailed ? 1 : 0, skipped: 1,
            ...(suiteId === 'reporting-integration' ? { cancelled: 0, todo: 0, ordinaryFailed: 0, executionErrorCount: 0 } : { flaky: 0 }) };
        const timing = { startedAt: '2026-12-17T01:00:00Z', completedAt: '2026-12-17T01:00:10Z', durationMs: 10000, exitCode: isFailed ? 1 : 0 };
        const commonSummary = { ...identity, schemaVersion:'1.0.0', suiteId, status, metrics,
            execution: {...identity, ...timing, browser:'chromium', environment:'qa'},
            availability: { results:true, metrics:true, executionTiming:true }, readyForReportingValidation:true };
        return {...identity, ...timing, suiteId, status, metrics, report: {available:true},
            standardizedReport: {available:true, ready:true, commonSummary}};
    });
    const manifest = {...identity, schemaVersion:'1.0.0', commonSummarySchemaVersion:'1.0.0',
        publicationPolicy: context.publicationPolicy, historicalRetentionEligible:true, publicationEligible:true,
        complete:true, reportingDataAvailable:true, readyForReportingValidation:true, status:failed?'FAILED':'PASSED', suites};
    return { context, manifest, config, eventPayload, env };
}

test('HST-001 scheduled execution retains E2E metrics only', () => {
    const record = buildHistoricalRecord(fixture());
    assert.equal(record.executionType, 'SCHEDULED');
    assert.equal(record.total, 10);
    assert.equal(record.passRate, 90);
    assert.equal(record.durationSeconds, 10);
    assert.equal(record.flaky, 0);
    assert.equal(record.successful, true);
});
test('HST-002 release tag retained', () => {
    assert.equal(buildHistoricalRecord(fixture({release:true})).releaseTag, 'v0.8.0');
});
test('HST-003 valid failed tests retained', () => {
    const record = buildHistoricalRecord(fixture({failed:true}));
    assert.equal(record.failed, 1);
    assert.equal(record.successful, false);
});
for (const [name, change] of [
    ['local execution', f => {f.env.GITHUB_ACTIONS = 'false';}],
    ['manual execution', f => {f.env.GITHUB_EVENT_NAME = f.context.eventName = 'workflow_dispatch';}],
    ['pull request', f => {f.env.GITHUB_EVENT_NAME = f.context.eventName = 'pull_request';}],
    ['main push', f => {f.env.GITHUB_EVENT_NAME = f.context.eventName = 'push';}],
    ['invalid release event', f => {f.eventPayload.created = false;}],
    ['cancelled suite', f => {f.manifest.suites[1].status = 'CANCELLED';}],
    ['execution error', f => {f.manifest.suites[1].metrics.executionErrorCount = 1;}],
    ['missing results', f => {f.manifest.suites[0].standardizedReport.available = false;}],
    ['invalid counts', f => {f.manifest.suites[0].metrics.total = 0;}],
    ['wrong attempt', f => {f.manifest.runAttempt = '2';}],
    ['wrong commit', f => {f.manifest.suites[0].standardizedReport.commonSummary.execution.commitSha = 'b'.repeat(40);}],
    ['incomplete manifest', f => {f.manifest.complete = false;}]
]) {
    test('rejects ' + name, () => {
        const f = fixture({release:name === 'invalid release event'});
        change(f);
        assert.throws(() => buildHistoricalRecord(f));
    });
}
test('HST duplicate run ID, including rerun, is not appended', () => {
    const record = buildHistoricalRecord(fixture());
    const first = appendHistoricalRecord({runs:[]}, record);
    assert.equal(first.appended, true);
    const retry = appendHistoricalRecord(first.history, buildHistoricalRecord(fixture({attempt:'2'})));
    assert.equal(retry.appended, false);
    assert.equal(retry.history.runs.length, 1);
});
test('different runs with same commit are retained independently', () => {
    const a = buildHistoricalRecord(fixture());
    const b = buildHistoricalRecord(fixture({runId:'124', release:true}));
    assert.equal(appendHistoricalRecord({runs:[a]},b).history.runs.length, 2);
});
test('legacy or malformed official history is not overwritten', () => {
    const record = buildHistoricalRecord(fixture());
    assert.throws(() => appendHistoricalRecord({runs:[{total:10}]},record));
    assert.throws(() => appendHistoricalRecord({runs:[record, record]},record));
});

test('Playwright global errors and interrupted tests are not valid historical input', t => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    const { readPlaywrightMetrics } = require('../core/suite-execution');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'history-runner-'));
    t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
    const file = path.join(dir, 'results.json');
    const stats = {expected:1, unexpected:1, flaky:0, skipped:0};
    fs.writeFileSync(file, JSON.stringify({stats, suites:[], errors:[{message:'global error'}]}));
    assert.throws(() => readPlaywrightMetrics(file), /global execution errors/);
    fs.writeFileSync(file, JSON.stringify({stats, errors:[], suites:[{specs:[{tests:[{results:[{status:'interrupted'}]}]}]}]}));
    assert.throws(() => readPlaywrightMetrics(file), /interrupted/);
});