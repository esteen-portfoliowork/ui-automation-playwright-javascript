// Official Historical Reporting Tests

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    createExecutionContext
} = require('../core/execution-context');

const {
    createPublicationIdentity,
    SUITE_IDS,
    readPlaywrightMetrics
} = require('../core/suite-execution');

const {
    buildHistoricalRecord,
    appendHistoricalRecord
} = require('../core/official-history');

const {
    validateSuiteHistoricalRecord
} = require('../core/suite-history');

const config = require('../../config/official-reporting.json');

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

// ---------- Scheduled Historical Execution ----------

test(

    'HST-001 scheduled execution retains all suites and E2E projection',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        assert.equal(

            record.schemaVersion,

            '2.0.0'
        );

        assert.equal(

            record.executionType,

            'SCHEDULED'
        );

        // Existing End-to-End projection

        assert.equal(record.total, 10);

        assert.equal(record.passed, 9);

        assert.equal(record.failed, 0);

        assert.equal(record.passRate, 90);

        assert.equal(record.durationSeconds, 10);

        assert.equal(record.flaky, 0);

        assert.equal(record.skipped, 1);

        assert.equal(record.successful, true);

        // New multi-suite historical records

        assert.ok(

            Array.isArray(record.suiteHistory)
        );

        assert.equal(

            record.suiteHistory.length,

            3
        );

        assert.deepEqual(

            record.suiteHistory.map(

                suite => suite.suiteId
            ),

            SUITE_IDS
        );

        for (const suite of record.suiteHistory) {

            assert.equal(

                validateSuiteHistoricalRecord(suite),

                true
            );
        }
    }
);

// ---------- Release Historical Execution ----------

test(

    'HST-002 release tag retained for all suites',

    () => {

        const record = buildHistoricalRecord(

            fixture({ release: true })
        );

        assert.equal(

            record.executionType,

            'RELEASE_TAG'
        );

        assert.equal(

            record.releaseTag,

            'v0.8.0'
        );

        assert.equal(

            record.suiteHistory.length,

            3
        );

        for (const suite of record.suiteHistory) {

            assert.equal(

                suite.executionType,

                'RELEASE_TAG'
            );

            assert.equal(

                suite.releaseTag,

                'v0.8.0'
            );
        }
    }
);

// ---------- Failed Historical Execution ----------

test(

    'HST-003 valid failed tests retained',

    () => {

        const record = buildHistoricalRecord(

            fixture({ failed: true })
        );

        assert.equal(record.failed, 1);

        assert.equal(record.successful, false);

        const endToEnd = record.suiteHistory.find(

            suite => suite.suiteId === 'end-to-end'
        );

        assert.equal(

            endToEnd.status,

            'FAILED'
        );

        assert.equal(

            endToEnd.metrics.failed,

            1
        );

        assert.equal(

            endToEnd.metrics.failureRate,

            10
        );

        const otherSuites = record.suiteHistory.filter(

            suite => suite.suiteId !== 'end-to-end'
        );

        for (const suite of otherSuites) {

            assert.equal(suite.status, 'PASSED');

            assert.equal(suite.metrics.failed, 0);
        }
    }
);

// ---------- Invalid Historical Execution Scenarios ----------

for (const [name, change] of [

    [
        'local execution',

        f => {
            f.env.GITHUB_ACTIONS = 'false';
        }
    ],

    [
        'manual execution',

        f => {

            f.env.GITHUB_EVENT_NAME =
                f.context.eventName =
                    'workflow_dispatch';
        }
    ],

    [
        'pull request',

        f => {

            f.env.GITHUB_EVENT_NAME =
                f.context.eventName =
                    'pull_request';
        }
    ],

    [
        'main push',

        f => {

            f.env.GITHUB_EVENT_NAME =
                f.context.eventName =
                    'push';
        }
    ],

    [
        'invalid release event',

        f => {
            f.eventPayload.created = false;
        }
    ],

    [
        'cancelled suite',

        f => {
            f.manifest.suites[1].status =
                'CANCELLED';
        }
    ],

    [
        'execution error',

        f => {

            f.manifest.suites[1]
                .metrics.executionErrorCount = 1;
        }
    ],

    [
        'missing results',

        f => {

            f.manifest.suites[0]
                .standardizedReport.available = false;
        }
    ],

    [
        'invalid counts',

        f => {

            f.manifest.suites[0]
                .metrics.total = 0;
        }
    ],

    [
        'wrong attempt',

        f => {
            f.manifest.runAttempt = '2';
        }
    ],

    [
        'wrong commit',

        f => {

            f.manifest.suites[0]
                .standardizedReport
                .commonSummary
                .execution
                .commitSha = 'b'.repeat(40);
        }
    ],

    [
        'incomplete manifest',

        f => {
            f.manifest.complete = false;
        }
    ]

]) {

    test(

        'rejects ' + name,

        () => {

            const f = fixture({

                release:
                    name === 'invalid release event'
            });

            change(f);

            assert.throws(

                () => buildHistoricalRecord(f)
            );
        }
    );
}

