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

// ---------- Playwright Results Fixture ----------

function createResultsFile(directory) {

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
        }, null, 2),
        'utf8'
    );

    return resultsFile;
}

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

        const resultsFile =
            createResultsFile(directory);

        fs.writeFileSync(
            historyFile,
            JSON.stringify({ runs: [] }),
            'utf8'
        );

        const result = resolveStabilityHistory({
            historyFile,
            resultsFile,
            env
        });

        assert.equal(
            result.available,
            true,
            result.reason
        );

        assert.deepEqual(result.runs, []);

        assert.equal(result.reason, null);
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

        const resultsFile =
            createResultsFile(directory);

        fs.writeFileSync(
            historyFile,
            '{ invalid json',
            'utf8'
        );

        const result = resolveStabilityHistory({
            historyFile,
            resultsFile,
            env
        });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(
            result.reason,
            /Historical JSON could not be parsed/i
        );
    }
);

// ---------- Missing Historical Data ----------

test(
    'STH-004: does not treat missing history as valid initialization',
    t => {

        const directory = createWorkspace(t);

        const resultsFile =
            createResultsFile(directory);

        const result = resolveStabilityHistory({
            historyFile: path.join(
                directory,
                'missing.json'
            ),
            resultsFile,
            env
        });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(
            result.reason,
            /Official historical storage is unavailable/i
        );
    }
);

// ---------- Missing Execution Results ----------

test(
    'STH-005: rejects empty history without execution results',
    t => {

        const directory = createWorkspace(t);

        const historyFile = path.join(
            directory,
            'history.json'
        );

        fs.writeFileSync(
            historyFile,
            JSON.stringify({ runs: [] }),
            'utf8'
        );

        const result = resolveStabilityHistory({
            historyFile,
            resultsFile: path.join(
                directory,
                'missing-results.json'
            ),
            env
        });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(result.reason, /ENOENT/i);
    }
);

// ---------- Invalid Execution Metadata ----------

test(
    'STH-006: rejects empty history with incomplete execution metadata',
    t => {

        const directory = createWorkspace(t);

        const historyFile = path.join(
            directory,
            'history.json'
        );

        const resultsFile =
            createResultsFile(directory);

        fs.writeFileSync(
            historyFile,
            JSON.stringify({ runs: [] }),
            'utf8'
        );

        const result = resolveStabilityHistory({
            historyFile,
            resultsFile,
            env: {
                ...env,
                TEST_ENV: undefined
            }
        });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(
            result.reason,
            /Current execution configuration is incomplete/i
        );
    }
);