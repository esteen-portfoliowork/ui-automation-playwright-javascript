// Official history is a repository-wide, End-to-End-only series.
const assert = require('node:assert/strict');
const { evaluatePublicationEligibility, isValidReleaseTag } = require('./reporting-publication-policy');
const { createPublicationIdentity, SUITE_IDS } = require('./suite-execution');
const { SCHEMA_VERSION } = require('./suite-reporting-contract');
const { validateHistoricalRun } = require('./historical-data');
const { createSuiteHistoricalRecord, validateSuiteHistoricalRecord } = require('./suite-history');

const rate = (n, total) => Number((100 * n / total).toFixed(2));
const isCount = n => Number.isSafeInteger(n) && n >= 0;

function buildHistoricalRecord({ context, manifest, config, eventPayload, env }) {
    // Require the real official workflow invocation, not a local report command.
    if (env.GITHUB_ACTIONS !== 'true' ||
        env.GITHUB_WORKFLOW !== '📊 Official Reporting Execution' ||
        env.QA_OFFICIAL_HISTORY_WRITE !== 'true') {
        throw new Error('Official history writes are restricted to the official CI workflow.');
    }
    for (const [field, key] of Object.entries({
        repository: 'GITHUB_REPOSITORY', runId: 'GITHUB_RUN_ID',
        runAttempt: 'GITHUB_RUN_ATTEMPT', runNumber: 'GITHUB_RUN_NUMBER',
        commitSha: 'GITHUB_SHA', eventName: 'GITHUB_EVENT_NAME', ref: 'GITHUB_REF'
    })) {
        if (!env[key] || String(context[field]) !== env[key]) {
            throw new Error('Official history execution mismatch: ' + field);
        }
    }
    const decision = evaluatePublicationEligibility({
        executionContext: { ...context, eventPayload },
        config
    });
    if (!decision.historicalRetentionEligible) throw new Error(decision.reason);
    assert.deepStrictEqual(context.publicationPolicy, decision, 'Publication policy mismatch.');
    const identity = createPublicationIdentity(context);
    for (const [key, value] of Object.entries(identity)) {
        assert.equal(manifest[key], value, 'Manifest identity mismatch: ' + key);
    }
    assert.deepStrictEqual(manifest.publicationPolicy, decision, 'Manifest policy mismatch.');
    if (manifest.schemaVersion !== '1.0.0' ||
        manifest.commonSummarySchemaVersion !== SCHEMA_VERSION ||
        manifest.historicalRetentionEligible !== true ||
        manifest.publicationEligible !== true ||
        manifest.complete !== true || manifest.reportingDataAvailable !== true ||
        manifest.readyForReportingValidation !== true ||
        !['PASSED', 'FAILED'].includes(manifest.status) ||
        !Array.isArray(manifest.suites) || manifest.suites.length !== SUITE_IDS.length) {
        throw new Error('Official execution is incomplete or invalid.');
    }
    const summaries = SUITE_IDS.map(id => {
        const matches = manifest.suites.filter(s => s.suiteId === id);
        if (matches.length !== 1) throw new Error('Missing or duplicate suite: ' + id);
        const suite = matches[0];
        const report = suite.standardizedReport;
        const summary = report?.commonSummary;
        if (!summary || report.available !== true || report.ready !== true ||
            summary.schemaVersion !== SCHEMA_VERSION || summary.suiteId !== id ||
            !['PASSED', 'FAILED'].includes(suite.status) || suite.status !== summary.status ||
            summary.readyForReportingValidation !== true || suite.report?.available !== true ||
            summary.availability?.results !== true || summary.availability?.metrics !== true ||
            summary.availability?.executionTiming !== true) {
            throw new Error('Invalid completed suite: ' + id);
        }
        for (const [key, value] of Object.entries(identity)) {
            assert.equal(suite[key], value, 'Suite identity mismatch: ' + key);
            assert.equal(summary.execution?.[key], value, 'Summary identity mismatch: ' + key);
        }
        const node = id === 'reporting-integration';
        const fields = ['total', 'executed', 'passed', 'failed', 'skipped',
            ...(node ? ['cancelled', 'todo', 'ordinaryFailed', 'executionErrorCount'] : ['flaky'])];
        for (const key of fields) {
            if (!isCount(summary.metrics?.[key]) || summary.metrics[key] !== suite.metrics?.[key]) {
                throw new Error('Invalid suite count: ' + id + '.' + key);
            }
        }
        const m = summary.metrics;
        if (m.executed <= 0 || m.executed !== m.passed + m.failed + (m.flaky ?? 0) ||
            m.total !== m.executed + m.skipped + (m.cancelled ?? 0) + (m.todo ?? 0) ||
            (node && (m.cancelled !== 0 || m.executionErrorCount !== 0 || m.ordinaryFailed !== m.failed))) {
            throw new Error('Invalid test counts or execution errors: ' + id);
        }
        const e = summary.execution;
        if (!Number.isFinite(e.durationMs) || e.durationMs < 0 ||
            !Number.isFinite(Date.parse(e.startedAt)) || !Number.isFinite(Date.parse(e.completedAt)) ||
            Date.parse(e.completedAt) < Date.parse(e.startedAt) ||
            e.durationMs !== suite.durationMs || e.startedAt !== suite.startedAt ||
            e.completedAt !== suite.completedAt || e.exitCode !== suite.exitCode ||
            (suite.status === 'PASSED' ? e.exitCode !== 0 || m.failed !== 0 :
                !Number.isInteger(e.exitCode) || e.exitCode === 0 || m.failed === 0)) {
            throw new Error('Invalid timing or test outcome: ' + id);
        }
        return summary;
    });
    assert.equal(manifest.status, summaries.some(s => s.status === 'FAILED') ? 'FAILED' : 'PASSED');
    // ---------- Multi-Suite Historical Records ----------

    const suiteHistory = summaries.map(

        summary =>

            createSuiteHistoricalRecord(summary)
    );
    const e2e = summaries.find(summary => summary.suiteId === 'end-to-end');
    const m = e2e.metrics;
    const e = e2e.execution;
    const runNumber = Number(context.runNumber);
    if (!Number.isSafeInteger(runNumber) || runNumber < 1) throw new Error('Invalid run number.');
    return {
        schemaVersion: '2.0.0',
        suiteId: 'end-to-end',
        ...identity,
        suiteHistory,
        runNumber,
        runUrl: 'https://github.com/' + context.repository + '/actions/runs/' + identity.runId,
        eventName: context.eventName,
        browser: e.browser,
        environment: e.environment,
        status: e2e.status,
        total: m.total, passed: m.passed, failed: m.failed, flaky: m.flaky, skipped: m.skipped,
        passRate: rate(m.passed + m.flaky, m.total),
        failRate: rate(m.failed, m.total),
        flakyRate: rate(m.flaky, m.total),
        durationSeconds: e.durationMs / 1000,
        successful: e2e.status === 'PASSED',
        generatedAt: e.completedAt
    };
}

