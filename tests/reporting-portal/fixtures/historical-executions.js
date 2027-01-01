// Synthetic regression data only. Never copy to site/data.
const repository = 'owner/repo';
const suiteIds = ['end-to-end', 'reporting-integration', 'reporting-portal'];
const identity = (runId, releaseTag = null) => ({
    repository, runId, runAttempt: '1', publicationId: 'repo-' + runId + '-1',
    commitSha: 'a'.repeat(40), executionType: releaseTag ? 'RELEASE_TAG' : 'SCHEDULED', releaseTag
});
function execution(runId, releaseTag, day, failed, legacy = false) {
    const run = identity(runId, releaseTag);
    return {
        ...run, generatedAt: '2026-12-' + day + 'T00:00:00Z',
        suites: suiteIds.map(id => {
            const node = id === 'reporting-integration';
            if (legacy && id !== 'end-to-end') return {
                suiteId: id, available: false, status: null, metrics: null, reportUrl: null
            };
            return {
                suiteId: id, available: true, status: failed ? 'FAILED' : 'PASSED',
                metrics: {
                    total: 10, passed: failed ? 8 : 9, failed: failed ? 1 : 0,
                    skipped: 1, flaky: node ? null : 0,
                    cancelled: node ? 0 : null, todo: node ? 0 : null,
                    passRate: failed ? 80 : 90, failureRate: failed ? 10 : 0,
                    flakyRate: node ? null : 0, durationMs: 100
                },
                reportUrl: legacy ? null :
                    `reports/history/run-${runId}-attempt-1/${id}/index.html`
            };
        })
    };
}
const history = {
    schemaVersion: '1.0.0', available: true,
    execution: identity('102', 'v0.8.0'), historyUpdatedAt: '2026-12-25T00:00:00Z',
    executions: [
        execution('102', 'v0.8.0', '24', false),
        execution('101', null, '23', true),
        execution('100', null, '22', false, true)
    ]
};
module.exports = { history };
