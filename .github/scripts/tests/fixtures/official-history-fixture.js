const {

    createExecutionContext

} = require('../../core/execution-context');

const {

    createPublicationIdentity,

    SUITE_IDS

} = require('../../core/suite-execution');

const config = require(
    '../../../config/official-reporting.json'
);

// ---------- Historical Execution Fixture ----------

function fixture({

    release = false,

    failed = false,

    runId = '123',

    attempt = '1'

} = {}) {

    const eventPayload = release

        ? {
            created: true,
            deleted: false,
            forced: false
        }

        : {};

    const env = {

        GITHUB_ACTIONS: 'true',

        GITHUB_WORKFLOW:
            '📊 Official Reporting Execution',

        QA_OFFICIAL_HISTORY_WRITE: 'true',

        GITHUB_REPOSITORY: 'owner/repo',

        GITHUB_RUN_ID: runId,

        GITHUB_RUN_ATTEMPT: attempt,

        GITHUB_RUN_NUMBER: '22',

        GITHUB_SHA: 'a'.repeat(40),

        GITHUB_EVENT_NAME:
            release ? 'push' : 'schedule',

        GITHUB_REF:
            release
                ? 'refs/tags/v0.8.0'
                : 'refs/heads/main'
    };

    const context = createExecutionContext({

        eventName: env.GITHUB_EVENT_NAME,

        ref: env.GITHUB_REF,

        sha: env.GITHUB_SHA,

        repository: env.GITHUB_REPOSITORY,

        runId,

        runAttempt: attempt,

        runNumber: '22',

        eventPayload,

        config
    });

    const identity =
        createPublicationIdentity(context);

    // ---------- Standardized Suite Fixtures ----------

    const suites = SUITE_IDS.map(suiteId => {

        const nodeSuite =
            suiteId === 'reporting-integration';

        const portalSuite =
            suiteId === 'reporting-portal';

        const isFailed =

            failed &&
            suiteId === 'end-to-end';

        const status =

            isFailed ? 'FAILED' : 'PASSED';

        const total = 10;

        const passed = isFailed ? 8 : 9;

        const failedCount = isFailed ? 1 : 0;

        const skipped = 1;

        const flaky = nodeSuite ? null : 0;

        const metrics = {

            total,

            executed: 9,

            passed,

            failed: failedCount,

            skipped,

            flaky,

            cancelled:
                nodeSuite ? 0 : null,

            todo:
                nodeSuite ? 0 : null,

            ordinaryFailed:
                nodeSuite ? failedCount : null,

            executionErrorCount:
                nodeSuite ? 0 : null,

            passRate:

                Number((

                    (passed + (flaky ?? 0)) /
                    total * 100

                ).toFixed(2)),

            failureRate:

                Number((

                    failedCount /
                    total * 100

                ).toFixed(2)),

            flakyRate:

                nodeSuite

                    ? null

                    : Number((

                        flaky /
                        total * 100

                    ).toFixed(2)),

            skippedRate:

                Number((

                    skipped /
                    total * 100

                ).toFixed(2))
        };

        const timing = {

            startedAt:
                '2026-12-17T01:00:00Z',

            completedAt:
                '2026-12-17T01:00:10Z',

            durationMs: 10000,

            exitCode: isFailed ? 1 : 0
        };

        // ---------- Suite Execution Configuration ----------

        const executionConfiguration = {

            runner:

                nodeSuite

                    ? 'node:test'

                    : 'playwright',

            browser:

                nodeSuite

                    ? null

                    : 'chromium',

            environment:

                suiteId === 'end-to-end'

                    ? 'qa'

                    : null,

            project:

                nodeSuite

                    ? null

                    : portalSuite

                        ? 'dashboard-chromium'

                        : 'chromium',

            executionMode:

                nodeSuite

                    ? null

                    : 'headless',

            workers:

                nodeSuite ? null : 4,

            retries:

                nodeSuite ? null : 2,

            nodeVersion:

                nodeSuite ? '22.0.0' : null,

            dataSource: null,

            fixtureBased: null
        };

        // ---------- Standardized Common Summary ----------

        const commonSummary = {

            ...identity,

            schemaVersion: '1.0.0',

            suiteId,

            status,

            metrics: {
                ...metrics
            },

            execution: {

                ...identity,

                ...timing,

                ...executionConfiguration
            },

            availability: {

                results: true,

                metrics: true,

                executionTiming: true
            },

            readyForReportingValidation: true
        };

        return {

            ...identity,

            ...timing,

            suiteId,

            status,

            metrics: {
                ...metrics
            },

            report: {

                available: true
            },

            standardizedReport: {

                available: true,

                ready: true,

                commonSummary
            }
        };
    });

    // ---------- Unified Official Manifest ----------

    const manifest = {

        ...identity,

        schemaVersion: '1.0.0',

        commonSummarySchemaVersion: '1.0.0',

        publicationPolicy:
            context.publicationPolicy,

        historicalRetentionEligible: true,

        publicationEligible: true,

        complete: true,

        reportingDataAvailable: true,

        readyForReportingValidation: true,

        status: failed ? 'FAILED' : 'PASSED',

        suites
    };

    return {

        context,

        manifest,

        config,

        eventPayload,

        env
    };
}

module.exports = {

    fixture
};