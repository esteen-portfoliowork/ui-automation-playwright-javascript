// Shared, versioned summary contract for official QA suite reports.
const assert = require('node:assert/strict');
const { createPublicationIdentity, SUITE_IDS, SUITE_STATUS } = require('./suite-execution');

const SCHEMA_VERSION = '1.0.0';
const BASE_COUNTS = ['total', 'executed', 'passed', 'failed', 'skipped'];
const METRIC_KEYS = [...BASE_COUNTS, 'flaky', 'cancelled', 'todo',
    'ordinaryFailed', 'executionErrorCount', 'passRate', 'failureRate',
    'flakyRate', 'skippedRate'];

function count(value, name) {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error(`Invalid suite metric: ${name}`);
    }
    return value;
}

function percentage(value, total) {
    return total === 0 ? null : Number((100 * value / total).toFixed(2));
}

function normalizeMetrics(report, suiteResult) {
    const metrics = Object.fromEntries(METRIC_KEYS.map(key => [key, null]));
    if (report.availability.metrics === false) {
        if (METRIC_KEYS.some(key => report.metrics?.[key] != null)) {
            throw new Error('Unavailable metrics must be null.');
        }
        return metrics;
    }
    const node = report.suiteId === 'reporting-integration';
    const supported = [...BASE_COUNTS, ...(node
        ? ['cancelled', 'todo', 'ordinaryFailed', 'executionErrorCount']
        : ['flaky'])];
    for (const key of supported) {
        metrics[key] = count(report.metrics?.[key], key);
        if (metrics[key] !== suiteResult.metrics?.[key]) {
            throw new Error(`Suite metric mismatch: ${key}`);
        }
    }
    for (const key of node ? ['flaky'] : ['cancelled', 'todo', 'ordinaryFailed', 'executionErrorCount']) {
        if (report.metrics?.[key] != null) throw new Error(`Unsupported suite metric: ${key}`);
    }
    const {total, executed, passed, failed, skipped, flaky, cancelled, todo, ordinaryFailed} = metrics;
    if (executed !== passed + failed + (flaky ?? 0) ||
        total !== executed + skipped + (cancelled ?? 0) + (todo ?? 0) ||
        (node && ordinaryFailed > failed)) {
        throw new Error('Suite metric totals are inconsistent.');
    }
    metrics.passRate = percentage(passed + (flaky ?? 0), total);
    metrics.failureRate = percentage(failed, total);
    metrics.skippedRate = percentage(skipped, total);
    metrics.flakyRate = node ? null : percentage(flaky, total);
    for (const key of ['passRate', 'failureRate', 'skippedRate', 'flakyRate']) {
        if (report.metrics?.[key] != null && report.metrics[key] !== metrics[key]) {
            throw new Error(`Suite rate mismatch: ${key}`);
        }
    }
    return metrics;
}

