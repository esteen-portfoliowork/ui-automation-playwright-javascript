// Stability History Configuration Tests

const test = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');

const os = require('node:os');

const path = require('node:path');

const {

    resolveCurrentEndToEndExecution,

    resolveStabilityHistory

} = require('../core/stability-history');

// ---------- Test Workspace ----------

function createWorkspace(t) {

    const directory = fs.mkdtempSync(

        path.join(os.tmpdir(), 'stability-history-')
    );

    t.after(() => {

        fs.rmSync(directory, {

            recursive: true,

            force: true
        });
    });

    return directory;
}

// ---------- Execution Environment ----------

const env = {

    GITHUB_REPOSITORY: 'owner/repo',

    GITHUB_RUN_ID: '100',

    BROWSER: 'chromium',

    TEST_ENV: 'qa',

    EXECUTION_MODE: 'headless'
};

// ---------- Valid Execution Configuration ----------

test(

    'STH-001: resolves actual Playwright configuration',

    t => {

        const directory = createWorkspace(t);

        const resultsFile = path.join(

            directory,

            'results.json'
        );

        fs.writeFileSync(

            resultsFile,

            JSON.stringify({

                config: {

                    workers: 4,

                    projects: [

                        {

                            name: 'chromium',

                            retries: 2
                        }
                    ]
                },

                stats: {

                    startTime: '2026-12-17T10:00:00Z'
                }
            })
        );

        const current =

            resolveCurrentEndToEndExecution({

                resultsFile,

                env
            });

        assert.equal(

            current.suiteId,

            'end-to-end'
        );

        assert.equal(

            current.configuration.browser,

            'chromium'
        );

        assert.equal(

            current.configuration.workers,

            4
        );

        assert.equal(

            current.configuration.retries,

            2
        );
    }
);

// ---------- Empty Historical Initialization ----------

test(

    'STH-002: accepts initialized empty history',

    t => {

        const directory = createWorkspace(t);

        const historyFile = path.join(

            directory,

            'history.json'
        );

        fs.writeFileSync(

            historyFile,

            JSON.stringify({ runs: [] })
        );

        const result = resolveStabilityHistory({

            historyFile,

            env
        });

        assert.equal(result.available, true);

        assert.deepEqual(result.runs, []);
    }
);

// ---------- Corrupted Historical Data ----------

test(

    'STH-003: rejects corrupted historical data',

    t => {

        const directory = createWorkspace(t);

        const historyFile = path.join(

            directory,

            'history.json'
        );

        fs.writeFileSync(

            historyFile,

            '{ invalid json'
        );

        const result = resolveStabilityHistory({

            historyFile,

            env
        });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.ok(result.reason);
    }
);

// ---------- Missing Historical Data ----------

test(

    'STH-004: does not treat missing history as valid initialization',

    t => {

        const directory = createWorkspace(t);

        const result = resolveStabilityHistory({

            historyFile: path.join(

                directory,

                'missing.json'
            ),

            env
        });

        assert.equal(result.available, false);

        assert.ok(result.reason);
    }
);