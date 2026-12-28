// Multi-Suite Historical Trend Unit Tests

const { test } = require('node:test');

const assert = require('node:assert/strict');

const {

    validateSuiteHistoricalRecord,

    resolveComparableProject,

    areConfigurationsCompatible,

    selectHistoricalSeries,

    selectEndToEndStabilityHistory,

    buildHistoricalComparison

} = require('./suite-history');

const {

    calculateTestStabilityIndex

} = require('./quality-scoring');

const {

    createConfiguration,

    createHistoricalRecord,

    createCurrentExecution

} = require('../tests/fixtures/suite-history-fixtures');


// ---------- Historical Record Validation ----------

test('SH-001: accepts a valid historical record', () => {

    const record = createHistoricalRecord();

    assert.equal(
        validateSuiteHistoricalRecord(record),
        true
    );
});


test('SH-002: rejects inconsistent historical metrics', () => {

    const record = createHistoricalRecord();

    record.metrics.total = 99;

    assert.throws(

        () => validateSuiteHistoricalRecord(record),

        /Historical metric totals are inconsistent/
    );
});


test('SH-003: rejects invalid execution types', () => {

    const record = createHistoricalRecord({

        executionType: 'PULL_REQUEST'
    });

    assert.throws(

        () => validateSuiteHistoricalRecord(record),

        /Invalid suite historical record/
    );
});


// ---------- Configuration Compatibility ----------

test('SH-004: accepts identical configurations', () => {

    assert.equal(

        areConfigurationsCompatible(

            createHistoricalRecord(),

            createCurrentExecution()
        ),

        true
    );
});


test('SH-005: resolves legacy End-to-End project metadata', () => {

    const record = createHistoricalRecord({

        configuration: {

            project: null
        }
    });

    assert.equal(

        resolveComparableProject(record),

        'chromium'
    );

    // Stored historical evidence remains unchanged.

    assert.equal(
        record.configuration.project,
        null
    );
});


