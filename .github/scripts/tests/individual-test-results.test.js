const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    extractTestCaseIds,
    normalizeDuration,
    createIndividualTestResult,
    buildIndividualTestResults
} = require('../reporting/individual-test-results');

const {
    extractPlaywrightTests
} = require('../reporting/playwright-individual-results');

const {
    resolveNodeStatus,
    extractNodeTests
} = require('../reporting/node-individual-results');

// ---------- Fixtures ----------

const identity = {
    publicationId: 'qa-framework-123-1',
    repository: 'example/qa-framework',
    runId: '123',
    runAttempt: '1',
    commitSha: 'a'.repeat(40),
    executionType: 'RELEASE_TAG',
    releaseTag: 'v0.8.0'
};

function createPlaywrightReport(
    title,
    status,
    results = []
) {
    return {
        suites: [
            {
                suites: [
                    {
                        specs: [
                            {
                                title,
                                tests: [
                                    {
                                        status,
                                        results
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ]
    };
}

// ---------- Test Case ID Extraction ----------

test('ITR-001: extracts a single test case ID', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'SD-001 Login with Valid Credentials'
        ),
        ['SD-001']
    );
});

test('ITR-002: extracts multiple test case IDs', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'SD-007 SD-008 View Inventory'
        ),
        ['SD-007', 'SD-008']
    );
});

test('ITR-003: handles failure test suffix', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'SD-015-FAIL Fail Filter Products'
        ),
        ['SD-015']
    );
});

test('ITR-004: handles untagged test suffix', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'SD-016-NOTAG No Tag Filter Products'
        ),
        ['SD-016']
    );
});

test('ITR-005: handles tests without permanent IDs', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'displays execution metrics'
        ),
        []
    );
});

test('ITR-006: removes duplicate associated IDs', () => {
    assert.deepEqual(
        extractTestCaseIds(
            'SD-007 SD-007 View Inventory'
        ),
        ['SD-007']
    );
});

// ---------- Duration Normalization ----------

test('ITR-007: preserves zero duration', () => {
    assert.equal(
        normalizeDuration(0),
        0
    );
});

test('ITR-008: invalid durations remain unavailable', () => {
    assert.equal(
        normalizeDuration(-1),
        null
    );

    assert.equal(
        normalizeDuration(undefined),
        null
    );

    assert.equal(
        normalizeDuration(Infinity),
        null
    );
});

// ---------- Individual Result Projection ----------

test('ITR-009: preserves multiple associated IDs', () => {
    const result = createIndividualTestResult({
        title: 'SD-007 SD-008 View Inventory',
        status: 'PASSED',
        durationMs: 1200
    });

    assert.deepEqual(result, {
        testCaseId: 'SD-007',
        testCaseIds: ['SD-007', 'SD-008'],
        status: 'PASSED',
        durationMs: 1200
    });
});

