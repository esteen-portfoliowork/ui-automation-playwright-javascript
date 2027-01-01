// Dedicated Test Suite Result Views Unit Tests

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    SUITES,
    extractTestCaseId,
    validateIdentity,
    getPublicMetadata,
    normalizeStatus,
    normalizeDuration,
    projectTestResult,
    summarizeTests,
    validateSuiteCounts,
    resolveReportLink,
    buildSuiteResultViews,
    verifySuiteResultViews
} = require('../reporting/suite-result-views');

// ---------- Execution Identity Fixture ----------

const IDENTITY = {
    publicationId: 'qa-framework-123-1',
    repository: 'example/qa-framework',
    runId: '123',
    runAttempt: '1',
    commitSha: 'a'.repeat(40),
    executionType: 'RELEASE_TAG',
    releaseTag: 'v0.8.0'
};

// ---------- Public Metadata Fixture ----------

function createPublicCatalog() {

    return {
        schemaVersion: '1.0.0',

        suites: {

            'end-to-end': {

                'SD-001': {
                    title: 'Login with Valid Credentials',
                    module: 'Authentication'
                },

                'SD-007': {
                    title: 'View Inventory',
                    module: 'Inventory'
                },

                'SD-008': {
                    title: 'Validate Product Information',
                    module: 'Inventory'
                }
            },

            'reporting-integration': {

                'SVI-001': {
                    title: 'Validate Reporting Integration',
                    module: 'Reporting Integration'
                }
            },

            'reporting-portal': {

                'RPD-001': {
                    title: 'Displays Unavailable Portal Results',
                    module: 'Portal Regression'
                }
            }
        }
    };
}

// ---------- Individual Test Fixture ----------

function createTestRecord(
    testCaseIds,
    status = 'PASSED',
    durationMs = 1000
) {

    return {

        testCaseId:
            testCaseIds[0] || null,

        testCaseIds,

        status,

        durationMs
    };
}

// ---------- Suite Artifact Fixture ----------

function createSuiteArtifact({
    suiteId,
    runner,
    tests
}) {

    return {

        schemaVersion: '1.0.0',

        suiteId,

        runner,

        identity: {
            ...IDENTITY
        },

        tests
    };
}

// ---------- Complete Official Evidence Fixture ----------

function createFixture() {

    const suiteResults = [

        createSuiteArtifact({
            suiteId: 'end-to-end',
            runner: 'PLAYWRIGHT',

            tests: [
                createTestRecord(['SD-001']),
                createTestRecord(['SD-007', 'SD-008'])
            ]
        }),

        createSuiteArtifact({
            suiteId: 'reporting-integration',
            runner: 'NODE_TEST',

            tests: [
                createTestRecord(['SVI-001'])
            ]
        }),

        createSuiteArtifact({
            suiteId: 'reporting-portal',
            runner: 'PLAYWRIGHT',

            tests: [
                createTestRecord(['RPD-001'])
            ]
        })
    ];

    const dashboard = {

        schemaVersion: '1.0.0',

        available: true,

        execution: {
            ...IDENTITY
        },

        suites: suiteResults.map(source => {

            const counts =
                summarizeTests(source.tests);

            const isNode =
                source.runner === 'NODE_TEST';

            return {

                suiteId: source.suiteId,

                runner:
                    isNode
                        ? 'node:test'
                        : 'playwright',

                execution: {
                    ...IDENTITY
                },

                available: true,

                status:
                    counts.failed > 0
                        ? 'FAILED'
                        : 'PASSED',

                completedAt:
                    '2026-12-18T00:00:02.000Z',

                metrics: {

                    ...counts,

                    flaky:
                        isNode
                            ? null
                            : counts.flaky,

                    cancelled:
                        isNode
                            ? counts.cancelled
                            : null,

                    todo:
                        isNode
                            ? counts.todo
                            : null,

                    passRate: Number(

                        (
                            (
                                counts.passed +
                                counts.flaky
                            ) /
                            counts.total * 100
                        ).toFixed(2)

                    )

                }

            };

        })

    };

    const detailedReports = {

        schemaVersion: '1.0.0',

        available: true,

        ...IDENTITY,

        reports: dashboard.suites.map(suite => ({

            suiteId: suite.suiteId,

            format:
                suite.runner === 'node:test'
                    ? 'NODE_HTML'
                    : 'ALLURE',

            status: suite.status,

            completedAt: suite.completedAt,

            total: suite.metrics.total,

            failed: suite.metrics.failed,

            url:
                `reports/${suite.suiteId}/index.html`

        }))

    };

    return {

        identity: {
            ...IDENTITY
        },

        suiteResults,

        dashboard,

        detailedReports,

        publicCatalog:
            createPublicCatalog()
    };
}

