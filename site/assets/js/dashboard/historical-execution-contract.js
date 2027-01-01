// Presentation-only history; neither quality gates nor retention are changed.
import { SUITES, validIdentity, percentage } from './multi-suite-contract.js';

export const HISTORY_METRICS = Object.freeze({
    passRate: 'Pass rate',
    failureRate: 'Failure rate',
    flakyRate: 'Flaky rate'
});
export const HISTORY_FIELDS = ['total', 'passed', 'failed', 'flaky', 'skipped',
    'cancelled', 'todo', ...Object.keys(HISTORY_METRICS), 'durationMs'];
export const archiveUrl = (run, suiteId) =>
    `reports/history/run-${run.runId}-attempt-${run.runAttempt}/${suiteId}/index.html`;
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const count = value => Number.isSafeInteger(value) && value >= 0;
const status = value => ['PASSED', 'FAILED'].includes(value);

function validSuite(suite, run, id) {
    if (!suite || suite.suiteId !== id ||
        ![null, archiveUrl(run, id)].includes(suite.reportUrl)) return false;
    if (suite.available === false) return suite.metrics === null && suite.status === null;
    const m = suite.metrics;
    if (suite.available !== true || !status(suite.status) || !m ||
        !['total', 'passed', 'failed', 'skipped'].every(k => count(m[k])) ||
        m.total <= 0 || !Number.isFinite(m.durationMs) || m.durationMs < 0) return false;
    const node = id === 'reporting-integration';
    if (node ? m.flaky !== null || m.flakyRate !== null ||
        !count(m.cancelled) || !count(m.todo) :
        !count(m.flaky) || m.cancelled !== null || m.todo !== null ||
        m.flakyRate !== percentage(m.flaky, m.total)) return false;
    return m.total === m.passed + m.failed + m.skipped +
        (m.flaky ?? 0) + (m.cancelled ?? 0) + (m.todo ?? 0) &&
        m.passRate === percentage(m.passed + (m.flaky ?? 0), m.total) &&
        m.failureRate === percentage(m.failed, m.total) &&
        suite.status === (m.failed ? 'FAILED' : 'PASSED');
}

export function validateHistoricalExecutions(data) {
    if (!data || data.schemaVersion !== '1.0.0' || !Array.isArray(data.executions)) return false;
    if (data.available === false) return data.execution === null &&
        data.historyUpdatedAt === null && data.executions.length === 0;
    if (data.available !== true || !validIdentity(data.execution) ||
        !date(data.historyUpdatedAt)) return false;
    const seen = new Set();
    for (const run of data.executions) {
        if (!validIdentity(run) || run.repository !== data.execution.repository ||
            !date(run.generatedAt) || Date.parse(run.generatedAt) > Date.parse(data.historyUpdatedAt) ||
            seen.has(run.publicationId) || !Array.isArray(run.suites) ||
            run.suites.length !== SUITES.length ||
            !SUITES.every(({ id }) => {
                const matches = run.suites.filter(s => s?.suiteId === id);
                return matches.length === 1 && validSuite(matches[0], run, id);
            })) return false;
        seen.add(run.publicationId);
    }
    return true;
}

export function selectHistoricalExecutions(data, {
    type = 'ALL', suiteId = 'end-to-end', release = 'ALL'
} = {}) {
    if (!validateHistoricalExecutions(data) || !data.available ||
        !['ALL', 'SCHEDULED', 'RELEASE_TAG'].includes(type) ||
        !SUITES.some(s => s.id === suiteId)) return [];
    return data.executions
        .filter(run => (type === 'ALL' || run.executionType === type) &&
            (release === 'ALL' || run.releaseTag === release))
        .map(run => ({ run, suite: run.suites.find(s => s.suiteId === suiteId) }))
        .sort((a, b) => Date.parse(b.run.generatedAt) - Date.parse(a.run.generatedAt) ||
            b.run.publicationId.localeCompare(a.run.publicationId));
}

export function historicalChartPoints(rows, metric, limit = 30) {
    if (!Object.hasOwn(HISTORY_METRICS, metric) || !Number.isSafeInteger(limit) || limit < 1)
        throw new Error('Invalid historical chart selection.');
    return rows.slice(0, limit).reverse().map(({ run, suite }) => ({
        publicationId: run.publicationId,
        label: `${new Date(run.generatedAt).toISOString().slice(0, 10)} · ${run.releaseTag ?? 'Scheduled'} · Run ${run.runId} / ${run.runAttempt}`,
        value: suite.metrics?.[metric] ?? null
    }));
}
