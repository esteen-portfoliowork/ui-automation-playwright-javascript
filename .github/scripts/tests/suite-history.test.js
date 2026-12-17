// Multi-Suite Historical Trend Tests

const test = require('node:test');

const assert = require('node:assert/strict');

const {

    createSuiteHistoricalRecord,

    validateSuiteHistoricalRecord,

    selectHistoricalSeries,

    areConfigurationsCompatible,

    buildHistoricalComparison,

    selectEndToEndStabilityHistory

} = require('../core/suite-history');

// ---------- Historical Test Fixture ----------

function createRecord({

    suiteId = 'end-to-end',

    runId = '100',

    executionType = 'SCHEDULED',

    browser = 'chromium',

    failed = 0,

    generatedAt = '2026-12-15T18:30:00Z'

} = {}) {

    const nodeSuite =

        suiteId === 'reporting-integration';

    return createSuiteHistoricalRecord({

        suiteId,

        status: failed > 0

            ? 'FAILED'

            : 'PASSED',

        readyForReportingValidation: true,

        availability: {

            metrics: true,

            executionTiming: true
        },

        execution: {

            publicationId: `repository-${runId}-1`,

            repository: 'portfolio/repository',

            runId,

            runAttempt: '1',

            commitSha: 'a'.repeat(40),

            executionType,

            releaseTag:

                executionType === 'RELEASE_TAG'

                    ? 'v0.8.0'

                    : null,

            runner: nodeSuite

                ? 'node:test'

                : 'playwright',

            browser: nodeSuite

                ? null

                : browser,

            environment:

                suiteId === 'end-to-end'

                    ? 'qa'

                    : null,

            project: nodeSuite

                ? null

                : browser,

            executionMode: nodeSuite

                ? null

                : 'headless',

            workers: 2,

            retries: nodeSuite ? null : 1,

            nodeVersion: nodeSuite

                ? '22.0.0'

                : null,

            dataSource: null,

            fixtureBased: null,

            durationMs: 10000,

            completedAt: generatedAt
        },

        metrics: {

            total: 10,

            executed: 10,

            passed: 10 - failed,

            failed,

            flaky: nodeSuite ? null : 0,

            skipped: 0,

            cancelled: nodeSuite ? 0 : null,

            todo: nodeSuite ? 0 : null,

            ordinaryFailed: nodeSuite ? failed : null,

            executionErrorCount: nodeSuite ? 0 : null,

            passRate: (10 - failed) * 10,

            failureRate: failed * 10,

            flakyRate: nodeSuite ? null : 0,

            skippedRate: 0
        }
    });
}

// ---------- Suite Segmentation ----------

test(

    'SH-001: separates all three historical suites',

    () => {

        const records = [

            createRecord(),

            createRecord({
                suiteId: 'reporting-integration'
            }),

            createRecord({
                suiteId: 'reporting-portal'
            })
        ];

        for (const suiteId of [

            'end-to-end',

            'reporting-integration',

            'reporting-portal'

        ]) {

            const series = selectHistoricalSeries({

                records,

                suiteId
            });

            assert.equal(series.length, 1);

            assert.equal(series[0].suiteId, suiteId);
        }
    }
);

// ---------- Scheduled Filtering ----------

test(

    'SH-002: filters scheduled executions',

    () => {

        const records = [

            createRecord(),

            createRecord({

                runId: '101',

                executionType: 'RELEASE_TAG'
            })
        ];

        const series = selectHistoricalSeries({

            records,

            suiteId: 'end-to-end',

            executionType: 'SCHEDULED'
        });

        assert.equal(series.length, 1);

        assert.equal(

            series[0].executionType,

            'SCHEDULED'
        );
    }
);

// ---------- Release Filtering ----------

test(

    'SH-003: filters release executions',

    () => {

        const records = [

            createRecord(),

            createRecord({

                runId: '101',

                executionType: 'RELEASE_TAG'
            })
        ];

        const series = selectHistoricalSeries({

            records,

            suiteId: 'end-to-end',

            executionType: 'RELEASE_TAG'
        });

        assert.equal(series.length, 1);

        assert.equal(series[0].releaseTag, 'v0.8.0');
    }
);

// ---------- Unsupported Metrics ----------

test(

    'SH-004: preserves unsupported Node.js flaky metrics',

    () => {

        const record = createRecord({

            suiteId: 'reporting-integration'
        });

        assert.equal(record.metrics.flaky, null);

        assert.equal(record.metrics.flakyRate, null);
    }
);

// ---------- Configuration Compatibility ----------

test(

    'SH-005: rejects incompatible browser comparisons',

    () => {

        const previous = createRecord({

            browser: 'chromium'
        });

        const current = createRecord({

            runId: '101',

            browser: 'firefox'
        });

        assert.equal(

            areConfigurationsCompatible(

                previous,

                current
            ),

            false
        );
    }
);

// ---------- Historical Comparison ----------

test(

    'SH-006: calculates percentage-point changes',

    () => {

        const previous = createRecord({

            failed: 2
        });

        const current = createRecord({

            runId: '101'
        });

        const comparison =

            buildHistoricalComparison(

                current,

                previous
            );

        assert.equal(

            comparison.passRate.change,

            20
        );

        assert.equal(

            comparison.failureRate.change,

            -20
        );

        assert.equal(

            comparison.passRate.unit,

            'percentage-points'
        );
    }
);

// ---------- Empty Historical Baseline ----------

test(

    'SH-007: handles missing comparison baseline',

    () => {

        const comparison =

            buildHistoricalComparison(

                createRecord(),

                null
            );

        assert.equal(

            comparison.passRate.previous,

            null
        );

        assert.equal(

            comparison.passRate.change,

            null
        );
    }
);

// ---------- Duplicate History ----------

test(

    'SH-008: rejects duplicate suite records',

    () => {

        const record = createRecord();

        assert.throws(

            () => selectHistoricalSeries({

                records: [record, record],

                suiteId: 'end-to-end'
            }),

            /Duplicate suite historical record/
        );
    }
);

// ---------- Failed Execution Retention ----------

test(

    'SH-009: preserves completed failed test executions',

    () => {

        const record = createRecord({

            failed: 2
        });

        assert.equal(record.status, 'FAILED');

        assert.equal(record.metrics.failed, 2);

        assert.equal(record.metrics.failureRate, 20);
    }
);

// ---------- Invalid Historical Metrics ----------

test(

    'SH-010: rejects inconsistent historical metrics',

    () => {

        const record = createRecord();

        record.metrics.total = 999;

        assert.throws(

            () => validateSuiteHistoricalRecord(record),

            /Historical metric totals are inconsistent/
        );
    }
);

// ---------- TSI Suite Isolation ----------

test(

    'SH-011: stability history excludes other suites',

    () => {

        const current = createRecord({

            runId: '200',

            generatedAt: '2026-12-17T18:30:00Z'
        });

        const records = [

            createRecord(),

            createRecord({

                suiteId: 'reporting-integration'
            }),

            createRecord({

                suiteId: 'reporting-portal'
            })
        ];

        const history =

            selectEndToEndStabilityHistory({

                records,

                current
            });

        assert.equal(history.length, 1);

        assert.equal(history[0].total, 10);
    }
);

// ---------- TSI Configuration Compatibility ----------

test(

    'SH-012: stability history excludes incompatible browsers',

    () => {

        const current = createRecord({

            runId: '200',

            generatedAt: '2026-12-17T18:30:00Z'
        });

        const history =

            selectEndToEndStabilityHistory({

                records: [

                    createRecord({

                        browser: 'firefox'
                    })
                ],

                current
            });

        assert.equal(history.length, 0);
    }
);