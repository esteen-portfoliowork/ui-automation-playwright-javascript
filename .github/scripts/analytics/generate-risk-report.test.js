const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
    createSuiteHistoricalRecord
} = require('../core/suite-history');
const {
    validateOfficialRecord
} = require('../core/official-history');

const SCRIPT = path.join(__dirname, 'generate-risk-report.js');

// ---------- Test Execution Environment ----------

const TEST_ENVIRONMENT = {

    ...process.env,

    GITHUB_REPOSITORY: 'owner/repo',

    GITHUB_RUN_ID: '100',

    BROWSER: 'chromium',

    TEST_ENV: 'qa',

    EXECUTION_MODE: 'headless'
};

delete TEST_ENVIRONMENT.QA_JSON_REPORT_FILE;

// ---------- Playwright Results Fixture ----------

function writePlaywrightResults(cwd) {

    fs.mkdirSync(

        path.join(cwd, 'playwright-report'),

        { recursive: true }
    );

    fs.writeFileSync(

        path.join(cwd, 'playwright-report/results.json'),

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

                startTime: '2026-12-17T10:00:00Z',

                duration: 120,

                expected: 1,

                unexpected: 0,

                flaky: 0,

                skipped: 0
            },

            suites: [

                {

                    file: 'tests/sauce-demo/login.spec.js',

                    specs: [

                        {

                            title: 'Login works',

                            file: 'tests/sauce-demo/login.spec.js',

                            tests: [

                                {

                                    title: 'valid user can log in',

                                    status: 'expected',

                                    projectName: 'chromium',

                                    location: {

                                        file: 'tests/sauce-demo/login.spec.js',

                                        line: 1,

                                        column: 1
                                    },

                                    results: [

                                        {

                                            status: 'passed',

                                            duration: 120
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
}

// ---------- Official Historical Record Fixture ----------

function createHistoricalRecord({

    runId = '40',

    generatedAt = '2026-12-14T01:00:10Z',

    browser = 'chromium',

    flaky = 0

} = {}) {

    const total = 10;

    const passed = total - flaky;

    const failed = 0;

    const skipped = 0;

    const durationMs = 10000;

    const identity = {

        publicationId: `repo-${runId}-1`,

        repository: 'owner/repo',

        runId,

        runAttempt: '1',

        commitSha: 'a'.repeat(40),

        executionType: 'SCHEDULED',

        releaseTag: null
    };

    const suiteHistory = [

        'end-to-end',

        'reporting-integration',

        'reporting-portal'

    ].map(suiteId => {

        const nodeSuite =

            suiteId === 'reporting-integration';

        const suiteFlaky =

            suiteId === 'end-to-end'

                ? flaky

                : 0;

        const suitePassed = total - suiteFlaky;

        return createSuiteHistoricalRecord({

            suiteId,

            status: 'PASSED',

            readyForReportingValidation: true,

            availability: {

                results: true,

                metrics: true,

                executionTiming: true
            },

            execution: {

                ...identity,

                runner:

                    nodeSuite

                        ? 'node:test'

                        : 'playwright',

                browser:

                    nodeSuite ? null : browser,

                environment:

                    suiteId === 'end-to-end'

                        ? 'qa'

                        : null,

                project:

                    nodeSuite

                        ? null

                        : suiteId === 'reporting-portal'

                            ? 'dashboard-chromium'

                            : browser,

                executionMode:

                    nodeSuite ? null : 'headless',

                workers:

                    nodeSuite ? null : 4,

                retries:

                    nodeSuite ? null : 2,

                nodeVersion:

                    nodeSuite ? '22.0.0' : null,

                dataSource: null,

                fixtureBased: null,

                durationMs,

                completedAt: generatedAt
            },

            metrics: {

                total,

                executed: total,

                passed: suitePassed,

                failed: 0,

                flaky:

                    nodeSuite ? null : suiteFlaky,

                skipped: 0,

                cancelled:

                    nodeSuite ? 0 : null,

                todo:

                    nodeSuite ? 0 : null,

                ordinaryFailed:

                    nodeSuite ? 0 : null,

                executionErrorCount:

                    nodeSuite ? 0 : null,

                passRate: 100,

                failureRate: 0,

                flakyRate:

                    nodeSuite

                        ? null

                        : suiteFlaky / total * 100,

                skippedRate: 0
            }
        });
    });

    const record = {

      schemaVersion: '2.0.0',

      suiteId: 'end-to-end',

      ...identity,

      runNumber: Number(runId),

      runUrl:

          `https://github.com/${identity.repository}/actions/runs/${runId}`,

      eventName: 'schedule',

      generatedAt,

      browser,

      environment: 'qa',

      status: 'PASSED',

      total,

      passed,

      failed,

      flaky,

      skipped,

      passRate: 100,

      failRate: 0,

      flakyRate: flaky / total * 100,

      durationSeconds: durationMs / 1000,

      successful: true,

      suiteHistory
  };

  // Validate the fixture before writing historical data.

  validateOfficialRecord(record, 0);

  return record;
}

// ---------- Write Historical Test Data ----------

function writeHistoricalData(cwd, runs) {

    fs.mkdirSync(

        path.join(cwd, 'history'),

        { recursive: true }
    );

    fs.writeFileSync(

        path.join(cwd, 'history/previous-summary.json'),

        JSON.stringify({ runs }, null, 2)
    );
}

// ---------- Execute Risk Report ----------

function executeRiskReport(cwd) {

    const result = spawnSync(

        process.execPath,

        [SCRIPT],

        {

            cwd,

            encoding: 'utf8',

            env: TEST_ENVIRONMENT
        }
    );

    assert.equal(

        result.status,

        0,

        result.stderr || result.stdout
    );

    const risk = JSON.parse(

        fs.readFileSync(

            path.join(cwd, 'risk-analysis.json'),

            'utf8'
        )
    );

    return {

        result,

        risk
    };
}

// ---------- Temporary Test Workspace ----------

function createWorkspace(t) {

    const cwd = fs.mkdtempSync(

        path.join(os.tmpdir(), 'risk-report-history-')
    );

    t.after(() => {

        fs.rmSync(cwd, {

            recursive: true,

            force: true
        });
    });

    writePlaywrightResults(cwd);

    return cwd;
}

// Malformed historical data

test(

    'risk report completes with malformed history and marks TSI unavailable',

    t => {

        const cwd = createWorkspace(t);

        fs.mkdirSync(

            path.join(cwd, 'history'),

            { recursive: true }
        );

        const historyFile = path.join(

            cwd,

            'history/previous-summary.json'
        );

        const originalHistory =

            '{ invalid historical JSON';

        fs.writeFileSync(

            historyFile,

            originalHistory
        );

        const { result, risk } =

            executeRiskReport(cwd);

        assert.match(

            result.stderr,

            /Test Stability Index unavailable/i
        );

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );

        assert.equal(

            fs.readFileSync(historyFile, 'utf8'),

            originalHistory
        );
    }
);

// Sufficient compatible history
test(

    'risk report calculates TSI when sufficient compatible history exists',

    t => {

        const cwd = createWorkspace(t);

        writeHistoricalData(cwd, [

            createHistoricalRecord({

                runId: '40',

                generatedAt: '2026-12-14T01:00:10Z'
            }),

            createHistoricalRecord({

                runId: '41',

                generatedAt: '2026-12-15T01:00:10Z'
            }),

            createHistoricalRecord({

                runId: '42',

                generatedAt: '2026-12-16T01:00:10Z',

                flaky: 1
            })
        ]);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            true,

            JSON.stringify(risk.testStabilityIndex)
        );

        assert.notEqual(

            risk.testStabilityIndex.score,

            null
        );

        assert.notEqual(

            risk.testStabilityIndex.status,

            'UNKNOWN'
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            3
        );
    }
);

// Insufficient compatible history

test(

    'TSI remains unavailable when insufficient compatible history exists',

    t => {

        const cwd = createWorkspace(t);

        writeHistoricalData(cwd, [

            createHistoricalRecord({

                runId: '41',

                generatedAt: '2026-12-15T01:00:10Z'
            }),

            createHistoricalRecord({

                runId: '42',

                generatedAt: '2026-12-16T01:00:10Z',

                flaky: 1
            })
        ]);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );

        assert.match(

            risk.testStabilityIndex.reason,

            /Insufficient historical execution data/i
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            2,

            JSON.stringify(risk.testStabilityIndex)
        );
    }
);

// Missing historical data

test(

    'should handle missing historical data without crashing',

    t => {

        const cwd = createWorkspace(t);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );

        assert.match(

            risk.testStabilityIndex.reason,

            /historical|history|unavailable/i
        );
    }
);

// Legacy historical records are excluded
test(

    'TSI excludes legacy historical records without execution configuration',

    t => {

        const cwd = createWorkspace(t);

        const legacyRecord = {

            runNumber: 40,

            total: 10,

            passed: 10,

            failed: 0,

            flaky: 0,

            skipped: 0,

            passRate: 100,

            failRate: 0,

            flakyRate: 0,

            durationSeconds: 10,

            successful: true
        };

        writeHistoricalData(cwd, [

            legacyRecord,

            {

                ...legacyRecord,

                runNumber: 41
            },

            {

                ...legacyRecord,

                runNumber: 42
            }
        ]);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            0
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );
    }
);

// Incompatible browsers are excluded
test(

    'TSI excludes historical executions using incompatible browsers',

    t => {

        const cwd = createWorkspace(t);

        writeHistoricalData(cwd, [

            createHistoricalRecord({

                runId: '40',

                browser: 'chromium',

                generatedAt: '2026-12-14T01:00:10Z'
            }),

            createHistoricalRecord({

                runId: '41',

                browser: 'chromium',

                generatedAt: '2026-12-15T01:00:10Z'
            }),

            createHistoricalRecord({

                runId: '42',

                browser: 'firefox',

                generatedAt: '2026-12-16T01:00:10Z'
            })
        ]);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            2
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );
    }
);

// Other suites do not inflate TSI sample size
test(

    'TSI counts End-to-End executions only',

    t => {

        const cwd = createWorkspace(t);

        const record = createHistoricalRecord({

            runId: '40'
        });

        assert.equal(

            record.suiteHistory.length,

            3
        );

        writeHistoricalData(cwd, [record]);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            1
        );
    }
);

// Initialized empty history
test(

    'TSI handles initialized empty historical data',

    t => {

        const cwd = createWorkspace(t);

        writeHistoricalData(cwd, []);

        const { risk } = executeRiskReport(cwd);

        assert.equal(

            risk.testStabilityIndex.available,

            false
        );

        assert.equal(

            risk.testStabilityIndex.score,

            null
        );

        assert.equal(

            risk.testStabilityIndex.runsAnalyzed,

            0
        );

        assert.match(

            risk.testStabilityIndex.reason,

            /Insufficient historical execution data/i
        );
    }
);