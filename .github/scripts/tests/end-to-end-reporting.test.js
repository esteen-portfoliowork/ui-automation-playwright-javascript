// Standardized End-to-End Reporting Regression Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    createUnavailableMetrics,

    createEndToEndMetrics,

    resolveExecutionTiming,

    validateEndToEndIdentity,

    validateMetricConsistency,

    resolveReportReference,

    readEndToEndAnalytics

} = require('../core/end-to-end-reporting');

// ---------- Fixtures ----------

const IDENTITY = {

    publicationId:
        'qa-framework-123456-1',

    repository:
        'example/qa-framework',

    runId:
        '123456',

    runAttempt:
        '1',

    executionType:
        'SCHEDULED',

    commitSha:
        'a'.repeat(40),

    releaseTag:
        null
};

function createCounts(overrides = {}) {

    return {

        passed: 20,

        failed: 2,

        flaky: 2,

        skipped: 1,

        ...overrides
    };
}

function createMetrics() {

    return createEndToEndMetrics(
        createCounts()
    );
}

function createSuite(overrides = {}) {

    return {

        ...IDENTITY,

        suiteId:
            'end-to-end',

        status:
            'FAILED',

        exitCode: 1,

        startedAt:
            '2026-12-15T09:55:00.000Z',

        completedAt:
            '2026-12-15T09:56:00.000Z',

        durationMs: 60000,

        metrics:
            createMetrics(),

        ...overrides
    };
}