// ---------- Test Case ID Extraction ----------

test('SRV-001: extracts a valid test case ID', () => {

    assert.equal(
        extractTestCaseId('SD-001 Login'),
        'SD-001'
    );
});

test('SRV-002: handles test case ID suffixes', () => {

    assert.equal(
        extractTestCaseId('SD-015-FAIL Filter'),
        'SD-015'
    );

    assert.equal(
        extractTestCaseId('SD-016-NOTAG Filter'),
        'SD-016'
    );
});

test('SRV-003: handles tests without IDs', () => {

    assert.equal(
        extractTestCaseId('Displays execution metrics'),
        null
    );
});

// ---------- Identity Validation ----------

test('SRV-004: accepts matching execution identity', () => {

    assert.equal(

        validateIdentity(
            { ...IDENTITY },
            IDENTITY
        ),

        true
    );
});

test('SRV-005: rejects stale execution identity', () => {

    assert.throws(

        () => validateIdentity(
            {
                ...IDENTITY,
                runId: '999'
            },
            IDENTITY
        ),

        /identity mismatch/
    );
});

// ---------- Public Metadata ----------

test('SRV-006: resolves approved public metadata', () => {

    const metadata = getPublicMetadata({

        suiteId: 'end-to-end',

        testCaseId: 'SD-001',

        catalog: createPublicCatalog(),

        index: 0
    });

    assert.deepEqual(metadata, {

        testCaseId: 'SD-001',

        testCaseIds: ['SD-001'],

        title: 'Login with Valid Credentials',

        module: 'Authentication'
    });
});

test('SRV-007: preserves multiple approved test IDs', () => {

    const metadata = getPublicMetadata({

        suiteId: 'end-to-end',

        testCaseId: 'SD-007',

        testCaseIds: [
            'SD-007',
            'SD-008'
        ],

        catalog: createPublicCatalog(),

        index: 0
    });

    assert.deepEqual(

        metadata.testCaseIds,

        ['SD-007', 'SD-008']
    );

    assert.equal(
        metadata.testCaseId,
        'SD-007'
    );
});

test('SRV-008: excludes unapproved associated IDs', () => {

    const metadata = getPublicMetadata({

        suiteId: 'end-to-end',

        testCaseId: 'SD-007',

        testCaseIds: [
            'SD-007',
            'PRIVATE-999'
        ],

        catalog: createPublicCatalog(),

        index: 0
    });

    assert.deepEqual(
        metadata.testCaseIds,
        ['SD-007']
    );
});

test('SRV-009: uses generic metadata for unapproved tests', () => {

    const metadata = getPublicMetadata({

        suiteId: 'end-to-end',

        testCaseId: 'SD-999',

        catalog: createPublicCatalog(),

        index: 2
    });

    assert.deepEqual(metadata, {

        testCaseId: null,

        testCaseIds: [],

        title: 'Test case 3',

        module: 'Unclassified'
    });
});

// ---------- Status and Duration Normalization ----------

test('SRV-010: normalizes supported statuses', () => {

    assert.equal(
        normalizeStatus('passed'),
        'PASSED'
    );

    assert.equal(
        normalizeStatus('failed'),
        'FAILED'
    );
});

test('SRV-011: rejects unsupported statuses', () => {

    assert.throws(

        () => normalizeStatus('UNKNOWN'),

        /Unsupported individual test status/
    );
});

test('SRV-012: preserves unavailable and zero durations', () => {

    assert.equal(
        normalizeDuration(null),
        null
    );

    assert.equal(
        normalizeDuration(0),
        0
    );

    assert.equal(
        normalizeDuration(100.5),
        101
    );
});

test('SRV-013: rejects invalid durations', () => {

    assert.throws(

        () => normalizeDuration(-1),

        /Invalid individual test duration/
    );
});

// ---------- Public Result Projection ----------

test('SRV-014: preserves failed test evidence', () => {

    const result = projectTestResult({

        suite: SUITES[0],

        record: createTestRecord(
            ['SD-001'],
            'FAILED',
            1200
        ),

        catalog: createPublicCatalog(),

        index: 0
    });

    assert.equal(
        result.status,
        'FAILED'
    );

    assert.equal(
        result.failureClassification,
        'TEST_FAILURE'
    );
});