// ---------- Duplicate Historical Execution ----------

test(

    'HST duplicate run ID, including rerun, is not appended',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        const first = appendHistoricalRecord(

            { runs: [] },

            record
        );

        assert.equal(first.appended, true);

        const retry = appendHistoricalRecord(

            first.history,

            buildHistoricalRecord(

                fixture({ attempt: '2' })
            )
        );

        assert.equal(retry.appended, false);

        assert.equal(retry.history.runs.length, 1);

        assert.equal(

            retry.history.runs[0].suiteHistory.length,

            3
        );
    }
);

// ---------- Independent Execution Identity ----------

test(

    'different runs with same commit are retained independently',

    () => {

        const a =
            buildHistoricalRecord(fixture());

        const b = buildHistoricalRecord(

            fixture({

                runId: '124',

                release: true
            })
        );

        const result = appendHistoricalRecord(

            { runs: [a] },

            b
        );

        assert.equal(

            result.history.runs.length,

            2
        );

        for (const run of result.history.runs) {

            assert.equal(

                run.suiteHistory.length,

                3
            );
        }
    }
);

// ---------- Malformed Historical Data ----------

test(

    'legacy or malformed official history is not overwritten',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        assert.throws(

            () => appendHistoricalRecord(

                { runs: [{ total: 10 }] },

                record
            )
        );

        assert.throws(

            () => appendHistoricalRecord(

                { runs: [record, record] },

                record
            )
        );
    }
);

// ---------- Invalid Playwright Execution ----------

test(

    'Playwright global errors and interrupted tests are not valid historical input',

    t => {

        const dir = fs.mkdtempSync(

            path.join(

                os.tmpdir(),

                'history-runner-'
            )
        );

        t.after(() => {

            fs.rmSync(dir, {

                recursive: true,

                force: true
            });
        });

        const file = path.join(

            dir,

            'results.json'
        );

        const stats = {

            expected: 1,

            unexpected: 1,

            flaky: 0,

            skipped: 0
        };

        fs.writeFileSync(

            file,

            JSON.stringify({

                stats,

                suites: [],

                errors: [

                    {
                        message: 'global error'
                    }
                ]
            })
        );

        assert.throws(

            () => readPlaywrightMetrics(file),

            /global execution errors/
        );

        fs.writeFileSync(

            file,

            JSON.stringify({

                stats,

                errors: [],

                suites: [

                    {

                        specs: [

                            {

                                tests: [

                                    {

                                        results: [

                                            {
                                                status:
                                                    'interrupted'
                                            }
                                        ]
                                    }
                                ]
                            }
                        ]
                    }
                ]
            })
        );

        assert.throws(

            () => readPlaywrightMetrics(file),

            /interrupted/
        );
    }
);

// ==================================================
// Ticket 12 — Multi-Suite Historical Segmentation
// ==================================================

// ---------- Unsupported Metric Availability ----------

test(

    'HST-020 preserves unsupported integration flaky metrics',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        const integration = record.suiteHistory.find(

            suite =>

                suite.suiteId ===
                    'reporting-integration'
        );

        assert.ok(integration);

        assert.equal(

            integration.metrics.flaky,

            null
        );

        assert.equal(

            integration.metrics.flakyRate,

            null
        );

        assert.equal(

            integration.metrics.cancelled,

            0
        );

        assert.equal(

            integration.metrics.todo,

            0
        );
    }
);

// ---------- Playwright Metric Availability ----------

test(

    'HST-021 preserves supported Playwright flaky metrics',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        const playwrightSuites =

            record.suiteHistory.filter(

                suite =>

                    suite.suiteId !==
                        'reporting-integration'
            );

        assert.equal(

            playwrightSuites.length,

            2
        );

        for (const suite of playwrightSuites) {

            assert.equal(

                suite.metrics.flaky,

                0
            );

            assert.equal(

                suite.metrics.flakyRate,

                0
            );

            assert.equal(

                suite.metrics.cancelled,

                null
            );

            assert.equal(

                suite.metrics.todo,

                null
            );
        }
    }
);

// ---------- Shared Publication Identity ----------