test('SH-006: accepts compatible legacy End-to-End history', () => {

    const record = createHistoricalRecord({

        configuration: {

            project: null
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        true
    );
});


test('SH-007: rejects explicitly different project names', () => {

    const record = createHistoricalRecord({

        configuration: {

            project: 'custom-chromium'
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-008: does not normalize Reporting Portal projects', () => {

    const previous = createHistoricalRecord({

        suiteId: 'reporting-portal',

        configuration: {

            project: null
        }
    });

    const current = createCurrentExecution({

        suiteId: 'reporting-portal',

        configuration: createConfiguration({

            project: 'dashboard-chromium'
        })
    });

    assert.equal(

        resolveComparableProject(previous),

        null
    );

    assert.equal(

        areConfigurationsCompatible(previous, current),

        false
    );
});


test('SH-009: rejects incompatible browsers', () => {

    const record = createHistoricalRecord({

        configuration: {

            browser: 'firefox',

            project: 'firefox'
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-010: rejects incompatible environments', () => {

    const record = createHistoricalRecord({

        configuration: {

            environment: 'uat'
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-011: rejects incompatible execution modes', () => {

    const record = createHistoricalRecord({

        configuration: {

            executionMode: 'headed'
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-012: rejects incompatible worker counts', () => {

    const record = createHistoricalRecord({

        configuration: {

            workers: 4
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-013: rejects incompatible retry counts', () => {

    const record = createHistoricalRecord({

        configuration: {

            retries: 2
        }
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-014: rejects cross-repository history', () => {

    const record = createHistoricalRecord({

        repository: 'another/repository'
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


test('SH-015: rejects incompatible suite identities', () => {

    const record = createHistoricalRecord({

        suiteId: 'reporting-portal'
    });

    assert.equal(

        areConfigurationsCompatible(

            record,

            createCurrentExecution()
        ),

        false
    );
});


// ---------- Historical Series Selection ----------

test('SH-016: selects scheduled and release-tag history', () => {

    const records = [

        createHistoricalRecord({

            runId: '101'
        }),

        createHistoricalRecord({

            runId: '102',

            executionType: 'RELEASE_TAG',

            releaseTag: 'v0.8.0'
        })
    ];

    const selected = selectHistoricalSeries({

        records,

        suiteId: 'end-to-end',

        current: createCurrentExecution()
    });

    assert.equal(selected.length, 2);
});


test('SH-017: supports scheduled-only historical filtering', () => {

    const records = [

        createHistoricalRecord({

            runId: '101'
        }),

        createHistoricalRecord({

            runId: '102',

            executionType: 'RELEASE_TAG',

            releaseTag: 'v0.8.0'
        })
    ];

    const selected = selectHistoricalSeries({

        records,

        suiteId: 'end-to-end',

        executionType: 'SCHEDULED'
    });

    assert.equal(selected.length, 1);

    assert.equal(

        selected[0].executionType,

        'SCHEDULED'
    );
});


test('SH-018: excludes the current execution', () => {

    const selected = selectHistoricalSeries({

        records: [

            createHistoricalRecord({

                runId: '999'
            })
        ],

        suiteId: 'end-to-end',

        current: createCurrentExecution()
    });

    assert.deepEqual(selected, []);
});


test('SH-019: excludes future historical records', () => {

    const selected = selectHistoricalSeries({

        records: [

            createHistoricalRecord({

                generatedAt:
                    '2026-12-29T00:00:00.000Z'
            })
        ],

        suiteId: 'end-to-end',

        current: createCurrentExecution()
    });

    assert.deepEqual(selected, []);
});


test('SH-020: rejects duplicate historical records', () => {

    const record = createHistoricalRecord();

    assert.throws(

        () => selectHistoricalSeries({

            records: [record, record],

            suiteId: 'end-to-end'
        }),

        /Duplicate suite historical record/
    );
});


test('SH-021: orders historical records chronologically', () => {

    const records = [

        createHistoricalRecord({

            runId: '102',

            generatedAt:
                '2026-12-02T00:00:00.000Z'
        }),

        createHistoricalRecord({

            runId: '101',

            generatedAt:
                '2026-12-01T00:00:00.000Z'
        })
    ];

    const selected = selectHistoricalSeries({

        records,

        suiteId: 'end-to-end'
    });

    assert.deepEqual(

        selected.map(record => record.runId),

        ['101', '102']
    );
});


test('SH-022: limits stability history to 30 executions', () => {

    const records = Array.from(

        { length: 35 },

        (_, index) => createHistoricalRecord({

            runId: String(index + 1),

            generatedAt: new Date(

                Date.UTC(2026, 9, 1 + index)

            ).toISOString()
        })
    );

    const selected = selectHistoricalSeries({

        records,

        suiteId: 'end-to-end',

        current: createCurrentExecution(),

        limit: 30
    });

    assert.equal(selected.length, 30);

    assert.equal(selected[0].runId, '6');

    assert.equal(selected[29].runId, '35');
});


// ---------- Stability History ----------

test('SH-023: excludes non-End-to-End stability records', () => {

    const records = [

        createHistoricalRecord({

            runId: '101'
        }),

        createHistoricalRecord({

            runId: '102',

            suiteId: 'reporting-portal'
        })
    ];

    const selected = selectEndToEndStabilityHistory({

        records,

        current: createCurrentExecution()
    });

    assert.equal(selected.length, 1);
});


test('SH-024: projects historical stability metrics', () => {

    const record = createHistoricalRecord({

        flaky: 2
    });

    const selected = selectEndToEndStabilityHistory({

        records: [record],

        current: createCurrentExecution()
    });

    assert.deepEqual(selected[0], {

        total: 14,

        passed: 12,

        failed: 0,

        flaky: 2,

        skipped: 0,

        successful: true,

        durationSeconds: 10,

        generatedAt: record.generatedAt
    });
});


test('SH-025: calculates TSI from six legacy official runs', () => {

    const flakyCounts = [2, 1, 2, 2, 0, 1];

    const records = flakyCounts.map(

        (flaky, index) => createHistoricalRecord({

            runId: String(100 + index),

            flaky,

            configuration: {

                project: null
            },

            generatedAt: new Date(

                Date.UTC(2026, 11, index + 1)

            ).toISOString()
        })
    );

    const selected = selectEndToEndStabilityHistory({

        records,

        current: createCurrentExecution()
    });

    const stability = calculateTestStabilityIndex(

        selected
    );

    assert.equal(selected.length, 6);

    assert.equal(stability.available, true);

    assert.equal(stability.score, 90);

    assert.equal(stability.status, 'STABLE');

    assert.equal(stability.runsAnalyzed, 6);

    assert.equal(stability.totalExecuted, 84);

    assert.equal(stability.totalFlaky, 8);
});


test('SH-026: returns unavailable with insufficient history', () => {

    const selected = selectEndToEndStabilityHistory({

        records: [

            createHistoricalRecord()
        ],

        current: createCurrentExecution()
    });

    const stability = calculateTestStabilityIndex(

        selected
    );

    assert.equal(stability.available, false);

    assert.equal(stability.score, null);

    assert.equal(stability.status, 'UNKNOWN');

    assert.equal(

        stability.reason,

        'Insufficient historical execution data.'
    );
});


// ---------- Historical Metric Comparison ----------

test('SH-027: calculates historical metric changes', () => {

    const previous = createHistoricalRecord({

        flaky: 2
    });

    const current = createHistoricalRecord({

        flaky: 1
    });

    const comparison = buildHistoricalComparison(

        current,

        previous
    );

    assert.equal(comparison.flaky.current, 1);

    assert.equal(comparison.flaky.previous, 2);

    assert.equal(comparison.flaky.change, -1);

    assert.equal(comparison.flaky.unit, 'count');

    assert.equal(

        comparison.flakyRate.unit,

        'percentage-points'
    );
});


test('SH-028: handles an unavailable comparison baseline', () => {

    const current = createHistoricalRecord();

    const comparison = buildHistoricalComparison(

        current,

        null
    );

    assert.equal(comparison.total.current, 14);

    assert.equal(comparison.total.previous, null);

    assert.equal(comparison.total.change, null);
});