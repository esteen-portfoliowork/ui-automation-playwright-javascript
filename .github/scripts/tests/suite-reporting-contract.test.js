const test = require('node:test');
const assert = require('node:assert/strict');
const { createPublicationIdentity } = require('../core/suite-execution');
const { attachCommonSummary, validateCommonSummary, METRIC_KEYS } = require('../core/suite-reporting-contract');

function fixture(id = 'end-to-end') {
    const context = {
        repository: 'example/qa-framework', runId: '123', runAttempt: '1',
        executionType: 'SCHEDULED', commitSha: 'a'.repeat(40), releaseTag: null,
        officialReportingEligible: true, publicationEligible: true,
        historicalRetentionEligible: true, publicationPolicy: {status: 'ELIGIBLE'}
    };
    const identity = createPublicationIdentity(context);
    const node = id === 'reporting-integration';
    const metrics = {total: 10, executed: 9, passed: 9, failed: 0, skipped: 1,
        ...(node ? {flaky: null, cancelled: 0, todo: 0, ordinaryFailed: 0, executionErrorCount: 0} : {flaky: 0})};
    const timing = {startedAt: '2026-12-16T00:00:00.000Z', completedAt: '2026-12-16T00:00:01.000Z', durationMs: 1000};
    const suiteResult = {...identity, ...timing, suiteId: id, status: 'PASSED', exitCode: 0,
        metrics: {...metrics}, report: {available: true}};
    const report = {schemaVersion: '1.0.0', publicationId: identity.publicationId, suiteId: id,
        generatedAt: '2026-12-16T00:00:02.000Z', status: 'PASSED',
        execution: {...identity, ...timing, ...(node ? {nodeVersion: 'v22.16.0'} : {browser: 'chromium'}),
            ...(id === 'reporting-portal' ? {project: 'dashboard-chromium', dataSource: 'FIXTURE', fixtureBased: true} : {})},
        metrics, availability: {results: true, metrics: true, executionTiming: true},
        readyForReportingValidation: true, reports: {raw: {available: true}}, tests: [{name: 'fixture'}]};
    return {context, suiteResult, report};
}
function attach(f) { return attachCommonSummary(f.report, f.context, f.suiteResult); }
function validate(f, report = attach(f)) { return validateCommonSummary(report, f.context, f.suiteResult); }

test('USC-001: all three suites have identical summary keys', () => {
    const summaries = ['end-to-end', 'reporting-integration', 'reporting-portal'].map(id => validate(fixture(id)));
    for (const summary of summaries) {
        assert.deepEqual(Object.keys(summary), Object.keys(summaries[0]));
        assert.deepEqual(Object.keys(summary.execution), Object.keys(summaries[0].execution));
        assert.deepEqual(Object.keys(summary.metrics), METRIC_KEYS);
    }
});
test('USC-002: unsupported metrics are null and measured zeros remain zero', () => {
    const node = validate(fixture('reporting-integration'));
    assert.equal(node.metrics.flaky, null);
    assert.equal(node.metrics.flakyRate, null);
    assert.equal(node.metrics.cancelled, 0);
    assert.equal(node.metricAvailability.cancelled, true);
    assert.equal(node.metricAvailability.flaky, false);
    assert.equal(validate(fixture()).metrics.cancelled, null);
});
test('USC-003: unavailable metrics are all null', () => {
    const f = fixture();
    f.report.metrics = null;
    f.report.availability.results = f.report.availability.metrics = false;
    f.report.status = 'ERROR'; f.report.readyForReportingValidation = false;
    const s = validate(f);
    assert.ok(Object.values(s.metrics).every(v => v === null));
});
test('USC-004: preserve original evidence', () => {
    const f = fixture('reporting-portal');
    const original = structuredClone(f.report);
    const {commonSummary, ...legacy} = attach(f);
    assert.deepEqual(legacy, original);
    assert.equal(commonSummary.execution.fixtureBased, true);
});
test('USC-005: rejects unsupported common version', () => {
    const f = fixture(), report = attach(f);
    report.commonSummary.schemaVersion = '2.0.0';
    assert.throws(() => validate(f, report), /schema version/);
});
test('USC-006: rejects missing common summary', () => {
    const f = fixture();
    assert.throws(() => validate(f, f.report), /schema version/);
});
test('USC-007: rejects unsupported source version', () => {
    const f = fixture(); f.report.schemaVersion = '2.0.0';
    assert.throws(() => attach(f), /source report version/);
});
for (const [i, key, value] of [
    [8, 'publicationId', 'different'], [9, 'runId', '456'], [10, 'runAttempt', '2'],
    [11, 'commitSha', 'b'.repeat(40)], [12, 'repository', 'other/repo'],
    [13, 'executionType', 'RELEASE_TAG'], [14, 'releaseTag', 'v1.0.0']
]) {
    test(`USC-${String(i).padStart(3, '0')}: rejects mismatched ${key}`, () => {
        const f = fixture(); f.report.execution[key] = value;
        assert.throws(() => attach(f), /identity mismatch/);
    });
}
test('USC-015: rejects mismatched suite metrics', () => {
    const f = fixture(); f.report.metrics.passed = 8;
    assert.throws(() => attach(f), /metric mismatch/);
});
test('USC-016: rejects negative counts', () => {
    const f = fixture(); f.report.metrics.failed = -1;
    assert.throws(() => attach(f), /Invalid suite metric/);
});
test('USC-017: rejects impossible totals even if both sources agree', () => {
    const f = fixture(); f.report.metrics.total = f.suiteResult.metrics.total = 11;
    assert.throws(() => attach(f), /totals are inconsistent/);
});
test('USC-018: rejects tampered common metrics', () => {
    const f = fixture(), report = attach(f); report.commonSummary.metrics.total = 99;
    assert.throws(() => validate(f, report), /does not match source/);
});
test('USC-019: pass rate preserves Playwright flaky convention', () => {
    const f = fixture();
    Object.assign(f.report.metrics, {passed: 8, flaky: 1});
    Object.assign(f.suiteResult.metrics, {passed: 8, flaky: 1});
    assert.equal(validate(f).metrics.passRate, 90);
});
test('USC-020: rejects fabricated Node flaky metric', () => {
    const f = fixture('reporting-integration'); f.report.metrics.flaky = 0;
    assert.throws(() => attach(f), /Unsupported suite metric/);
});
test('USC-021: preserves zero duration and rejects inconsistent timing', () => {
    const f = fixture(); f.report.execution.durationMs = f.suiteResult.durationMs = 0;
    assert.equal(validate(f).execution.durationMs, 0);
    f.report.execution.durationMs = 5;
    assert.throws(() => attach(f), /timing mismatch/);
});
test('USC-022: valid failed tests remain report-ready', () => {
    const f = fixture();
    f.report.status = f.suiteResult.status = 'FAILED'; f.suiteResult.exitCode = 1;
    Object.assign(f.report.metrics, {passed: 8, failed: 1});
    Object.assign(f.suiteResult.metrics, {passed: 8, failed: 1});
    assert.equal(validate(f).readyForReportingValidation, true);
});