test('SRV-015: excludes sensitive raw test fields', () => {

    const result = projectTestResult({

        suite: SUITES[0],

        record: {

            ...createTestRecord(
                ['SD-001'],
                'FAILED'
            ),

            title: 'Private raw title',

            error: 'Private error message',

            stack: 'Private stack trace',

            attachments: [
                'private-screenshot.png'
            ]
        },

        catalog: createPublicCatalog(),

        index: 0
    });

    assert.equal(
        Object.hasOwn(result, 'error'),
        false
    );

    assert.equal(
        Object.hasOwn(result, 'stack'),
        false
    );

    assert.equal(
        Object.hasOwn(result, 'attachments'),
        false
    );

    assert.equal(
        result.title,
        'Login with Valid Credentials'
    );
});

test('SRV-016: rejects unsupported runner statuses', () => {

    assert.throws(

        () => projectTestResult({

            suite: SUITES[1],

            record: createTestRecord(
                ['SVI-001'],
                'FLAKY'
            ),

            catalog: createPublicCatalog(),

            index: 0
        }),

        /Unsupported Node\.js test status/
    );
});

// ---------- Test Aggregation ----------

test('SRV-017: aggregates individual test statuses', () => {

    const counts = summarizeTests([

        createTestRecord(['SD-001'], 'PASSED'),

        createTestRecord(['SD-007'], 'FAILED'),

        createTestRecord(['SD-008'], 'FLAKY'),

        createTestRecord([], 'SKIPPED')
    ]);

    assert.deepEqual(counts, {

        total: 4,

        passed: 1,

        failed: 1,

        flaky: 1,

        skipped: 1,

        cancelled: 0,

        todo: 0
    });
});

test('SRV-018: rejects mismatched suite counts', () => {

    assert.throws(() => validateSuiteCounts({

        counts: {

            total: 2,

            passed: 2,

            failed: 0,

            flaky: 0,

            skipped: 0
        },

        expected: {

            total: 3,

            passed: 3,

            failed: 0,

            flaky: 0,

            skipped: 0
        },

        runner: 'playwright'

    }), /Suite test count mismatch/);
});

// ---------- Detailed Report Links ----------

test('SRV-019: accepts approved detailed report URL', () => {

    const fixture = createFixture();

    assert.equal(

        resolveReportLink({

            suiteId: 'end-to-end',

            catalog: fixture.detailedReports
        }),

        'reports/end-to-end/index.html'
    );
});

test('SRV-020: rejects unsafe detailed report URL', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].url =
        'javascript:alert(1)';

    assert.equal(

        resolveReportLink({

            suiteId: 'end-to-end',

            catalog: fixture.detailedReports
        }),

        null
    );
});

// ---------- Complete Dataset Generation ----------

test('SRV-021: builds all three dedicated suite views', () => {

    const result =
        buildSuiteResultViews(createFixture());

    assert.equal(
        result.schemaVersion,
        '1.0.0'
    );

    assert.equal(
        result.available,
        true
    );

    assert.equal(
        result.suites.length,
        3
    );

    assert.deepEqual(

        result.suites.map(suite => suite.suiteId),

        [
            'end-to-end',
            'reporting-integration',
            'reporting-portal'
        ]
    );
});

test('SRV-022: multiple test IDs remain one execution row', () => {

    const result =
        buildSuiteResultViews(createFixture());

    const suite =
        result.suites[0];

    assert.equal(
        suite.tests.length,
        2
    );

    assert.equal(
        suite.metrics.total,
        2
    );

    assert.deepEqual(

        suite.tests[1].testCaseIds,

        ['SD-007', 'SD-008']
    );
});

test('SRV-023: rejects missing suite evidence', () => {

    const fixture = createFixture();

    fixture.suiteResults.pop();

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required official suite evidence/
    );
});

test('SRV-024: rejects duplicate suite evidence', () => {

    const fixture = createFixture();

    fixture.suiteResults[2] =
        fixture.suiteResults[0];

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Missing or duplicate suite/
    );
});

test('SRV-025: rejects incorrect artifact runner', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].runner =
        'NODE_TEST';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid suite evidence/
    );
});

test('SRV-026: rejects unsupported artifact schema', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].schemaVersion =
        '2.0.0';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid suite evidence/
    );
});