test(

    'HST-022 all historical suites share the official execution identity',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        const identityFields = [

            'publicationId',

            'repository',

            'runId',

            'runAttempt',

            'commitSha',

            'executionType',

            'releaseTag'
        ];

        for (const suite of record.suiteHistory) {

            for (const field of identityFields) {

                assert.equal(

                    suite[field],

                    record[field],

                    `Historical identity mismatch: ${field}`
                );
            }
        }
    }
);

// ---------- Independent Suite Metrics ----------

test(

    'HST-023 historical suites preserve independent metrics',

    () => {

        const f = fixture();

        const integration = f.manifest.suites.find(

            suite =>

                suite.suiteId ===
                    'reporting-integration'
        );

        const integrationMetrics = {

            ...integration.metrics,

            total: 20,

            executed: 20,

            passed: 20,

            failed: 0,

            skipped: 0,

            passRate: 100,

            failureRate: 0,

            skippedRate: 0
        };

        integration.metrics = {

            ...integrationMetrics
        };

        integration.standardizedReport
            .commonSummary.metrics = {

                ...integrationMetrics
            };

        const record = buildHistoricalRecord(f);

        const endToEnd = record.suiteHistory.find(

            suite => suite.suiteId === 'end-to-end'
        );

        const integrationHistory =

            record.suiteHistory.find(

                suite =>

                    suite.suiteId ===
                        'reporting-integration'
            );

        assert.equal(

            endToEnd.metrics.total,

            10
        );

        assert.equal(

            integrationHistory.metrics.total,

            20
        );

        assert.equal(

            integrationHistory.metrics.passRate,

            100
        );

        // Existing E2E projection remains isolated.

        assert.equal(record.total, 10);

        assert.equal(record.passRate, 90);
    }
);

// ---------- Execution Configuration Preservation ----------

test(

    'HST-024 preserves suite-specific execution configuration',

    () => {

        const record =
            buildHistoricalRecord(fixture());

        const endToEnd = record.suiteHistory.find(

            suite => suite.suiteId === 'end-to-end'
        );

        const integration = record.suiteHistory.find(

            suite =>

                suite.suiteId ===
                    'reporting-integration'
        );

        const portal = record.suiteHistory.find(

            suite =>

                suite.suiteId ===
                    'reporting-portal'
        );

        assert.equal(

            endToEnd.configuration.runner,

            'playwright'
        );

        assert.equal(

            endToEnd.configuration.browser,

            'chromium'
        );

        assert.equal(

            endToEnd.configuration.environment,

            'qa'
        );

        assert.equal(

            integration.configuration.runner,

            'node:test'
        );

        assert.equal(

            integration.configuration.browser,

            null
        );

        assert.equal(

            portal.configuration.project,

            'dashboard-chromium'
        );
    }
);

// ---------- Historical Metric Validation ----------

test(

    'HST-025 rejects invalid suite historical rates',

    () => {

        const f = fixture();

        const suite = f.manifest.suites.find(

            item => item.suiteId === 'end-to-end'
        );

        suite.standardizedReport
            .commonSummary
            .metrics.passRate = 999;

        assert.throws(

            () => buildHistoricalRecord(f)
        );
    }
);

// ---------- Missing Historical Suite ----------

test(

    'HST-026 rejects missing historical suite',

    () => {

        const f = fixture();

        f.manifest.suites =

            f.manifest.suites.filter(

                suite =>

                    suite.suiteId !==
                        'reporting-portal'
            );

        assert.throws(

            () => buildHistoricalRecord(f)
        );
    }
);

// ---------- Duplicate Historical Suite ----------

test(

    'HST-027 rejects duplicate historical suite',

    () => {

        const f = fixture();

        f.manifest.suites[2] =

            structuredClone(

                f.manifest.suites[0]
            );

        assert.throws(

            () => buildHistoricalRecord(f)
        );
    }
);

// ---------- Historical Duration Preservation ----------

test(

    'HST-028 preserves independent suite durations',

    () => {

        const f = fixture();

        const integration = f.manifest.suites.find(

            suite =>

                suite.suiteId ===
                    'reporting-integration'
        );

        integration.durationMs = 15000;

        integration.completedAt =
            '2026-12-17T01:00:15Z';

        integration.standardizedReport
            .commonSummary
            .execution
            .durationMs = 15000;

        integration.standardizedReport
            .commonSummary
            .execution
            .completedAt =
                '2026-12-17T01:00:15Z';

        const record = buildHistoricalRecord(f);

        const integrationHistory =

            record.suiteHistory.find(

                suite =>

                    suite.suiteId ===
                        'reporting-integration'
            );

        assert.equal(

            integrationHistory.metrics.durationMs,

            15000
        );

        // E2E duration must remain unchanged.

        assert.equal(

            record.durationSeconds,

            10
        );
    }
);