function createWorkspace(t) {

    const workspace = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'end-to-end-reporting-'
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

function createAnalytics(overrides = {}) {

    return {

        execution: {
            ...IDENTITY
        },

        applications: [

            {
                application: 'SauceDemo',
                total: 25
            }
        ],

        modules: [

            {
                module: 'Authentication',
                total: 10
            },

            {
                module: 'Inventory',
                total: 15
            }
        ],

        tags: [

            {
                tag: '@smoke',
                total: 10
            },

            {
                tag: '@e2e',
                total: 25
            }
        ],

        ...overrides
    };
}

// ---------- Metrics ----------

test('E2R-001: preserves all test counts', () => {

    const metrics = createMetrics();

    assert.equal(metrics.total, 25);

    assert.equal(metrics.executed, 24);

    assert.equal(metrics.passed, 20);

    assert.equal(metrics.failed, 2);

    assert.equal(metrics.flaky, 2);

    assert.equal(metrics.skipped, 1);
});

test('E2R-002: includes flaky tests in pass rate', () => {

    const metrics = createMetrics();

    assert.equal(metrics.passRate, 88);

    assert.equal(metrics.failureRate, 8);

    assert.equal(metrics.flakyRate, 8);

    assert.equal(metrics.skippedRate, 4);
});

test('E2R-003: preserves actual zero values', () => {

    const metrics = createEndToEndMetrics({

        passed: 10,

        failed: 0,

        flaky: 0,

        skipped: 0
    });

    assert.equal(metrics.failed, 0);

    assert.equal(metrics.flaky, 0);

    assert.equal(metrics.skipped, 0);

    assert.equal(metrics.failureRate, 0);

    assert.equal(metrics.passRate, 100);
});

test('E2R-004: unavailable metrics remain null', () => {

    const metrics =
        createUnavailableMetrics();

    for (const value of Object.values(metrics)) {

        assert.equal(value, null);
    }
});

test('E2R-005: rejects negative test counts', () => {

    assert.throws(

        () => createEndToEndMetrics(

            createCounts({
                failed: -1
            })
        ),

        /Invalid End-to-End metric/
    );
});

test('E2R-006: rejects invalid test count types', () => {

    assert.throws(

        () => createEndToEndMetrics(

            createCounts({
                passed: '20'
            })
        ),

        /Invalid End-to-End metric/
    );
});

test('E2R-007: rejects zero executed tests', () => {

    assert.throws(

        () => createEndToEndMetrics({

            passed: 0,

            failed: 0,

            flaky: 0,

            skipped: 10
        }),

        /No valid executed/
    );
});

// ---------- Execution Timing ----------

test('E2R-008: preserves execution timing', () => {

    const timing =
        resolveExecutionTiming(createSuite());

    assert.equal(timing.available, true);

    assert.equal(

        timing.startedAt,

        '2026-12-15T09:55:00.000Z'
    );

    assert.equal(

        timing.completedAt,

        '2026-12-15T09:56:00.000Z'
    );

    assert.equal(timing.durationMs, 60000);
});

test('E2R-009: rejects invalid timestamp order', () => {

    const timing = resolveExecutionTiming(

        createSuite({

            completedAt:
                '2026-12-15T09:00:00.000Z'
        })
    );

    assert.equal(timing.available, false);

    assert.equal(timing.completedAt, null);
});

test('E2R-010: invalid duration remains unavailable', () => {

    const timing = resolveExecutionTiming(

        createSuite({

            durationMs: -100
        })
    );

    assert.equal(timing.available, false);

    assert.equal(timing.durationMs, null);
});

// ---------- Identity Validation ----------

test('E2R-011: accepts matching publication identity', () => {

    assert.equal(

        validateEndToEndIdentity(

            createSuite(),

            IDENTITY
        ),

        true
    );
});

test('E2R-012: rejects different publication identity', () => {

    assert.throws(

        () => validateEndToEndIdentity(

            createSuite({

                publicationId:
                    'different-publication'
            }),

            IDENTITY
        ),

        /identity mismatch/
    );
});

test('E2R-013: rejects different source commits', () => {

    assert.throws(

        () => validateEndToEndIdentity(

            createSuite({

                commitSha:
                    'b'.repeat(40)
            }),

            IDENTITY
        ),

        /identity mismatch/
    );
});

test('E2R-014: rejects incorrect suite identity', () => {

    assert.throws(

        () => validateEndToEndIdentity(

            createSuite({

                suiteId:
                    'reporting-portal'
            }),

            IDENTITY
        ),

        /Invalid End-to-End suite identity/
    );
});

test('E2R-015: rejects inconsistent result metrics', () => {

    assert.throws(

        () => validateMetricConsistency(

            createMetrics(),

            {

                ...createMetrics(),

                passed: 999
            }
        ),

        /metric mismatch/
    );
});

// ---------- HTML Report Availability ----------

test('E2R-016: missing report is unavailable', t => {

    const workspace = createWorkspace(t);

    const report =
        resolveReportReference({

            suiteDirectory: workspace,

            relativePath:
                'playwright-report/index.html'
        });

    assert.equal(report.available, false);

    assert.equal(report.relativePath, null);

    assert.equal(report.url, null);
});

test('E2R-017: existing HTML report is available', t => {

    const workspace = createWorkspace(t);

    const directory = path.join(

        workspace,

        'playwright-report'
    );

    fs.mkdirSync(directory);

    fs.writeFileSync(

        path.join(directory, 'index.html'),

        '<html>Playwright report</html>'
    );

    const report =
        resolveReportReference({

            suiteDirectory: workspace,

            relativePath:
                'playwright-report/index.html'
        });

    assert.equal(report.available, true);

    assert.equal(

        report.relativePath,

        'playwright-report/index.html'
    );

    assert.equal(report.url, null);
});

// ---------- Analytics Availability ----------

test('E2R-018: missing analytics remain unavailable', t => {

    const workspace = createWorkspace(t);

    const result =
        readEndToEndAnalytics(

            path.join(workspace, 'missing.json'),

            IDENTITY,

            createMetrics()
        );

    assert.equal(result.available, false);

    assert.equal(result.applications, null);

    assert.equal(result.modules, null);

    assert.equal(result.tags, null);
});

test('E2R-019: malformed analytics remain unavailable', t => {

    const workspace = createWorkspace(t);

    const file = path.join(

        workspace,

        'analytics.json'
    );

    fs.writeFileSync(
        file,
        '{"invalid":}'
    );

    const result =
        readEndToEndAnalytics(

            file,

            IDENTITY,

            createMetrics()
        );

    assert.equal(result.available, false);
});

test('E2R-020: rejects analytics from another execution', t => {

    const workspace = createWorkspace(t);

    const file = path.join(

        workspace,

        'analytics.json'
    );

    fs.writeFileSync(

        file,

        JSON.stringify(

            createAnalytics({

                execution: {

                    ...IDENTITY,

                    runId: '999999'
                }
            })
        )
    );

    const result =
        readEndToEndAnalytics(

            file,

            IDENTITY,

            createMetrics()
        );

    assert.equal(result.available, false);

    assert.match(result.reason, /identity mismatch/);
});

test('E2R-021: preserves application, module and tag analytics', t => {

    const workspace = createWorkspace(t);

    const file = path.join(

        workspace,

        'analytics.json'
    );

    const analytics = createAnalytics();

    fs.writeFileSync(

        file,

        JSON.stringify(analytics)
    );

    const result =
        readEndToEndAnalytics(

            file,

            IDENTITY,

            createMetrics()
        );

    assert.equal(result.available, true);

    assert.deepEqual(

        result.applications,

        analytics.applications
    );

    assert.deepEqual(

        result.modules,

        analytics.modules
    );

    assert.deepEqual(

        result.tags,

        analytics.tags
    );
});

test('E2R-022: permits overlapping tag counts', t => {

    const workspace = createWorkspace(t);

    const file = path.join(

        workspace,

        'analytics.json'
    );

    fs.writeFileSync(

        file,

        JSON.stringify(createAnalytics())
    );

    const result =
        readEndToEndAnalytics(

            file,

            IDENTITY,

            createMetrics()
        );

    const tagTotal = result.tags.reduce(

        (total, tag) => total + tag.total,

        0
    );

    assert.equal(tagTotal, 35);

    assert.equal(result.available, true);
});

test('E2R-023: rejects inconsistent application totals', t => {

    const workspace = createWorkspace(t);

    const file = path.join(

        workspace,

        'analytics.json'
    );

    fs.writeFileSync(

        file,

        JSON.stringify(

            createAnalytics({

                applications: [

                    {
                        application: 'SauceDemo',
                        total: 999
                    }
                ]
            })
        )
    );

    const result =
        readEndToEndAnalytics(

            file,

            IDENTITY,

            createMetrics()
        );

    assert.equal(result.available, false);

    assert.match(result.reason, /total does not match/);
});