test('SRV-027: rejects missing public catalog suite', () => {

    const fixture = createFixture();

    delete fixture.publicCatalog.suites[
        'reporting-portal'
    ];

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid public metadata suite/
    );
});

test('SRV-028: accepts empty public metadata catalog', () => {

    const fixture = createFixture();

    fixture.publicCatalog = {

        schemaVersion: '1.0.0',

        suites: {

            'end-to-end': {},

            'reporting-integration': {},

            'reporting-portal': {}
        }
    };

    const result =
        buildSuiteResultViews(fixture);

    assert.equal(
        result.available,
        true
    );

    assert.equal(
        result.suites[0].tests[0].title,
        'Test case 1'
    );
});

test('SRV-029: preserves valid failed suite evidence', () => {

    const fixture = createFixture();

    // ---------- Individual Test Evidence ----------

    fixture.suiteResults[0].tests[0].status =
        'FAILED';

    // ---------- Official Suite Summary ----------

    fixture.dashboard.suites[0].status =
        'FAILED';

    fixture.dashboard.suites[0].metrics.passed =
        1;

    fixture.dashboard.suites[0].metrics.failed =
        1;

    fixture.dashboard.suites[0].metrics.passRate =
        50;

    // ---------- Detailed Report Evidence ----------

    fixture.detailedReports.reports[0].status =
        'FAILED';

    fixture.detailedReports.reports[0].failed =
        1;

    // ---------- Generate Dedicated Views ----------

    const result =
        buildSuiteResultViews(fixture);

    // ---------- Validate Published Evidence ----------

    assert.equal(
        result.suites[0].status,
        'FAILED'
    );

    assert.equal(
        result.suites[0].metrics.total,
        2
    );

    assert.equal(
        result.suites[0].metrics.passed,
        1
    );

    assert.equal(
        result.suites[0].metrics.failed,
        1
    );

    assert.equal(
        result.suites[0].metrics.passRate,
        50
    );

    assert.equal(
        result.suites[0].tests[0].status,
        'FAILED'
    );

    assert.equal(
        result.suites[0].tests[0].failureClassification,
        'TEST_FAILURE'
    );
});

test('SRV-030: preserves unsupported runner metrics as null', () => {

    const result =
        buildSuiteResultViews(createFixture());

    const playwright =
        result.suites[0];

    const node =
        result.suites[1];

    assert.equal(
        playwright.metrics.cancelled,
        null
    );

    assert.equal(
        playwright.metrics.todo,
        null
    );

    assert.equal(
        node.metrics.flaky,
        null
    );
});

test('SRV-031: rejects stale individual suite evidence', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].identity.runAttempt =
        '2';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite result identity mismatch/
    );
});

test('SRV-032: rejects missing detailed report evidence', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports.pop();

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required official suite evidence is unavailable/

    );
});

// ---------- Staged Dataset Verification ----------

test('SRV-033: accepts matching staged dataset', () => {

    const expected =
        buildSuiteResultViews(createFixture());

    const actual =
        structuredClone(expected);

    assert.equal(

        verifySuiteResultViews({
            expected,
            actual
        }),

        true
    );
});

test('SRV-034: rejects modified staged dataset', () => {

    const expected =
        buildSuiteResultViews(createFixture());

    const actual =
        structuredClone(expected);

    actual.suites[0].metrics.passed =
        999;

    assert.throws(

        () => verifySuiteResultViews({
            expected,
            actual
        }),

        /Staged suite result views do not match/
    );
});

// ==========================================
// OFFICIAL PUBLICATION CONTRACT VALIDATION
// ==========================================

test('SRV-035: rejects stale dashboard execution identity', () => {

    const fixture = createFixture();

    fixture.dashboard.execution.runAttempt =
        '2';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite result identity mismatch: runAttempt/

    );
});

test('SRV-036: rejects stale suite summary identity', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[0].execution.runAttempt =
        '2';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite result identity mismatch: runAttempt/

    );
});

test('SRV-037: rejects inconsistent suite pass rate', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[0].metrics.passRate =
        50;

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite pass rate mismatch: end-to-end/

    );
});

test('SRV-038: rejects inconsistent suite execution status', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[0].status =
        'FAILED';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite execution status mismatch: end-to-end/

    );
});

test('SRV-039: rejects incorrect detailed report format', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].format =
        'NODE_HTML';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required detailed report unavailable: end-to-end/

    );
});