test('ITR-010: raw sensitive fields are not exposed', () => {
    const result = createIndividualTestResult({
        title: 'SD-001 Login',
        status: 'FAILED',
        durationMs: 100,
        error: 'Private error message',
        stack: 'Private stack trace',
        attachments: ['private-screenshot.png']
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
});

// ---------- Playwright Extraction ----------

test('ITR-011: extracts nested Playwright tests', () => {
    const report = createPlaywrightReport(
        'SD-001 Login',
        'expected',
        [{ duration: 1200 }]
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'PASSED');
});

test('ITR-012: retries produce one flaky result', () => {
    const report = createPlaywrightReport(
        'SD-001 Login',
        'flaky',
        [
            { duration: 1000 },
            { duration: 500 }
        ]
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'FLAKY');
    assert.equal(results[0].durationMs, 1500);
});

test('ITR-013: multiple IDs produce one result', () => {
    const report = createPlaywrightReport(
        'SD-007 SD-008 View Inventory',
        'expected',
        [{ duration: 1000 }]
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results.length, 1);

    assert.deepEqual(
        results[0].testCaseIds,
        ['SD-007', 'SD-008']
    );
});

test('ITR-014: failure suffix does not determine status', () => {
    const report = createPlaywrightReport(
        'SD-015-FAIL Filter Products',
        'expected',
        [{ duration: 1000 }]
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results[0].status, 'PASSED');
});

test('ITR-015: preserves failed Playwright results', () => {
    const report = createPlaywrightReport(
        'SD-001 Login',
        'unexpected',
        [{ duration: 1000 }]
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results[0].status, 'FAILED');
});

test('ITR-016: preserves skipped Playwright results', () => {
    const report = createPlaywrightReport(
        'SD-001 Login',
        'skipped'
    );

    const results = extractPlaywrightTests(report);

    assert.equal(results[0].status, 'SKIPPED');
    assert.equal(results[0].durationMs, null);
});

test('ITR-017: rejects unknown Playwright status', () => {
    const report = createPlaywrightReport(
        'SD-001 Login',
        'unknown'
    );

    assert.throws(
        () => extractPlaywrightTests(report),
        /Unsupported Playwright status/
    );
});

// ---------- Node.js Extraction ----------

test('ITR-018: extracts normalized Node.js records', () => {
    const results = extractNodeTests([
        {
            name: 'AHI-001: creates persistent archive',
            status: 'passed',
            durationMs: 1000
        }
    ]);

    assert.equal(results.length, 1);
    assert.equal(results[0].testCaseId, 'AHI-001');
    assert.equal(results[0].status, 'PASSED');
});

test('ITR-019: preserves Node.js supported statuses', () => {
    const statuses = [
        'passed',
        'failed',
        'skipped',
        'cancelled',
        'todo'
    ];

    const results = extractNodeTests(
        statuses.map(status => ({
            name: 'AHI-001: test',
            status,
            durationMs: 100
        }))
    );

    assert.deepEqual(
        results.map(result => result.status),
        [
            'PASSED',
            'FAILED',
            'SKIPPED',
            'CANCELLED',
            'TODO'
        ]
    );
});

test('ITR-020: rejects unsupported Node.js flaky status', () => {
    assert.throws(
        () => extractNodeTests([
            {
                name: 'AHI-001: test',
                status: 'flaky',
                durationMs: 100
            }
        ]),
        /Unsupported Node.js test status/
    );
});

// ---------- Normalized Result Contract ----------

test('ITR-021: builds normalized individual test results', () => {
    const report = buildIndividualTestResults({
        suiteId: 'end-to-end',
        runner: 'PLAYWRIGHT',
        identity,
        tests: [
            createIndividualTestResult({
                title: 'SD-001 Login',
                status: 'PASSED',
                durationMs: 100
            })
        ]
    });

    assert.equal(report.schemaVersion, '1.0.0');
    assert.equal(report.suiteId, 'end-to-end');
    assert.deepEqual(report.identity, identity);
    assert.equal(report.tests.length, 1);
});

test('ITR-022: rejects mismatched suite runner', () => {
    assert.throws(
        () => buildIndividualTestResults({
            suiteId: 'reporting-integration',
            runner: 'PLAYWRIGHT',
            identity,
            tests: []
        }),
        /Invalid suite or runner/
    );
});

test('ITR-023: rejects missing execution identity', () => {
    assert.throws(
        () => buildIndividualTestResults({
            suiteId: 'end-to-end',
            runner: 'PLAYWRIGHT',
            identity: null,
            tests: []
        }),
        /identity is required/
    );
});

test('ITR-024: rejects invalid test status', () => {
    assert.throws(
        () => createIndividualTestResult({
            title: 'SD-001 Login',
            status: 'UNKNOWN',
            durationMs: 100
        }),
        /Unsupported individual test status/
    );
});

// ---------- Node.js Structured Reporter Compatibility ----------

test('NIR-001: extracts uppercase Node.js statuses', () => {

    const records = [

        {
            name: 'AI-001: validates reporting availability',
            status: 'PASSED',
            durationMs: 100
        },

        {
            name: 'AI-002: validates unavailable reporting',
            status: 'FAILED',
            durationMs: 200
        },

        {
            name: 'AI-003: validates skipped reporting',
            status: 'SKIPPED',
            durationMs: 0
        },

        {
            name: 'AI-004: validates TODO reporting',
            status: 'TODO',
            durationMs: null
        }
    ];

    const results =
        extractNodeTests(records);

    assert.equal(
        results.length,
        4
    );

    assert.deepEqual(

        results.map(result => result.status),

        [
            'PASSED',
            'FAILED',
            'SKIPPED',
            'TODO'
        ]
    );
});

test('NIR-002: rejects execution error records', () => {

    assert.throws(

        () => extractNodeTests([{

            name: 'AI-001: execution error',

            status: 'ERROR',

            executionError: true,

            durationMs: 100
        }]),

        /Node.js execution error records cannot be published/
    );
});

test('NIR-003: rejects synthetic file execution failures', () => {

    assert.throws(

        () => extractNodeTests([{

            name: 'example.test.js',

            kind: 'FILE_EXECUTION',

            status: 'FAILED',

            durationMs: 100
        }]),

        /Node.js execution error records cannot be published/
    );
});

test('NIR-004: rejects missing test names', () => {

    assert.throws(

        () => extractNodeTests([{

            status: 'PASSED',

            durationMs: 100
        }]),

        /Node.js test name is required/
    );
});

test('NIR-005: rejects empty test names', () => {

    assert.throws(

        () => extractNodeTests([{

            name: '   ',

            status: 'PASSED',

            durationMs: 100
        }]),

        /Node.js test name is required/
    );
});

test('NIR-006: rejects arrays as individual records', () => {

    assert.throws(

        () => extractNodeTests([
            []
        ]),

        /Invalid Node.js test record/
    );
});

test('NIR-007: excludes private structured reporter fields', () => {

    const results = extractNodeTests([{

        id: 'test-1',

        name: 'AI-001: validates reporting',

        status: 'FAILED',

        durationMs: 100,

        kind: 'TEST',

        executionError: false,

        file: 'private/example.test.js',

        line: 10,

        column: 5,

        skipReason: 'Private skip reason',

        todoReason: 'Private TODO reason',

        failure: {

            message: 'Private error message',

            stack: 'Private stack trace'
        }
    }]);

    const result = results[0];

    for (const field of [

        'file',

        'line',

        'column',

        'failure',

        'stack',

        'skipReason',

        'todoReason',

        'executionError',

        'kind',

        'name'
    ]) {

        assert.equal(

            Object.hasOwn(result, field),

            false
        );
    }

    assert.equal(
        result.testCaseId,
        'AI-001'
    );

    assert.equal(
        result.status,
        'FAILED'
    );
});

test('NIR-008: preserves multiple test case IDs in one record', () => {

    const results = extractNodeTests([{

        name: 'AI-001 AI-002: validates reporting',

        status: 'PASSED',

        durationMs: 100
    }]);

    assert.equal(
        results.length,
        1
    );

    assert.equal(
        results[0].testCaseId,
        'AI-001'
    );

    assert.deepEqual(

        results[0].testCaseIds,

        ['AI-001', 'AI-002']
    );
});

test('NIR-009: preserves unavailable duration', () => {

    const results = extractNodeTests([{

        name: 'AI-001: validates reporting',

        status: 'PASSED',

        durationMs: null
    }]);

    assert.equal(
        results[0].durationMs,
        null
    );
});

test('NIR-010: preserves counted nested Node.js test records', () => {

    const results = extractNodeTests([

        {
            name: 'AI-001: parent test',
            status: 'PASSED',
            kind: 'TEST',
            nesting: 0,
            durationMs: 200
        },

        {
            name: 'AI-002: nested test',
            status: 'PASSED',
            kind: 'TEST',
            nesting: 1,
            durationMs: 100
        }
    ]);

    assert.equal(
        results.length,
        2
    );

    assert.equal(
        results[0].testCaseId,
        'AI-001'
    );

    assert.equal(
        results[1].testCaseId,
        'AI-002'
    );
});