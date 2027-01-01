const { test } = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');

const os = require('node:os');

const path = require('node:path');

const { spawnSync } = require('node:child_process');

const { pathToFileURL } = require('node:url');

// ---------- Playwright Individual Results ----------

const {
    extractPlaywrightTests
} = require(
    '../../.github/scripts/reporting/playwright-individual-results'
);

// ---------- Node.js Individual Results ----------

const {
    extractNodeTests
} = require(
    '../../.github/scripts/reporting/node-individual-results'
);

// ---------- Structured Integration Results ----------

const {
    readStructuredResults,
    createIntegrationMetrics
} = require(
    '../../.github/scripts/core/reporting-integration-results'
);

// ---------- Official Suite Reconciliation ----------

const {
    validateIndividualResultCounts
} = require(
    '../../.github/scripts/testing/run-official-suite'
);

function createReport(tests) {

    return {

        suites: [

            {

                suites: [

                    {

                        specs: [

                            {

                                title: 'AUTH-001: Login',

                                tests

                            }
                        ]
                    }
                ]
            }
        ]
    };
}

// ==================================================
// Node.js Structured Result Fixtures
// ==================================================

function createNodeRecord({

    name,

    status = 'PASSED',

    durationMs = 1000,

    nesting = 0

}) {

    return {

        name,

        status,

        durationMs,

        nesting,

        kind: 'TEST',

        executionError: false
    };
}

function summarizeNodeRecords(records) {

    return {

        total: records.length,

        passed: records.filter(
            record => record.status === 'PASSED'
        ).length,

        failed: records.filter(
            record => record.status === 'FAILED'
        ).length,

        skipped: records.filter(
            record => record.status === 'SKIPPED'
        ).length,

        cancelled: records.filter(
            record => record.status === 'CANCELLED'
        ).length,

        todo: records.filter(
            record => record.status === 'TODO'
        ).length,

        flaky: null
    };
}

function executeNodeReporterFixture(t, source) {

    const workspace = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'qa-suite-result-views-'
        )
    );

    t.after(() => {

        fs.rmSync(workspace, {

            recursive: true,

            force: true
        });
    });

    const fixtureFile = path.join(

        workspace,

        'fixture.test.cjs'
    );

    const reportFile = path.join(

        workspace,

        'results.json'
    );

    const reporterFile = path.resolve(

        __dirname,

        '../../.github/scripts/reporters/node-test-json-reporter.cjs'
    );

    fs.writeFileSync(

        fixtureFile,

        source,

        'utf8'
    );

    const env = {

        ...process.env
    };

    // Allow the child process to execute independently
    // from the parent Node.js test runner.

    delete env.NODE_TEST_CONTEXT;

    const execution = spawnSync(

        process.execPath,

        [

            '--test',

            '--test-concurrency=1',

            `--test-reporter=${pathToFileURL(reporterFile).href}`,

            `--test-reporter-destination=${reportFile}`,

            fixtureFile
        ],

        {

            cwd: workspace,

            env,

            encoding: 'utf8',

            timeout: 30000,

            windowsHide: true
        }
    );

    assert.ifError(execution.error);

    assert.equal(

        execution.signal,

        null,

        'Node.js fixture execution was interrupted.'
    );

    assert.ok(

        fs.existsSync(reportFile),

        `Structured report was not generated: ${execution.stderr}`
    );

    return {

        exitCode: execution.status,

        report: readStructuredResults(reportFile)
    };
}

test(

    'SVI-001: extracts nested Playwright results',

    () => {

        const results = extractPlaywrightTests(

            createReport([

                {

                    status: 'expected',

                    results: [

                        { duration: 1000 }

                    ]
                }

            ])

        );

        assert.equal(results.length, 1);

        assert.equal(

            results[0].status,

            'PASSED'

        );

        assert.equal(

            results[0].testCaseId,

            'AUTH-001'

        );
    }

);

