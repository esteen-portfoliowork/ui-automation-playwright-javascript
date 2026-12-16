// Standardized End-to-End Report Generator Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    generateEndToEndReport

} = require('../reporting/generate-end-to-end-report');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

// ---------- Fixture Helpers ----------

function writeJson(file, data) {

    fs.mkdirSync(

        path.dirname(file),

        {
            recursive: true
        }
    );

    fs.writeFileSync(

        file,

        JSON.stringify(data, null, 2)
    );
}

function createWorkspace(t, options = {}) {

    const rootDir = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'generate-e2e-report-'
        )
    );

    t.after(() => {

        fs.rmSync(rootDir, {

            recursive: true,

            force: true
        });
    });

    const resultsDirectory = path.join(

        rootDir,

        'official-reporting-results'
    );

    const suiteDirectory = path.join(

        resultsDirectory,

        'suites/end-to-end'
    );

    const context = {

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

        ref:
            'refs/heads/main',

        releaseTag:
            null,

        officialReportingEligible:
            true,

        publicationEligible:
            true,

        historicalRetentionEligible:
            true,

        publicationPolicy: {

            status: 'ELIGIBLE'
        },

        executionSettings: {

            browser: 'chromium',

            environment: 'qa',

            mode: 'headless',

            workers: 2,

            retries: 1
        }
    };

    const identity =
        createPublicationIdentity(context);

    const counts = {

        passed: options.failed ? 8 : 9,

        failed: options.failed ? 1 : 0,

        flaky: 1,

        skipped: 0
    };

    const suiteResult = {

        ...identity,

        suiteId: 'end-to-end',

        suiteName: 'End-to-End',

        status:
            options.failed ? 'FAILED' : 'PASSED',

        exitCode:
            options.failed ? 1 : 0,

        startedAt:
            '2026-12-15T09:55:00.000Z',

        completedAt:
            '2026-12-15T09:56:00.000Z',

        durationMs: 60000,

        metrics: {

            total: 10,

            executed: 10,

            ...counts
        },

        report: {

            available: true,

            format: 'playwright-json',

            file: 'results.json'
        }
    };

    writeJson(

        path.join(

            resultsDirectory,

            'execution-context.json'
        ),

        context
    );

    writeJson(

        path.join(

            suiteDirectory,

            'suite-result.json'
        ),

        suiteResult
    );

    writeJson(

        path.join(

            suiteDirectory,

            'results.json'
        ),

        {

            suites: [{}],

            stats: {

                expected: counts.passed,

                unexpected: counts.failed,

                flaky: counts.flaky,

                skipped: counts.skipped
            }
        }
    );

    writeJson(

        path.join(

            suiteDirectory,

            'analytics.json'
        ),

        {

            execution: identity,

            applications: [

                {
                    application: 'SauceDemo',
                    total: 10
                }
            ],

            modules: [

                {
                    module: 'Authentication',
                    total: 10
                }
            ],

            tags: [

                {
                    tag: '@e2e',
                    total: 10
                }
            ]
        }
    );

    for (const directory of [

        'playwright-report',

        'allure-report'

    ]) {

        const reportDirectory = path.join(

            suiteDirectory,

            directory
        );

        fs.mkdirSync(

            reportDirectory,

            {
                recursive: true
            }
        );

        fs.writeFileSync(

            path.join(

                reportDirectory,

                'index.html'
            ),

            '<html>Test report fixture</html>'
        );
    }

    return {

        rootDir,

        resultsDirectory,

        suiteDirectory,

        context,

        suiteResult
    };
}

// ---------- Complete Reporting ----------

test('ERG-001: generates a complete End-to-End report', t => {

    const workspace = createWorkspace(t);

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.status, 'PASSED');

    assert.equal(report.metrics.total, 10);

    assert.equal(report.metrics.passed, 9);

    assert.equal(report.metrics.flaky, 1);

    assert.equal(report.metrics.passRate, 100);

    assert.equal(

        report.readyForReportingValidation,

        true
    );

    assert.equal(

        fs.existsSync(

            path.join(

                workspace.suiteDirectory,

                'end-to-end-report.json'
            )
        ),

        true
    );
});

// ---------- Failed Application Tests ----------

test('ERG-002: failed tests preserve valid reporting data', t => {

    const workspace = createWorkspace(t, {

        failed: true
    });

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.status, 'FAILED');

    assert.equal(report.metrics.failed, 1);

    assert.equal(report.metrics.passRate, 90);

    assert.equal(

        report.readyForReportingValidation,

        true
    );
});

// ---------- Missing Playwright Results ----------