test('SRV-040: rejects inconsistent detailed report status', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].status =
        'FAILED';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Detailed report evidence mismatch: end-to-end/

    );
});

test('SRV-041: rejects inconsistent detailed report total', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].total =
        999;

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Detailed report evidence mismatch: end-to-end/

    );
});

test('SRV-042: rejects inconsistent detailed report failed count', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].failed =
        1;

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Detailed report evidence mismatch: end-to-end/

    );
});

test('SRV-043: rejects inconsistent detailed report timestamp', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[0].completedAt =
        '2026-12-17T00:00:02.000Z';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Detailed report evidence mismatch: end-to-end/

    );
});

test('SRV-044: rejects unsupported dashboard schema', () => {

    const fixture = createFixture();

    fixture.dashboard.schemaVersion =
        '99.0.0';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required official suite evidence is unavailable/

    );
});

test('SRV-045: rejects unsupported detailed reports schema', () => {

    const fixture = createFixture();

    fixture.detailedReports.schemaVersion =
        '99.0.0';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required official suite evidence is unavailable/

    );
});

test('SRV-046: rejects empty individual suite evidence', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].tests = [];

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid suite evidence: end-to-end/

    );
});

test('SRV-047: rejects cancelled official test execution', () => {

    const fixture = createFixture();

    // ---------- Individual Node.js Test Evidence ----------

    fixture.suiteResults[1].tests[0].status =
        'CANCELLED';

    // ---------- Matching Official Summary ----------

    const summary =
        fixture.dashboard.suites[1];

    summary.metrics.passed = 0;

    summary.metrics.cancelled = 1;

    summary.metrics.passRate = 0;

    summary.status = 'FAILED';

    // ---------- Matching Detailed Report ----------

    fixture.detailedReports.reports[1].status =
        'FAILED';

    // ---------- Publication Must Be Rejected ----------

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Cancelled test execution cannot be published/

    );
});

// ==========================================
// ADDITIONAL EXECUTION IDENTITY VALIDATION
// ==========================================

test('SRV-048: rejects missing execution identity field', () => {

    const identity = {
        ...IDENTITY
    };

    delete identity.commitSha;

    assert.throws(

        () => validateIdentity(
            identity,
            IDENTITY
        ),

        /Suite result identity mismatch: commitSha/
    );
});

test('SRV-049: rejects stale detailed report identity', () => {

    const fixture = createFixture();

    fixture.detailedReports.runAttempt =
        '2';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Suite result identity mismatch: runAttempt/
    );
});

// ==========================================
// PUBLIC METADATA CONTRACT VALIDATION
// ==========================================

test('SRV-050: rejects unsupported public catalog schema', () => {

    const fixture = createFixture();

    fixture.publicCatalog.schemaVersion =
        '99.0.0';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid public test metadata catalog/
    );
});

// ==========================================
// OFFICIAL EVIDENCE AVAILABILITY VALIDATION
// ==========================================

test('SRV-051: rejects duplicate detailed report evidence', () => {

    const fixture = createFixture();

    fixture.detailedReports.reports[2] = {

        ...fixture.detailedReports.reports[0]
    };

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required detailed report unavailable/
    );
});

test('SRV-052: rejects duplicate dashboard suite evidence', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[2] = {

        ...fixture.dashboard.suites[0]
    };

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Missing or duplicate suite/
    );
});

test('SRV-053: rejects unavailable official dashboard', () => {

    const fixture = createFixture();

    fixture.dashboard.available =
        false;

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Required official suite evidence is unavailable/
    );
});

test('SRV-054: rejects unavailable official suite summary', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[0].available =
        false;

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid suite evidence: end-to-end/
    );
});

test('SRV-055: rejects incorrect dashboard suite runner', () => {

    const fixture = createFixture();

    fixture.dashboard.suites[0].runner =
        'node:test';

    assert.throws(

        () => buildSuiteResultViews(fixture),

        /Invalid suite evidence: end-to-end/
    );
});

// ==========================================
// RUNNER-SPECIFIC METRIC VALIDATION
// ==========================================

test('SRV-056: includes flaky tests in suite pass rate', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].tests[0].status =
        'FLAKY';

    const summary =
        fixture.dashboard.suites[0];

    summary.metrics.passed = 1;

    summary.metrics.flaky = 1;

    summary.metrics.passRate = 100;

    const result =
        buildSuiteResultViews(fixture);

    const suite =
        result.suites[0];

    assert.equal(suite.metrics.total, 2);

    assert.equal(suite.metrics.passed, 1);

    assert.equal(suite.metrics.flaky, 1);

    assert.equal(suite.metrics.failed, 0);

    assert.equal(suite.metrics.passRate, 100);

    assert.equal(suite.status, 'PASSED');

    assert.equal(suite.tests[0].status, 'FLAKY');

    assert.equal(
        suite.tests[0].failureClassification,
        null
    );
});

