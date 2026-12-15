// Test Data Normalization and Configurable Results Path Tests

// Import Node.js testing utilities
const test = require('node:test');
const assert = require('node:assert/strict');

// Import file system utilities
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Import functions from test-data.js
const {
    normalizePlaywrightResults,
    resolvePlaywrightResultsPath,
    readPlaywrightResults
} = require('./test-data');

// ---------- Test Configuration ----------

const REPORT_ENV_VARIABLE = 'QA_JSON_REPORT_FILE';

const DEFAULT_REPORT_PATH =
    'playwright-report/results.json';

const OFFICIAL_REPORT_PATH =
    'official-reporting-results/suites/end-to-end/results.json';

// ---------- Mock Playwright Report ----------

const mockReport = {
    suites: [
        {
            file: 'sauce-demo/filter.spec.js',
            specs: [
                {
                    title: 'Filter products',
                    tags: ['@regression'],
                    tests: [
                        {
                            title: 'Filter products by price',
                            projectName: 'chromium',
                            status: 'flaky',
                            tags: ['@filter'],
                            results: [
                                {
                                    status: 'failed',
                                    duration: 1000
                                },
                                {
                                    status: 'passed',
                                    duration: 800
                                }
                            ]
                        },
                        {
                            title: 'Filter products by name',
                            projectName: 'chromium',
                            status: 'expected',
                            results: [
                                {
                                    status: 'passed',
                                    duration: 500
                                }
                            ]
                        },
                        {
                            title: 'Filter unavailable products',
                            projectName: 'chromium',
                            status: 'unexpected',
                            results: [
                                {
                                    status: 'failed',
                                    duration: 700
                                }
                            ]
                        },
                        {
                            title: 'Filter with empty inventory',
                            projectName: 'chromium',
                            status: 'skipped',
                            results: [
                                {
                                    status: 'skipped',
                                    duration: 0
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ]
};

// ---------- Test Helpers ----------

// Restore the original environment variable after each test.
function configureReportPath(t, filePath) {
    const originalPath =
        process.env[REPORT_ENV_VARIABLE];

    t.after(() => {
        if (originalPath === undefined) {
            delete process.env[REPORT_ENV_VARIABLE];
        } else {
            process.env[REPORT_ENV_VARIABLE] =
                originalPath;
        }
    });

    if (filePath === undefined) {
        delete process.env[REPORT_ENV_VARIABLE];
    } else {
        process.env[REPORT_ENV_VARIABLE] =
            filePath;
    }
}

// Create an isolated temporary workspace.
function createWorkspace(t) {
    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'test-data-'
        )
    );

    t.after(() => {
        fs.rmSync(workspace, {
            recursive: true,
            force: true
        });
    });

    return workspace;
}

// Write a Playwright JSON report fixture.
function writeReport(filePath, report = mockReport) {
    fs.mkdirSync(
        path.dirname(filePath),
        {
            recursive: true
        }
    );

    fs.writeFileSync(
        filePath,
        JSON.stringify(report, null, 2),
        'utf8'
    );

    return filePath;
}

// ---------- Test Normalization ----------

test('TD-001: normalizes all Playwright test records', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests.length, 4);
});

// ---------- Test Status Classification ----------

test('TD-002: correctly classifies flaky tests', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[0].status, 'flaky');
});

test('TD-003: correctly classifies passed tests', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[1].status, 'passed');
});

test('TD-004: correctly classifies failed tests', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[2].status, 'failed');
});

test('TD-005: correctly classifies skipped tests', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[3].status, 'skipped');
});

// ---------- Test Duration ----------

test('TD-006: preserves duration across all retry attempts', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[0].durationMs, 1800);
});

// ---------- Test Retries ----------

test('TD-007: correctly calculates retry count', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(tests[0].retries, 1);
});

// ---------- Application Metadata ----------

test('TD-008: correctly identifies application', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(
        tests[0].application,
        'SauceDemo'
    );
});

// ---------- Module Metadata ----------

test('TD-009: correctly identifies module', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.equal(
        tests[0].module,
        'filter'
    );
});

// ---------- Tag Normalization ----------

test('TD-010: combines and normalizes spec and test tags', () => {
    const tests =
        normalizePlaywrightResults(mockReport);

    assert.deepEqual(
        tests[0].tags,
        ['regression', 'filter']
    );
});

// ---------- Default Results Path ----------

test('TD-011: uses the default Playwright results path', t => {
    configureReportPath(t);

    const reportPath =
        resolvePlaywrightResultsPath();

    assert.equal(
        reportPath,
        path.resolve(DEFAULT_REPORT_PATH)
    );
});

// ---------- Configured Results Path ----------