test(

    'SVI-002: flaky retries produce one logical result',

    () => {

        const results = extractPlaywrightTests(

            createReport([

                {

                    status: 'flaky',

                    results: [

                        { duration: 1000 },

                        { duration: 1500 }

                    ]
                }

            ])

        );

        assert.equal(results.length, 1);

        assert.equal(

            results[0].status,

            'FLAKY'

        );

        assert.equal(

            results[0].durationMs,

            2500

        );
    }

);

test(

    'SVI-003: preserves failed and skipped results',

    () => {

        const results = extractPlaywrightTests(

            createReport([

                {

                    status: 'unexpected',

                    results: [

                        { duration: 2000 }

                    ]
                },

                {

                    status: 'skipped',

                    results: []

                }

            ])

        );

        assert.deepEqual(

            results.map(result => result.status),

            ['FAILED', 'SKIPPED']

        );

        assert.equal(

            results[1].durationMs,

            null

        );
    }

);

test(

    'SVI-004: rejects unknown Playwright outcomes',

    () => {

        assert.throws(

            () => extractPlaywrightTests(

                createReport([

                    {

                        status: 'unknown',

                        results: []
                    }
                ])
            ),

            /Unsupported Playwright status: unknown/
        );
    }
);

// ==================================================
// Node.js Individual Result Integration
// ==================================================

test(

    'SVI-005: Node.js individual results match standardized summary',

    () => {

        const records = [

            createNodeRecord({

                name: 'INT-001: Successful validation',

                status: 'PASSED',

                durationMs: 1000
            }),

            createNodeRecord({

                name: 'INT-002: Failed validation',

                status: 'FAILED',

                durationMs: 2000
            }),

            createNodeRecord({

                name: 'INT-003: Successful reconciliation',

                status: 'PASSED',

                durationMs: 1500
            }),

            createNodeRecord({

                name: 'INT-004: Skipped validation',

                status: 'SKIPPED',

                durationMs: null
            })
        ];

        const metrics = {

            total: 4,

            executed: 3,

            passed: 2,

            failed: 1,

            skipped: 1,

            cancelled: 0,

            todo: 0,

            flaky: null
        };

        const results = extractNodeTests(records);

        // ---------- Individual Result Validation ----------

        assert.equal(results.length, 4);

        assert.deepEqual(

            results.map(result => result.status),

            [
                'PASSED',
                'FAILED',
                'PASSED',
                'SKIPPED'
            ]
        );

        assert.deepEqual(

            results.map(result => result.testCaseId),

            [
                'INT-001',
                'INT-002',
                'INT-003',
                'INT-004'
            ]
        );

        // ---------- Official Metric Reconciliation ----------

        assert.doesNotThrow(() => {

            validateIndividualResultCounts({

                tests: results,

                metrics,

                runner: 'NODE_TEST'
            });
        });

        // ---------- Duration Validation ----------

        assert.equal(results[0].durationMs, 1000);

        assert.equal(results[1].durationMs, 2000);

        assert.equal(results[2].durationMs, 1500);

        assert.equal(results[3].durationMs, null);
    }
);

test(

    'SVI-006: Node.js nested suite containers are not double-counted',

    (t) => {

        const { exitCode, report } =

            executeNodeReporterFixture(t, `

                const { describe, test } = require('node:test');

                const assert = require('node:assert/strict');

                describe('Outer reporting suite', () => {

                    test('INT-001: Outer validation', () => {

                        assert.equal(1, 1);
                    });

                    describe('Nested reporting suite', () => {

                        test('INT-002: Nested validation', () => {

                            assert.equal(2, 2);
                        });

                        test('INT-003: Additional validation', () => {

                            assert.equal(3, 3);
                        });
                    });
                });
            `);

        assert.equal(exitCode, 0);

        // ---------- Structured Reporting Metrics ----------

        const metrics = createIntegrationMetrics(report);

        assert.equal(metrics.total, 3);

        assert.equal(metrics.passed, 3);

        assert.equal(metrics.failed, 0);

        // ---------- Individual Result Extraction ----------

        const results = extractNodeTests(report.tests);

        assert.equal(results.length, 3);

        assert.deepEqual(

            results.map(result => result.testCaseId).sort(),

            [
                'INT-001',
                'INT-002',
                'INT-003'
            ]
        );

        assert.ok(

            results.every(

                result => result.status === 'PASSED'
            )
        );

        // ---------- Official Metric Reconciliation ----------

        assert.doesNotThrow(() => {

            validateIndividualResultCounts({

                tests: results,

                metrics,

                runner: 'NODE_TEST'
            });
        });
    }
);