function buildCommonSummary({context, suiteResult, report}) {
    const identity = createPublicationIdentity(context);
    if (!SUITE_IDS.includes(report?.suiteId) || report.suiteId !== suiteResult?.suiteId) {
        throw new Error('Invalid suite identity.');
    }
    if (typeof report.generatedAt !== 'string' || !Number.isFinite(Date.parse(report.generatedAt))) {
        throw new Error('Invalid report generation timestamp.');
    }
    if (report.schemaVersion !== '1.0.0') throw new Error('Unsupported source report version.');
    for (const [key, value] of Object.entries(identity)) {
        if (suiteResult[key] !== value || report.execution?.[key] !== value) {
            throw new Error(`Suite execution identity mismatch: ${key}`);
        }
    }
    if (report.publicationId !== identity.publicationId) throw new Error('Suite publication identity mismatch.');
    if (!Object.values(SUITE_STATUS).includes(report.status) ||
        !Object.values(SUITE_STATUS).includes(suiteResult.status) ||
        (report.status !== suiteResult.status && report.status !== 'ERROR')) {
        throw new Error('Invalid or inconsistent suite status.');
    }
    for (const key of ['results', 'metrics', 'executionTiming']) {
        if (typeof report.availability?.[key] !== 'boolean') throw new Error(`Missing availability flag: ${key}`);
    }
    if (typeof report.readyForReportingValidation !== 'boolean' ||
        report.availability.results !== report.availability.metrics ||
        (report.availability.metrics && suiteResult.report?.available !== true)) {
        throw new Error('Invalid suite reporting availability.');
    }
    const metrics = normalizeMetrics(report, suiteResult);
    const node = report.suiteId === 'reporting-integration';
    const source = report.execution;
    const timing = report.availability.executionTiming;
    if (timing && (!Number.isFinite(Date.parse(source.startedAt)) ||
        !Number.isFinite(Date.parse(source.completedAt)) ||
        Date.parse(source.completedAt) < Date.parse(source.startedAt) ||
        !Number.isFinite(source.durationMs) || source.durationMs < 0)) {
        throw new Error('Invalid suite execution timing.');
    }
    for (const key of ['startedAt', 'completedAt', 'durationMs']) {
        if (timing && source[key] !== suiteResult[key]) throw new Error(`Suite timing mismatch: ${key}`);
    }
    const exitCode = suiteResult.exitCode ?? null;
    if (exitCode !== null && !Number.isSafeInteger(exitCode)) throw new Error('Invalid suite exit code.');
    for (const key of ['browser', 'environment', 'project', 'executionMode', 'nodeVersion', 'dataSource']) {
        if (source[key] != null && (typeof source[key] !== 'string' || !source[key].trim())) {
            throw new Error(`Invalid execution metadata: ${key}`);
        }
    }
    for (const key of ['workers', 'retries']) {
        if (source[key] != null) count(source[key], key);
    }
    if (source.fixtureBased != null && typeof source.fixtureBased !== 'boolean') {
        throw new Error('Invalid fixture-based metadata.');
    }
    if (source.exitCode != null && source.exitCode !== exitCode) throw new Error('Suite exit code mismatch.');
    if (report.readyForReportingValidation && (!report.availability.metrics || !timing ||
        !['PASSED', 'FAILED'].includes(report.status) || metrics.executed <= 0 ||
        (report.status === 'PASSED' && (exitCode !== 0 || metrics.failed !== 0)) ||
        (report.status === 'FAILED' && (exitCode === null || exitCode === 0 || metrics.failed === 0)))) {
        throw new Error('Invalid suite reporting readiness.');
    }
    return {
        schemaVersion: SCHEMA_VERSION,
        suiteId: report.suiteId,
        generatedAt: report.generatedAt,
        status: report.status,
        execution: {
            ...identity,
            runner: node ? 'node:test' : 'playwright',
            browser: node ? null : source.browser ?? null,
            environment: report.suiteId === 'end-to-end' ? source.environment ?? null : null,
            project: source.project ?? null,
            executionMode: source.executionMode ?? null,
            workers: source.workers ?? null,
            retries: source.retries ?? null,
            nodeVersion: node ? source.nodeVersion ?? null : null,
            dataSource: source.dataSource ?? null,
            fixtureBased: source.fixtureBased ?? null,
            startedAt: timing ? source.startedAt : null,
            completedAt: timing ? source.completedAt : null,
            durationMs: timing ? source.durationMs : null,
            exitCode
        },
        metrics,
        availability: {
            results: report.availability.results,
            metrics: report.availability.metrics,
            executionTiming: timing
        },
        metricAvailability: Object.fromEntries(METRIC_KEYS.map(key => [key, metrics[key] !== null])),
        readyForReportingValidation: report.readyForReportingValidation
    };
}

function attachCommonSummary(report, context, suiteResult) {
    return {...report, commonSummary: buildCommonSummary({report, context, suiteResult})};
}

function validateCommonSummary(report, context, suiteResult) {
    if (report.commonSummary?.schemaVersion !== SCHEMA_VERSION) {
        throw new Error('Missing or unsupported common summary schema version.');
    }
    const expected = buildCommonSummary({report, context, suiteResult});
    assert.deepStrictEqual(report.commonSummary, expected, 'Common summary does not match source report.');
    return expected;
}

module.exports = { SCHEMA_VERSION, METRIC_KEYS, buildCommonSummary, attachCommonSummary, validateCommonSummary };