test('TD-012: uses the configured official results path', t => {
    configureReportPath(
        t,
        OFFICIAL_REPORT_PATH
    );

    const reportPath =
        resolvePlaywrightResultsPath();

    assert.equal(
        reportPath,
        path.resolve(OFFICIAL_REPORT_PATH)
    );
});

// ---------- Explicit Results Path ----------

test('TD-013: explicit results path overrides environment configuration', t => {
    configureReportPath(
        t,
        OFFICIAL_REPORT_PATH
    );

    const explicitPath =
        'fixtures/results.json';

    const reportPath =
        resolvePlaywrightResultsPath(explicitPath);

    assert.equal(
        reportPath,
        path.resolve(explicitPath)
    );
});

// ---------- Empty Environment Variable ----------

test('TD-014: empty environment configuration uses the default path', t => {
    configureReportPath(t, '');

    const reportPath =
        resolvePlaywrightResultsPath();

    assert.equal(
        reportPath,
        path.resolve(DEFAULT_REPORT_PATH)
    );
});

// ---------- Read Explicit Results ----------

test('TD-015: reads and normalizes an explicit results file', t => {
    const workspace = createWorkspace(t);

    const reportPath = writeReport(
        path.join(
            workspace,
            'results.json'
        )
    );

    const tests =
        readPlaywrightResults(reportPath);

    assert.equal(tests.length, 4);

    assert.equal(tests[0].status, 'flaky');
    assert.equal(tests[1].status, 'passed');
    assert.equal(tests[2].status, 'failed');
    assert.equal(tests[3].status, 'skipped');

    assert.equal(
        tests[0].application,
        'SauceDemo'
    );
});

// ---------- Read Configured Results ----------

test('TD-016: reads and normalizes the configured results file', t => {
    const workspace = createWorkspace(t);

    const reportPath = writeReport(
        path.join(
            workspace,
            OFFICIAL_REPORT_PATH
        )
    );

    configureReportPath(
        t,
        reportPath
    );

    const tests =
        readPlaywrightResults();

    assert.deepEqual(
        tests,
        normalizePlaywrightResults(mockReport)
    );
});

// ---------- Explicit Path Priority ----------

test('TD-017: reads explicit results instead of configured results', t => {
    const workspace = createWorkspace(t);

    const configuredPath = path.join(
        workspace,
        'configured-results.json'
    );

    // Configure a missing file.
    configureReportPath(
        t,
        configuredPath
    );

    // Create a valid explicit results file.
    const explicitPath = writeReport(
        path.join(
            workspace,
            'explicit-results.json'
        )
    );

    const tests =
        readPlaywrightResults(explicitPath);

    assert.equal(tests.length, 4);

    assert.deepEqual(
        tests,
        normalizePlaywrightResults(mockReport)
    );
});

// ---------- Missing Explicit Results ----------

test('TD-018: rejects a missing explicit results file', t => {
    const workspace = createWorkspace(t);

    const reportPath = path.join(
        workspace,
        'missing-results.json'
    );

    assert.throws(
        () => readPlaywrightResults(reportPath),
        /Playwright results file not found/
    );
});

// ---------- Missing Configured Results ----------

test('TD-019: rejects a missing configured results file', t => {
    const workspace = createWorkspace(t);

    const reportPath = path.join(
        workspace,
        'missing-results.json'
    );

    configureReportPath(
        t,
        reportPath
    );

    assert.throws(
        () => readPlaywrightResults(),
        /Playwright results file not found/
    );
});

// ---------- Malformed Results ----------

test('TD-020: rejects malformed Playwright results JSON', t => {
    const workspace = createWorkspace(t);

    const reportPath = path.join(
        workspace,
        'results.json'
    );

    fs.writeFileSync(
        reportPath,
        '{"suites":}',
        'utf8'
    );

    configureReportPath(
        t,
        reportPath
    );

    assert.throws(
        () => readPlaywrightResults(),
        /Unable to parse Playwright results/
    );
});

// ---------- Invalid Report Structure ----------

test('TD-021: rejects structurally invalid Playwright reports', t => {
    const workspace = createWorkspace(t);

    const reportPath = writeReport(
        path.join(
            workspace,
            'results.json'
        ),
        {
            invalidReport: true
        }
    );

    assert.throws(
        () => readPlaywrightResults(reportPath)
    );
});

// ---------- Prevent Incorrect Results Fallback ----------

test('TD-022: does not fall back to configured results when explicit results are missing', t => {
    const workspace = createWorkspace(t);

    const configuredPath = writeReport(
        path.join(
            workspace,
            'configured-results.json'
        )
    );

    configureReportPath(
        t,
        configuredPath
    );

    const explicitPath = path.join(
        workspace,
        'missing-explicit-results.json'
    );

    assert.throws(
        () => readPlaywrightResults(explicitPath),
        /Playwright results file not found/
    );
});

// ---------- ----------