test(

    'SVI-007: Node.js skipped, cancelled and TODO results are preserved',

    () => {

        const records = [

            createNodeRecord({

                name: 'INT-001: Successful validation',

                status: 'PASSED',

                durationMs: 1000
            }),

            createNodeRecord({

                name: 'INT-002: Skipped validation',

                status: 'SKIPPED',

                durationMs: null
            }),

            createNodeRecord({

                name: 'INT-003: Cancelled validation',

                status: 'CANCELLED',

                durationMs: 250
            }),

            createNodeRecord({

                name: 'INT-004: Pending validation',

                status: 'TODO',

                durationMs: 0
            })
        ];

        const results = extractNodeTests(records);

        assert.equal(results.length, 4);

        // ---------- Status Preservation ----------

        assert.deepEqual(

            results.map(result => result.status),

            [

                'PASSED',

                'SKIPPED',

                'CANCELLED',

                'TODO'
            ]
        );

        // ---------- Test Identity Preservation ----------

        assert.deepEqual(

            results.map(result => result.testCaseId),

            [

                'INT-001',

                'INT-002',

                'INT-003',

                'INT-004'
            ]
        );

        // ---------- Duration Preservation ----------

        assert.equal(results[0].durationMs, 1000);

        assert.equal(results[1].durationMs, null);

        assert.equal(results[2].durationMs, 250);

        assert.equal(results[3].durationMs, 0);

        // ---------- Metric Reconciliation ----------

        const metrics = summarizeNodeRecords(records);

        assert.equal(metrics.total, 4);

        assert.equal(metrics.passed, 1);

        assert.equal(metrics.skipped, 1);

        assert.equal(metrics.cancelled, 1);

        assert.equal(metrics.todo, 1);

        assert.equal(metrics.failed, 0);

        assert.doesNotThrow(() => {

            validateIndividualResultCounts({

                tests: results,

                metrics,

                runner: 'NODE_TEST'
            });
        });
    }
);

test(

    'SVI-012: rejects inconsistent Node.js individual result counts',

    () => {

        const records = [

            createNodeRecord({

                name: 'INT-001: Successful validation',

                status: 'PASSED'
            }),

            createNodeRecord({

                name: 'INT-002: Failed validation',

                status: 'FAILED'
            })
        ];

        const results = extractNodeTests(records);

        const metrics = {

            total: 2,

            passed: 2,

            failed: 0,

            skipped: 0,

            cancelled: 0,

            todo: 0,

            flaky: null
        };

        assert.throws(

            () => validateIndividualResultCounts({

                tests: results,

                metrics,

                runner: 'NODE_TEST'
            }),

            /mismatch/i
        );
    }
);

test(

    'SVI-013: Playwright individual results reconcile with official metrics',

    () => {

        const results = extractPlaywrightTests(

            createReport([

                {

                    status: 'expected',

                    results: [

                        { duration: 1000 }
                    ]
                },

                {

                    status: 'flaky',

                    results: [

                        { duration: 500 },

                        { duration: 1500 }
                    ]
                },

                {

                    status: 'unexpected',

                    results: [

                        { duration: 2000 }
                    ]
                },

                {

                    status: 'skipped',

                    results: []
                }
            ])
        );

        const metrics = {

            total: 4,

            executed: 3,

            passed: 1,

            failed: 1,

            flaky: 1,

            skipped: 1,

            cancelled: null,

            todo: null
        };

        assert.equal(results.length, 4);

        assert.deepEqual(

            results.map(result => result.status),

            [

                'PASSED',

                'FLAKY',

                'FAILED',

                'SKIPPED'
            ]
        );

        assert.equal(results[1].durationMs, 2000);

        assert.doesNotThrow(() => {

            validateIndividualResultCounts({

                tests: results,

                metrics,

                runner: 'PLAYWRIGHT'
            });
        });
    }
);