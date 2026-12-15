// Structured Reporting Integration Result Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const {

    buildStructuredResults,

    validateStructuredResults,

    createIntegrationMetrics,

    determineIntegrationStatus

} = require(
    '../core/reporting-integration-results'
);

// ---------- Fixtures ----------

function createEvent(
    name,
    type = 'test:pass',
    overrides = {}
) {

    return {

        type,

        data: {

            name,

            nesting: 0,

            file: 'tests/example.test.js',

            line: 10,

            column: 1,

            details: {

                type: 'test',

                duration_ms: 10
            },

            ...overrides
        }
    };
}

function createSummary(
    overrides = {},
    file
) {

    return {

        type: 'test:summary',

        data: {

            success: true,

            duration_ms: 100,

            file,

            counts: {

                tests: 1,

                passed: 1,

                failed: 0,

                skipped: 0,

                cancelled: 0,

                todo: 0,

                suites: 0,

                ...overrides
            }
        }
    };
}

function createFailure(
    failureType = 'testCodeFailure'
) {

    return {

        message: 'Test execution failed.',

        code: 'ERR_TEST_FAILURE',

        failureType
    };
}

// ---------- Successful Test ----------

test('RIR-001: captures an individual passed test', () => {

    const report = buildStructuredResults([

        createEvent('Successful test'),

        createSummary()
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.summary.total, 1);

    assert.equal(report.summary.passed, 1);

    assert.equal(report.tests[0].status, 'PASSED');

    assert.equal(

        report.tests[0].name,

        'Successful test'
    );
});

// ---------- Failed Test ----------

test('RIR-002: preserves ordinary test failure details', () => {

    const summary = createSummary({

        passed: 0,

        failed: 1
    });

    summary.data.success = false;

    const report = buildStructuredResults([

        createEvent(

            'Failed assertion',

            'test:fail',

            {

                details: {

                    type: 'test',

                    duration_ms: 10,

                    error: createFailure()
                }
            }
        ),

        summary
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.summary.failed, 1);

    assert.equal(report.tests[0].status, 'FAILED');

    assert.equal(report.executionErrors.length, 0);
});

// ---------- Skipped Test ----------

test('RIR-003: preserves skipped test results', () => {

    const report = buildStructuredResults([

        createEvent(

            'Skipped test',

            'test:pass',

            {
                skip: 'Not supported'
            }
        ),

        createSummary({

            passed: 0,

            skipped: 1
        })
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.tests[0].status, 'SKIPPED');

    assert.equal(report.summary.skipped, 1);

    assert.equal(

        report.tests[0].skipReason,

        'Not supported'
    );
});

// ---------- TODO Test ----------

test('RIR-004: preserves TODO tests independently', () => {

    const report = buildStructuredResults([

        createEvent(

            'Future test',

            'test:pass',

            {
                todo: true
            }
        ),

        createSummary({

            passed: 0,

            todo: 1
        })
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.tests[0].status, 'TODO');

    assert.equal(report.summary.todo, 1);
});

// ---------- Ignore Non-Terminal Events ----------

test('RIR-005: does not count start and complete events', () => {

    const report = buildStructuredResults([

        createEvent('Example', 'test:start'),

        createEvent('Example', 'test:complete'),

        createEvent('Example', 'test:pass'),

        createSummary()
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.tests.length, 1);
});

// ---------- Ignore Structural Suites ----------

test('RIR-006: excludes describe suite records from test counts', () => {

    const report = buildStructuredResults([

        createEvent('Actual test'),

        createEvent(

            'Structural suite',

            'test:pass',

            {

                details: {

                    type: 'suite',

                    duration_ms: 20
                }
            }
        ),

        createSummary({

            suites: 1
        })
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.tests.length, 1);

    assert.equal(report.summary.suites, 1);
});

// ---------- Nested Tests ----------

test('RIR-007: counts parent and child tests once each', () => {

    const report = buildStructuredResults([

        createEvent(

            'Child test',

            'test:pass',

            {
                nesting: 1
            }
        ),

        createEvent('Parent test'),

        createSummary({

            tests: 2,

            passed: 2
        })
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.summary.total, 2);

    assert.equal(report.tests.length, 2);
});

// ---------- Per-File Summaries ----------

test('RIR-008: ignores per-file summaries', () => {

    const report = buildStructuredResults([

        createEvent('Example'),

        createSummary(

            {},

            'tests/example.test.js'
        ),

        createSummary()
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.summary.total, 1);
});

// ---------- Duplicate Aggregate Summaries ----------

test('RIR-009: rejects duplicate final summaries', () => {

    const report = buildStructuredResults([

        createEvent('Example'),

        createSummary(),

        createSummary()
    ]);

    assert.equal(report.validation.valid, false);

    assert.match(

        report.validation.issues.join(' '),

        /Multiple final/
    );
});

// ---------- Missing Summary ----------

test('RIR-010: rejects missing final summary', () => {

    const report = buildStructuredResults([

        createEvent('Example')
    ]);

    assert.equal(report.validation.valid, false);

    assert.equal(report.summary, null);
});

// ---------- Count Mismatch ----------

test('RIR-011: rejects mismatched individual and summary counts', () => {

    const report = buildStructuredResults([

        createEvent('Example'),

        createSummary({

            tests: 2,

            passed: 2
        })
    ]);

    assert.equal(report.validation.valid, false);

    assert.match(

        report.validation.issues.join(' '),

        /Test count mismatch/
    );
});

// ---------- Duplicate Test IDs ----------

test('RIR-012: rejects duplicate test result IDs', () => {

    const report = buildStructuredResults([

        createEvent('First'),

        createEvent('Second'),

        createSummary({

            tests: 2,

            passed: 2
        })
    ]);

    report.tests[1].id =
        report.tests[0].id;

    assert.throws(

        () => validateStructuredResults(report),

        /Duplicate test result ID/
    );
});

// ---------- Timeout Classification ----------

test('RIR-013: distinguishes timeout errors from ordinary failures', () => {

    const summary = createSummary({

        passed: 0,

        cancelled: 1
    });

    summary.data.success = false;

    const report = buildStructuredResults([

        createEvent(

            'Timeout test',

            'test:fail',

            {

                details: {

                    type: 'test',

                    error: createFailure(
                        'testTimeoutFailure'
                    )
                }
            }
        ),

        summary
    ]);

    assert.equal(report.validation.valid, true);

    assert.equal(report.tests[0].status, 'ERROR');

    assert.equal(report.summary.cancelled, 1);

    assert.equal(report.executionErrors.length, 1);
});

// ---------- Propagated Failure ----------

test('RIR-014: identifies propagated parent failure', () => {

    const summary = createSummary({

        tests: 2,

        passed: 0,

        failed: 2
    });

    summary.data.success = false;

    const report = buildStructuredResults([

        createEvent(

            'Failed child',

            'test:fail',

            {

                nesting: 1,

                details: {

                    type: 'test',

                    error: createFailure()
                }
            }
        ),

        createEvent(

            'Failed parent',

            'test:fail',

            {

                details: {

                    type: 'test',

                    error: createFailure(
                        'subtestsFailed'
                    )
                }
            }
        ),

        summary
    ]);

    const metrics =
        createIntegrationMetrics(report);

    assert.equal(metrics.failed, 2);

    assert.equal(metrics.ordinaryFailed, 1);

    assert.equal(

        report.tests[1].failure.propagated,

        true
    );
});

// ---------- Successful Suite Classification ----------

test('RIR-015: identifies a successful integration suite', () => {

    const report = buildStructuredResults([

        createEvent('Example'),

        createSummary()
    ]);

    assert.equal(

        determineIntegrationStatus({

            exitCode: 0,

            report
        }),

        'PASSED'
    );
});

// ---------- Invalid Reporting Classification ----------

test('RIR-016: invalid reporting results produce ERROR', () => {

    assert.equal(

        determineIntegrationStatus({

            exitCode: 0,

            report: null
        }),

        'ERROR'
    );
});

// ---------- Infrastructure Failure ----------

test('RIR-017: process errors produce ERROR', () => {

    assert.equal(

        determineIntegrationStatus({

            exitCode: null,

            report: null,

            executionError: 'Process could not start.'
        }),

        'ERROR'
    );
});

// ---------- Flaky Metric ----------

test('RIR-018: does not fabricate flaky metrics', () => {

    const report = buildStructuredResults([

        createEvent('Example'),

        createSummary()
    ]);

    const metrics =
        createIntegrationMetrics(report);

    assert.equal(metrics.flaky, null);

    assert.equal(metrics.failed, 0);

    assert.equal(metrics.skipped, 0);
});