test('SRV-057: includes skipped tests in total test count', () => {

    const fixture = createFixture();

    fixture.suiteResults[0].tests[0].status =
        'SKIPPED';

    const summary =
        fixture.dashboard.suites[0];

    summary.metrics.passed = 1;

    summary.metrics.skipped = 1;

    summary.metrics.passRate = 50;

    const result =
        buildSuiteResultViews(fixture);

    const suite =
        result.suites[0];

    assert.equal(suite.metrics.total, 2);

    assert.equal(suite.metrics.passed, 1);

    assert.equal(suite.metrics.skipped, 1);

    assert.equal(suite.metrics.failed, 0);

    assert.equal(suite.metrics.passRate, 50);

    assert.equal(suite.status, 'PASSED');

    assert.equal(suite.tests[0].status, 'SKIPPED');
});

test('SRV-058: preserves Node.js TODO test evidence', () => {

    const fixture = createFixture();

    // ---------- Individual Test Evidence ----------

    fixture.suiteResults[1].tests.push(

        createTestRecord(
            [],
            'TODO',
            0
        )
    );

    // ---------- Official Suite Summary ----------

    const summary =
        fixture.dashboard.suites[1];

    summary.metrics.total = 2;

    summary.metrics.passed = 1;

    summary.metrics.todo = 1;

    summary.metrics.passRate = 50;

    // ---------- Detailed Report Evidence ----------

    fixture.detailedReports.reports[1].total =
        2;

    // ---------- Generate Dataset ----------

    const result =
        buildSuiteResultViews(fixture);

    const suite =
        result.suites[1];

    assert.equal(suite.metrics.total, 2);

    assert.equal(suite.metrics.passed, 1);

    assert.equal(suite.metrics.todo, 1);

    assert.equal(suite.metrics.cancelled, 0);

    assert.equal(suite.metrics.flaky, null);

    assert.equal(suite.metrics.passRate, 50);

    assert.equal(suite.tests[1].status, 'TODO');

    assert.equal(suite.tests[1].durationMs, 0);
});

// ==========================================
// DETERMINISTIC DATASET GENERATION
// ==========================================

test('SRV-059: generates deterministic suite result views', () => {

    const fixture = createFixture();

    const first =
        buildSuiteResultViews(fixture);

    const second =
        buildSuiteResultViews(
            structuredClone(fixture)
        );

    assert.deepStrictEqual(

        first,

        second
    );

    assert.equal(

        JSON.stringify(first),

        JSON.stringify(second)
    );
});

// ==========================================
// COMPLETE PUBLIC DATASET PRIVACY VALIDATION
// ==========================================

test('SRV-060: excludes private evidence from complete dataset', () => {

    const fixture = createFixture();

    const privateMarker =
        'SYNTHETIC_PRIVATE_EVIDENCE_060';

    const record =
        fixture.suiteResults[0].tests[0];

    // ---------- Synthetic Private Evidence ----------

    record.title =
        `${privateMarker}_TITLE`;

    record.error =
        `${privateMarker}_ERROR`;

    record.stack =
        `${privateMarker}_STACK`;

    record.stdout =
        `${privateMarker}_STDOUT`;

    record.stderr =
        `${privateMarker}_STDERR`;

    record.attachments = [

        `${privateMarker}_ATTACHMENT`
    ];

    // ---------- Generate Public Dataset ----------

    const result =
        buildSuiteResultViews(fixture);

    const serialized =
        JSON.stringify(result);

    // ---------- Verify Privacy ----------

    assert.equal(

        serialized.includes(privateMarker),

        false
    );

    const publishedTest =
        result.suites[0].tests[0];

    for (const field of [

        'error',
        'stack',
        'stdout',
        'stderr',
        'attachments'

    ]) {

        assert.equal(

            Object.hasOwn(
                publishedTest,
                field
            ),

            false
        );
    }

    assert.equal(

        publishedTest.title,

        'Login with Valid Credentials'
    );

    assert.equal(

        publishedTest.testCaseId,

        'SD-001'
    );
});