function validateOfficialRecord(run, index) {
    const error = validateHistoricalRun(run, index);
    if (error) throw new Error(error);
    if (!['1.0.0', '2.0.0'].includes(run.schemaVersion) || run.suiteId !== 'end-to-end' ||
        !/^[^/\s]+\/[^/\s]+$/.test(run.repository || '') ||
        !/^[1-9]\d*$/.test(run.runId || '') ||
        !/^[1-9]\d*$/.test(run.runAttempt || '') ||
        !/^[a-f0-9]{40}$/i.test(run.commitSha || '') ||
        !Number.isFinite(Date.parse(run.generatedAt)) ||
        !isCount(run.skipped) || run.passed + run.failed + run.flaky + run.skipped !== run.total ||
        run.passed + run.failed + run.flaky === 0 ||
        !Number.isFinite(run.durationSeconds) ||
        !['PASSED', 'FAILED'].includes(run.status) ||
        run.successful !== (run.status === 'PASSED') ||
        run.successful !== (run.failed === 0) ||
        run.passRate !== rate(run.passed + run.flaky, run.total) ||
        run.failRate !== rate(run.failed, run.total) || run.flakyRate !== rate(run.flaky, run.total) ||
        !(run.executionType === 'SCHEDULED' && run.eventName === 'schedule' && run.releaseTag === null ||
          run.executionType === 'RELEASE_TAG' && run.eventName === 'push' &&
          isValidReleaseTag(run.releaseTag))) {
        throw new Error('Invalid official historical record ' + (index + 1));
    }

    // ---------- Validate Multi-Suite History ----------

    if (run.schemaVersion === '2.0.0') {

        if (

            !Array.isArray(run.suiteHistory) ||

            run.suiteHistory.length !== SUITE_IDS.length
        ) {

            throw new Error(
                'Multi-suite historical data is incomplete.'
            );
        }

        for (const suiteId of SUITE_IDS) {

            const matches = run.suiteHistory.filter(

                suite => suite.suiteId === suiteId
            );

            if (matches.length !== 1) {

                throw new Error(
                    `Missing or duplicate historical suite: ${suiteId}`
                );
            }

            const suite = matches[0];

            validateSuiteHistoricalRecord(suite);

            for (const field of [

                'publicationId',

                'repository',

                'runId',

                'runAttempt',

                'commitSha',

                'executionType',

                'releaseTag'

            ]) {

                assert.equal(

                    suite[field],

                    run[field],

                    `Historical suite identity mismatch: ${field}`
                );
            }
        }

        const endToEnd = run.suiteHistory.find(

            suite => suite.suiteId === 'end-to-end'
        );

        for (const field of [

            'total',

            'passed',

            'failed',

            'flaky',

            'skipped'

        ]) {

            assert.equal(

                endToEnd.metrics[field],

                run[field],

                `End-to-End historical projection mismatch: ${field}`
            );
        }

        assert.equal(

            endToEnd.status,

            run.status
        );

        assert.equal(

            endToEnd.metrics.durationMs / 1000,

            run.durationSeconds
        );

        assert.equal(

            endToEnd.generatedAt,

            run.generatedAt
        );

        assert.equal(

            endToEnd.configuration.browser,

            run.browser
        );

        assert.equal(

            endToEnd.configuration.environment,

            run.environment
        );
    }
}

function appendHistoricalRecord(history, record) {
    if (!history || !Array.isArray(history.runs)) throw new Error('Invalid official history.');
    const seen = new Set();
    for (const [index, existing] of history.runs.entries()) {
        validateOfficialRecord(existing, index);
        if (existing.repository !== record.repository) throw new Error('Historical repository mismatch.');
        const key = existing.repository + ':' + existing.runId;
        if (seen.has(key)) throw new Error('Existing history contains duplicate run IDs.');
        seen.add(key);
    }
    validateOfficialRecord(record, history.runs.length);
    if (seen.has(record.repository + ':' + record.runId)) return { appended: false, history };
    // Keep the first valid attempt for each run ID, even if GitHub retries it later.
    const runs = [...history.runs, record].sort((a, b) =>
        Date.parse(a.generatedAt) - Date.parse(b.generatedAt) || a.runId.localeCompare(b.runId));
    return { appended: true, history: { ...history, runs } };
}

module.exports = { buildHistoricalRecord, appendHistoricalRecord, validateOfficialRecord };