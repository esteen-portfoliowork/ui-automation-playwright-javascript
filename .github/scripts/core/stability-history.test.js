// End-to-End Stability History Unit Tests

const { test } = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');

const os = require('node:os');

const path = require('node:path');

const {

    resolveCurrentEndToEndExecution,

    resolveStabilityHistory,

    resolveStabilityHistoryFromRecords

} = require('./stability-history');

const {

    calculateTestStabilityIndex

} = require('./quality-scoring');

const {

    createHistoricalRecord,

    createPlaywrightResults,

    createExecutionEnvironment

} = require('../tests/fixtures/suite-history-fixtures');


// ---------- Temporary Test Files ----------

function createWorkspace(t) {

    const directory = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'qa-stability-history-'
        )
    );

    t.after(() => {

        fs.rmSync(directory, {

            recursive: true,

            force: true
        });
    });

    return directory;
}


function writeJson(directory, filename, data) {

    const file = path.join(directory, filename);

    fs.writeFileSync(

        file,

        JSON.stringify(data, null, 2),

        'utf8'
    );

    return file;
}


function createResultsFile(t, overrides = {}) {

    const directory = createWorkspace(t);

    return writeJson(

        directory,

        'results.json',

        createPlaywrightResults(overrides)
    );
}


// ---------- Current Execution Resolution ----------

test('STH-001: resolves valid Playwright execution metadata', t => {

    const current = resolveCurrentEndToEndExecution({

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(current.suiteId, 'end-to-end');

    assert.equal(current.runId, '999');

    assert.deepEqual(current.configuration, {

        runner: 'playwright',

        browser: 'chromium',

        environment: 'qa',

        project: 'chromium',

        executionMode: 'headless',

        workers: 2,

        retries: 1,

        nodeVersion: null,

        dataSource: null,

        fixtureBased: null
    });
});


test('STH-002: rejects missing Playwright configuration', t => {

    const directory = createWorkspace(t);

    const resultsFile = writeJson(

        directory,

        'results.json',

        {}
    );

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile,

            env: createExecutionEnvironment()
        }),

        /Playwright execution configuration is unavailable/
    );
});


test('STH-003: rejects an unavailable browser project', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t),

            env: createExecutionEnvironment({

                BROWSER: 'firefox'
            })
        }),

        /Current Playwright project is unavailable/
    );
});


test('STH-004: rejects missing environment metadata', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t),

            env: createExecutionEnvironment({

                TEST_ENV: undefined
            })
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-005: rejects missing repository identity', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t),

            env: createExecutionEnvironment({

                GITHUB_REPOSITORY: undefined
            })
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-006: rejects missing run identity', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t),

            env: createExecutionEnvironment({

                GITHUB_RUN_ID: undefined
            })
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-007: rejects invalid worker counts', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t, {

                workers: 0
            }),

            env: createExecutionEnvironment()
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-008: rejects invalid retry counts', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t, {

                retries: -1
            }),

            env: createExecutionEnvironment()
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-009: rejects invalid execution modes', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t),

            env: createExecutionEnvironment({

                EXECUTION_MODE: 'invalid'
            })
        }),

        /Current execution configuration is incomplete/
    );
});


test('STH-010: rejects invalid execution timestamps', t => {

    assert.throws(

        () => resolveCurrentEndToEndExecution({

            resultsFile: createResultsFile(t, {

                startTime: 'invalid-date'
            }),

            env: createExecutionEnvironment()
        }),

        /Current execution configuration is incomplete/
    );
});


// ---------- Historical Record Resolution ----------

test('STH-011: rejects invalid historical record collections', () => {

    const result = resolveStabilityHistoryFromRecords({

        records: null
    });

    assert.deepEqual(result, {

        available: false,

        runs: [],

        reason: 'Historical suite records are invalid.'
    });
});


test('STH-012: accepts verified empty history', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.deepEqual(result, {

        available: true,

        runs: [],

        reason: null
    });
});


test('STH-013: rejects empty history with invalid execution metadata', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment({

            TEST_ENV: undefined
        })
    });

    assert.equal(result.available, false);

    assert.deepEqual(result.runs, []);

    assert.match(

        result.reason,

        /Current execution configuration is incomplete/
    );
});


test('STH-014: resolves compatible official history', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [

            createHistoricalRecord({

                runId: '101'
            }),

            createHistoricalRecord({

                runId: '102'
            }),

            createHistoricalRecord({

                runId: '103'
            })
        ],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, true);

    assert.equal(result.runs.length, 3);

    assert.equal(result.reason, null);
});


test('STH-015: resolves compatible legacy project metadata', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [

            createHistoricalRecord({

                configuration: {

                    project: null
                }
            })
        ],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, true);

    assert.equal(result.runs.length, 1);
});


test('STH-016: excludes incompatible historical configurations', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [

            createHistoricalRecord({

                configuration: {

                    workers: 4
                }
            })
        ],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, true);

    assert.deepEqual(result.runs, []);
});


test('STH-017: rejects corrupted historical metrics', t => {

    const record = createHistoricalRecord();

    record.metrics.total = -1;

    const result = resolveStabilityHistoryFromRecords({

        records: [record],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, false);

    assert.deepEqual(result.runs, []);

    assert.match(

        result.reason,

        /Invalid historical metric/
    );
});


test('STH-018: excludes current execution from stability history', t => {

    const result = resolveStabilityHistoryFromRecords({

        records: [

            createHistoricalRecord({

                runId: '999'
            })
        ],

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, true);

    assert.equal(result.runs.length, 0);
});


test('STH-019: calculates available TSI from compatible history', t => {

    const records = [2, 1, 0].map(

        (flaky, index) => createHistoricalRecord({

            runId: String(index + 100),

            flaky
        })
    );

    const result = resolveStabilityHistoryFromRecords({

        records,

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    const stability = calculateTestStabilityIndex(

        result.runs
    );

    assert.equal(result.available, true);

    assert.equal(stability.available, true);

    assert.equal(stability.runsAnalyzed, 3);

    assert.equal(stability.score, 93);
});


// ---------- Historical File Resolution ----------

test('STH-020: rejects missing historical storage', t => {

    const directory = createWorkspace(t);

    const result = resolveStabilityHistory({

        historyFile: path.join(

            directory,

            'missing-history.json'
        ),

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, false);

    assert.deepEqual(result.runs, []);

    assert.match(

        result.reason,

        /Official historical storage is unavailable/
    );
});


test('STH-021: rejects malformed historical JSON', t => {

    const directory = createWorkspace(t);

    const historyFile = path.join(

        directory,

        'history.json'
    );

    fs.writeFileSync(

        historyFile,

        '{invalid-json',

        'utf8'
    );

    const result = resolveStabilityHistory({

        historyFile,

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.equal(result.available, false);

    assert.match(

        result.reason,

        /Historical JSON could not be parsed/
    );
});


test('STH-022: accepts a readable empty historical snapshot', t => {

    const directory = createWorkspace(t);

    const historyFile = writeJson(

        directory,

        'history.json',

        {

            runs: []
        }
    );

    const result = resolveStabilityHistory({

        historyFile,

        resultsFile: createResultsFile(t),

        env: createExecutionEnvironment()
    });

    assert.deepEqual(result, {

        available: true,

        runs: [],

        reason: null
    });
});