// Synthetic browser fixture. No official run or deployment is implied.
function createMultiSuiteData({ release = false } = {}) {
    const identity = {
        publicationId: 'qa-framework-123-2', repository: 'example/qa-framework',
        runId: '123', runAttempt: '2', commitSha: 'a'.repeat(40),
        executionType: release ? 'RELEASE_TAG' : 'SCHEDULED',
        releaseTag: release ? 'v0.8.0' : null
    };
    const startedAt = '2026-12-20T01:00:00.000Z';
    const completedAt = '2026-12-20T01:00:10.000Z';
    const suite = (suiteId, runner, status, metrics) => ({
        suiteId, runner, status, metrics, available: true, execution: { ...identity },
        startedAt, completedAt, durationMs: 10000
    });
    return {
        schemaVersion: '1.0.0', available: true,
        execution: { ...identity, eventName: release ? 'push' : 'schedule', runNumber: '7' },
        version: release ? { value: 'v0.8.0', source: 'RELEASE_TAG' } : { value: 'v0.7.1', source: 'REACHABLE_STABLE_TAG' },
        generatedAt: '2026-12-20T01:00:20.000Z', completedAt,
        overall: { status: 'FAILED', total: 35, executed: 32, passed: 30, failed: 1, skipped: 2, successful: 31, playwrightFlaky: 1, nodeTodo: 1, nodeCancelled: 0, passRate: 88.57 },
        suites: [
            suite('end-to-end', 'playwright', 'FAILED', {
                total: 10, executed: 9, passed: 7, failed: 1, skipped: 1, flaky: 1, cancelled: null, todo: null, passRate: 80
            }),
            suite('reporting-integration', 'node:test', 'PASSED', {
                total: 5, executed: 3, passed: 3, failed: 0, skipped: 1, flaky: null, cancelled: 0, todo: 1, passRate: 60
            }),
            suite('reporting-portal', 'playwright', 'PASSED', {
                total: 20, executed: 20, passed: 20, failed: 0, skipped: 0, flaky: 0, cancelled: null, todo: null, passRate: 100
            })
        ]
    };
}
module.exports = { createMultiSuiteData };
