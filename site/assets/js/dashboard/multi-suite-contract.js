// Shared data contract: used by the official builder and the browser.
export const SUITES = Object.freeze([
    { id: 'end-to-end', title: 'End-to-End', runner: 'playwright' },
    { id: 'reporting-integration', title: 'Reporting Integration', runner: 'node:test' },
    { id: 'reporting-portal', title: 'Reporting Portal', runner: 'playwright' }
]);
export const IDENTITY_KEYS = [
    'publicationId', 'repository', 'runId', 'runAttempt',
    'commitSha', 'executionType', 'releaseTag'
];
export const COUNT_KEYS = ['total', 'executed', 'passed', 'failed', 'skipped'];
export const STABLE_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = v => Number.isSafeInteger(v) && v >= 0;
const positiveId = v => typeof v === 'string' && /^[1-9]\d*$/.test(v);
const date = v => typeof v === 'string' && Number.isFinite(Date.parse(v));
export const percentage = (n, total) => total === 0 ? null : Number((100 * n / total).toFixed(2));
export const sameIdentity = (a, b) => object(a) && object(b) &&
    IDENTITY_KEYS.every(key => Object.hasOwn(a, key) && Object.hasOwn(b, key) && a[key] === b[key]);

export function validIdentity(identity) {
    return object(identity) &&
        typeof identity.repository === 'string' && /^[\w.-]+\/[\w.-]+$/.test(identity.repository) &&
        positiveId(identity.runId) && positiveId(identity.runAttempt) &&
        identity.publicationId === identity.repository.split('/').pop() + '-' + identity.runId + '-' + identity.runAttempt &&
        typeof identity.commitSha === 'string' && /^[a-f0-9]{40}$/i.test(identity.commitSha) &&
        ((identity.executionType === 'SCHEDULED' && identity.releaseTag === null) ||
            (identity.executionType === 'RELEASE_TAG' && typeof identity.releaseTag === 'string' && STABLE_TAG.test(identity.releaseTag)));
}

function validVersion(version, identity) {
    if (!object(version)) return false;
    if (identity.executionType === 'RELEASE_TAG') {
        return version.source === 'RELEASE_TAG' && version.value === identity.releaseTag;
    }
    return (version.source === 'REACHABLE_STABLE_TAG' && typeof version.value === 'string' && STABLE_TAG.test(version.value)) ||
        (version.source === 'UNAVAILABLE' && version.value === null);
}

export function validSuite(row, definition, identity, generatedAt) {
    if (!object(row) || row.suiteId !== definition.id || row.runner !== definition.runner ||
        row.available !== true || !sameIdentity(row.execution, identity) ||
        !['PASSED', 'FAILED'].includes(row.status) ||
        !date(row.startedAt) || !date(row.completedAt) || !date(generatedAt) ||
        Date.parse(row.startedAt) > Date.parse(row.completedAt) ||
        Date.parse(row.completedAt) > Date.parse(generatedAt) ||
        !Number.isFinite(row.durationMs) || row.durationMs < 0 || !object(row.metrics)) return false;
    const m = row.metrics;
    if (!COUNT_KEYS.every(key => count(m[key])) || m.executed <= 0 ||
        !Number.isFinite(m.passRate) || m.passRate < 0 || m.passRate > 100) return false;
    const node = definition.runner === 'node:test';
    if (node ? (m.flaky !== null || !count(m.cancelled) || !count(m.todo) || m.cancelled !== 0)
        : (!count(m.flaky) || m.cancelled !== null || m.todo !== null)) return false;
    if (m.executed !== m.passed + m.failed + (node ? 0 : m.flaky) ||
        m.total !== m.executed + m.skipped + (node ? m.cancelled + m.todo : 0) ||
        m.passRate !== percentage(m.passed + (node ? 0 : m.flaky), m.total)) return false;
    return row.status === (m.failed > 0 ? 'FAILED' : 'PASSED');
}

// Only calculate overall metrics when every required suite is available.
// Runner-specific counts are explicitly scoped (never coerce unsupported suite values to zero).
export function summarizeSuites(rows) {
    if (rows.length !== SUITES.length || rows.some(row => row.available !== true)) return null;
    const counts = Object.fromEntries(COUNT_KEYS.map(key => [
        key, rows.reduce((sum, row) => sum + row.metrics[key], 0)
    ]));
    const playwrightFlaky = rows.filter(row => row.runner === 'playwright').reduce((sum, row) => sum + row.metrics.flaky, 0);
    const nodeTodo = rows.filter(row => row.runner === 'node:test').reduce((sum, row) => sum + row.metrics.todo, 0);
    const nodeCancelled = rows.filter(row => row.runner === 'node:test').reduce((sum, row) => sum + row.metrics.cancelled, 0);
    const successful = counts.passed + playwrightFlaky;
    if (![...Object.values(counts), successful, playwrightFlaky, nodeTodo, nodeCancelled].every(count)) return null;
    return {
        status: rows.some(row => row.status === 'FAILED') ? 'FAILED' : 'PASSED',
        ...counts, successful, playwrightFlaky, nodeTodo, nodeCancelled,
        passRate: percentage(successful, counts.total)
    };
}

function unavailable() {
    return {
        available: false, state: 'UNAVAILABLE', execution: null, version: null,
        completedAt: null, overall: null, availableSuites: 0,
        suites: SUITES.map(suite => ({ suiteId: suite.id, runner: suite.runner, available: false }))
    };
}

// A browser may see missing or damaged records. Never substitute zero or
// combine a suite from another run. The publication builder rejects partial data.
export function readMultiSuiteDashboard(data) {
    if (!object(data) || data.schemaVersion !== '1.0.0' || data.available !== true ||
        !validIdentity(data.execution) || !positiveId(data.execution.runNumber) ||
        data.execution.eventName !== (data.execution.executionType === 'SCHEDULED' ? 'schedule' : 'push') ||
        !date(data.generatedAt) || !validVersion(data.version, data.execution) ||
        !Array.isArray(data.suites) ||
        data.suites.some(row => !object(row) || !SUITES.some(suite => suite.id === row.suiteId))) return unavailable();

    const rows = SUITES.map(definition => {
        const matching = data.suites.filter(row => row.suiteId === definition.id);
        return matching.length === 1 && validSuite(matching[0], definition, data.execution, data.generatedAt)
            ? matching[0] : { suiteId: definition.id, runner: definition.runner, available: false };
    });
    const availableSuites = rows.filter(row => row.available).length;
    const expected = summarizeSuites(rows);
    const completedAt = expected ? new Date(Math.max(...rows.map(row => Date.parse(row.completedAt)))).toISOString() : null;
    const intact = expected && object(data.overall) &&
        Object.keys(expected).length === Object.keys(data.overall).length &&
        Object.entries(expected).every(([key, value]) => data.overall[key] === value) &&
        date(data.completedAt) && Date.parse(data.completedAt) === Date.parse(completedAt);

    return {
        available: true, state: intact ? 'COMPLETE' : 'PARTIAL',
        execution: data.execution, generatedAt: data.generatedAt, version: data.version,
        completedAt: intact ? completedAt : null,
        availableSuites, overall: intact ? expected : null, suites: rows
    };
}