test('ERG-003: missing results remain unavailable', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'results.json'
        )
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.status, 'ERROR');

    assert.equal(report.availability.results, false);

    assert.equal(report.metrics.total, null);

    assert.equal(report.metrics.failed, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Malformed Results ----------

test('ERG-004: malformed results remain unavailable', t => {

    const workspace = createWorkspace(t);

    fs.writeFileSync(

        path.join(

            workspace.suiteDirectory,

            'results.json'
        ),

        '{"stats":}'
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.availability.metrics, false);

    assert.equal(report.metrics.passRate, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Missing Analytics ----------

test('ERG-005: missing analytics do not invalidate raw test counts', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'analytics.json'
        )
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.metrics.total, 10);

    assert.equal(report.availability.analytics, false);

    assert.equal(report.analytics.applications, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Missing Allure Report ----------

test('ERG-006: missing Allure HTML is explicitly unavailable', t => {

    const workspace = createWorkspace(t);

    fs.rmSync(

        path.join(

            workspace.suiteDirectory,

            'allure-report'
        ),

        {
            recursive: true
        }
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.reports.allureHtml.available, false);

    assert.equal(report.reports.allureHtml.url, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Execution Metadata ----------

test('ERG-007: preserves execution identity and settings', t => {

    const workspace = createWorkspace(t);

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(

        report.execution.executionType,

        'SCHEDULED'
    );

    assert.equal(report.execution.browser, 'chromium');

    assert.equal(report.execution.environment, 'qa');

    assert.equal(

        report.execution.commitSha,

        'a'.repeat(40)
    );

    assert.equal(report.execution.durationMs, 60000);

    assert.equal(

        report.publicationId,

        'qa-framework-123456-1'
    );
});

// ---------- Cross-Execution Protection ----------

test('ERG-008: rejects inconsistent suite publication identity', t => {

    const workspace = createWorkspace(t);

    writeJson(

        path.join(

            workspace.suiteDirectory,

            'suite-result.json'
        ),

        {

            ...workspace.suiteResult,

            publicationId:
                'different-publication'
        }
    );

    assert.throws(

        () => generateEndToEndReport({

            rootDir: workspace.rootDir
        }),

        /identity mismatch/
    );
});

// ---------- Missing Execution Context ----------

test('ERG-009: rejects missing official execution context', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.resultsDirectory,

            'execution-context.json'
        )
    );

    assert.throws(

        () => generateEndToEndReport({

            rootDir: workspace.rootDir
        }),

        /Official execution context file is missing/
    );
});

// ---------- Results Consistency ----------

test('ERG-010: rejects mismatched raw and suite metrics', t => {

    const workspace = createWorkspace(t);

    writeJson(

        path.join(

            workspace.suiteDirectory,

            'results.json'
        ),

        {

            suites: [{}],

            stats: {

                expected: 999,

                unexpected: 0,

                flaky: 0,

                skipped: 0
            }
        }
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(report.availability.results, false);

    assert.equal(report.metrics.total, null);

    assert.equal(report.status, 'ERROR');
});

// ---------- Missing Playwright HTML ----------

test('ERG-011: missing Playwright HTML is explicitly unavailable', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'playwright-report/index.html'
        )
    );

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(

        report.reports.playwrightHtml.available,

        false
    );

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Report Reference ----------

test('ERG-012: report references do not fabricate publication URLs', t => {

    const workspace = createWorkspace(t);

    const report = generateEndToEndReport({

        rootDir: workspace.rootDir
    });

    assert.equal(

        report.reports.playwrightHtml.relativePath,

        'playwright-report/index.html'
    );

    assert.equal(

        report.reports.allureHtml.relativePath,

        'allure-report/index.html'
    );

    assert.equal(

        report.reports.playwrightHtml.url,

        null
    );

    assert.equal(

        report.reports.allureHtml.url,

        null
    );
});
// Ticket 08: Validate the actual generated contract at the aggregation boundary.
test('ERG-013: E2E common summary survives artifact validation', t => {
    const workspace = createWorkspace(t);
    const report = generateEndToEndReport({rootDir: workspace.rootDir});
    const {readStandardizedEndToEndReport} = require('../reporting/generate-multi-suite-manifest');
    const args = {artifactDirectory: workspace.suiteDirectory, context: workspace.context, suiteResult: workspace.suiteResult};
    const valid = readStandardizedEndToEndReport(args);
    assert.equal(valid.ready, true, valid.reason);
    assert.deepEqual(valid.commonSummary, report.commonSummary);
    report.commonSummary.execution.runAttempt = '2';
    writeJson(path.join(workspace.suiteDirectory, 'end-to-end-report.json'), report);
    assert.equal(readStandardizedEndToEndReport(args).available, false);
});