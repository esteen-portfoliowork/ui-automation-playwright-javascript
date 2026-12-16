// Standardized Reporting Portal Generator Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    buildReportingPortalReport

} = require(
    '../reporting/generate-reporting-portal-report'
);

// ---------- Fixture ----------

function createWorkspace(t, options = {}) {

    const root = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'portal-report-'
        )
    );

    t.after(() => {

        fs.rmSync(root, {

            recursive: true,

            force: true
        });
    });

    const suiteDirectory = path.join(

        root,

        'reporting-portal'
    );

    fs.mkdirSync(

        suiteDirectory,

        {
            recursive: true
        }
    );

    const context = {

        repository: 'example/qa-framework',

        runId: '123456',

        runAttempt: '1',

        executionType: 'SCHEDULED',

        commitSha: 'a'.repeat(40),

        releaseTag: null,

        officialReportingEligible: true,

        publicationEligible: true,

        historicalRetentionEligible: true,

        publicationPolicy: {

            status: 'ELIGIBLE'
        },

        executionSettings: {

            // Deliberately different from
            // the dashboard Chromium browser.

            browser: 'firefox',

            environment: 'qa'
        }
    };

    const failed =
        options.failed === true;

    const suiteResult = {

        ...createPublicationIdentity(context),

        suiteId: 'reporting-portal',

        status:

            failed

                ? 'FAILED'

                : 'PASSED',

        exitCode:
            failed ? 1 : 0,

        startedAt:
            '2026-12-16T09:00:00.000Z',

        completedAt:
            '2026-12-16T09:00:01.000Z',

        durationMs: 1000,

        metrics: {

            total: 1,

            executed: 1,

            passed: failed ? 0 : 1,

            failed: failed ? 1 : 0,

            flaky: 0,

            skipped: 0
        },

        report: {

            available: true,

            format: 'playwright-json',

            file: 'results.json'
        }
    };

    const suiteConfig = {

        id: 'reporting-portal',

        project: 'dashboard-chromium',

        browser: 'chromium',

        requireDataSourceAnnotation: true
    };

    const rawReport = {

        suites: [

            {

                title: 'Dashboard',

                specs: [

                    {

                        id: 'portal-spec',

                        title: 'Dashboard renders correctly',

                        file: 'dashboard.spec.js',

                        tests: [

                            {

                                projectName:

                                    'dashboard-chromium',

                                status:

                                    failed

                                        ? 'unexpected'

                                        : 'expected',

                                annotations:

                                    options.unknownSource

                                        ? []

                                        : [

                                            {

                                                type:

                                                    'data-source',

                                                description:

                                                    'FIXTURE'
                                            }
                                        ],

                                results: [

                                    {

                                        retry: 0,

                                        status:

                                            failed

                                                ? 'failed'

                                                : 'passed',

                                        duration: 100
                                    }
                                ]
                            }
                        ]
                    }
                ]
            }
        ],

        stats: {

            expected: failed ? 0 : 1,

            unexpected: failed ? 1 : 0,

            flaky: 0,

            skipped: 0
        },

        errors: []
    };

    fs.writeFileSync(

        path.join(

            suiteDirectory,

            'results.json'
        ),

        JSON.stringify(rawReport)
    );

    const htmlDirectory = path.join(

        suiteDirectory,

        'playwright-report'
    );

    fs.mkdirSync(htmlDirectory);

    fs.writeFileSync(

        path.join(htmlDirectory, 'index.html'),

        '<html>Portal report fixture</html>'
    );

    return {

        context,

        suiteResult,

        suiteConfig,

        suiteDirectory,

        repositoryRoot: root
    };
}

// ---------- Complete Report ----------

test('RPG-001: creates a complete portal report', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t)
    );

    assert.equal(

        report.suiteId,

        'reporting-portal'
    );

    assert.equal(report.status, 'PASSED');

    assert.equal(report.metrics.total, 1);

    assert.equal(

        report.readyForReportingValidation,

        true
    );
});

// ---------- Failed Dashboard Tests ----------

test('RPG-002: valid failed tests remain reporting-ready', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t, {

            failed: true
        })
    );

    assert.equal(report.status, 'FAILED');

    assert.equal(report.metrics.failed, 1);

    assert.equal(report.failedTests.length, 1);

    assert.equal(

        report.readyForReportingValidation,

        true
    );
});

// ---------- Fixture Identification ----------

test('RPG-003: identifies fixture-based execution', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t)
    );

    assert.equal(

        report.execution.dataSource,

        'FIXTURE'
    );

    assert.equal(

        report.execution.fixtureBased,

        true
    );
});

test('RPG-004: missing fixture classification blocks readiness', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t, {

            unknownSource: true
        })
    );

    assert.equal(

        report.execution.dataSource,

        'UNKNOWN'
    );

    assert.equal(

        report.execution.fixtureBased,

        null
    );

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Browser Isolation ----------

test('RPG-005: portal browser is independent of application browser', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t)
    );

    assert.equal(

        report.execution.browser,

        'chromium'
    );

    assert.equal(

        report.execution.project,

        'dashboard-chromium'
    );
});

// ---------- Missing Results ----------

test('RPG-006: missing JSON produces unavailable metrics', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'results.json'
        )
    );

    const report =
        buildReportingPortalReport(workspace);

    assert.equal(report.status, 'ERROR');

    assert.equal(report.metrics.total, null);

    assert.equal(report.tests, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Missing HTML ----------

test('RPG-007: missing HTML report blocks reporting readiness', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'playwright-report/index.html'
        )
    );

    const report =
        buildReportingPortalReport(workspace);

    assert.equal(report.metrics.total, 1);

    assert.equal(

        report.reports.html.available,

        false
    );

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Identity Protection ----------

test('RPG-008: rejects mismatched publication identity', t => {

    const workspace = createWorkspace(t);

    workspace.suiteResult.publicationId =

        'different-publication';

    assert.throws(

        () => buildReportingPortalReport(workspace),

        /identity mismatch/
    );
});

test('RPG-009: rejects mismatched test counts', t => {

    const workspace = createWorkspace(t);

    workspace.suiteResult.metrics.total = 999;

    const report =
        buildReportingPortalReport(workspace);

    assert.equal(

        report.availability.metrics,

        false
    );

    assert.equal(report.status, 'ERROR');
});

// ---------- Report References ----------

test('RPG-010: does not fabricate published report URLs', t => {

    const report = buildReportingPortalReport(

        createWorkspace(t)
    );

    assert.equal(

        report.reports.html.relativePath,

        'playwright-report/index.html'
    );

    assert.equal(

        report.reports.html.url,

        null
    );

    assert.equal(

        report.reports.json.url,

        null
    );
});
test('RPG-011: Portal common summary survives artifact validation', t => {
    const workspace = createWorkspace(t);
    const report = buildReportingPortalReport(workspace);
    const {readStandardizedPortalReport} = require('../reporting/generate-multi-suite-manifest');
    const args = {artifactDirectory: workspace.suiteDirectory, context: workspace.context, suiteResult: workspace.suiteResult};
    const file = path.join(workspace.suiteDirectory, 'reporting-portal-report.json');
    fs.writeFileSync(file, JSON.stringify(report));
    const valid = readStandardizedPortalReport(args);
    assert.equal(valid.ready, true, valid.reason);
    assert.deepEqual(valid.commonSummary, report.commonSummary);
    report.commonSummary.schemaVersion = '2.0.0';
    fs.writeFileSync(file, JSON.stringify(report));
    assert.equal(readStandardizedPortalReport(args).available, false);
});