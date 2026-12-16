// Standardized Reporting Integration Report Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    buildStructuredResults,

    createIntegrationMetrics

} = require(
    '../core/reporting-integration-results'
);

const {

    generateReportingIntegrationReport

} = require(
    '../reporting/generate-reporting-integration-report'
);

// ---------- Write Fixture JSON ----------

function writeJson(file, data) {

    fs.mkdirSync(

        path.dirname(file),

        {
            recursive: true
        }
    );

    fs.writeFileSync(

        file,

        JSON.stringify(data, null, 2),

        'utf8'
    );
}

// ---------- Workspace Fixture ----------

function createWorkspace(t) {

    const rootDir = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'integration-report-'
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

        'suites',

        'reporting-integration'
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
        }
    };

    const identity =
        createPublicationIdentity(context);

    const structured = buildStructuredResults([

        {

            type: 'test:pass',

            data: {

                name: 'Integration fixture',

                nesting: 0,

                details: {

                    type: 'test',

                    duration_ms: 10
                }
            }
        },

        {

            type: 'test:summary',

            data: {

                success: true,

                duration_ms: 20,

                counts: {

                    tests: 1,

                    passed: 1,

                    failed: 0,

                    skipped: 0,

                    cancelled: 0,

                    todo: 0,

                    suites: 0
                }
            }
        }
    ]);

    const suiteResult = {

        ...identity,

        suiteId: 'reporting-integration',

        status: 'PASSED',

        exitCode: 0,

        startedAt:
            '2026-12-16T00:00:00.000Z',

        completedAt:
            '2026-12-16T00:00:01.000Z',

        durationMs: 1000,

        metrics:
            createIntegrationMetrics(structured),

        report: {

            available: true,

            format: 'node-test-json',

            file: 'results.json',

            rawFile: 'results.tap'
        },

        error: null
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

        structured
    );

    fs.writeFileSync(

        path.join(

            suiteDirectory,

            'results.tap'
        ),

        'TAP version 13\nok 1 - Integration fixture\n'
    );

    fs.writeFileSync(

        path.join(

            suiteDirectory,

            'execution.log'
        ),

        'Integration execution completed.'
    );

    return {

        rootDir,

        suiteDirectory,

        suiteResult
    };
}

// ---------- Complete Report ----------

test('IRG-001: generates standardized Integration data', t => {

    const workspace = createWorkspace(t);

    const report =
        generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        });

    assert.equal(report.status, 'PASSED');

    assert.equal(report.metrics.total, 1);

    assert.equal(report.metrics.passed, 1);

    assert.equal(report.tests.length, 1);

    assert.equal(

        report.readyForReportingValidation,

        true
    );
});

// ---------- Missing Structured Results ----------

test('IRG-002: missing results remain unavailable', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'results.json'
        )
    );

    const report =
        generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        });

    assert.equal(report.availability.results, false);

    assert.equal(report.metrics.total, null);

    assert.equal(report.tests, null);

    assert.equal(report.status, 'ERROR');

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Missing Raw Evidence ----------

test('IRG-003: missing TAP evidence blocks reporting readiness', t => {

    const workspace = createWorkspace(t);

    fs.unlinkSync(

        path.join(

            workspace.suiteDirectory,

            'results.tap'
        )
    );

    const report =
        generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        });

    assert.equal(report.metrics.total, 1);

    assert.equal(report.availability.rawTap, false);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Identity Protection ----------

test('IRG-004: rejects a different publication identity', t => {

    const workspace = createWorkspace(t);

    writeJson(

        path.join(

            workspace.suiteDirectory,

            'suite-result.json'
        ),

        {

            ...workspace.suiteResult,

            publicationId: 'different-execution'
        }
    );

    assert.throws(

        () => generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        }),

        /identity mismatch/
    );
});

// ---------- Metric Consistency ----------

test('IRG-005: rejects mismatched suite and raw metrics', t => {

    const workspace = createWorkspace(t);

    writeJson(

        path.join(

            workspace.suiteDirectory,

            'suite-result.json'
        ),

        {

            ...workspace.suiteResult,

            metrics: {

                ...workspace.suiteResult.metrics,

                total: 999
            }
        }
    );

    const report =
        generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        });

    assert.equal(report.availability.metrics, false);

    assert.equal(report.metrics.total, null);

    assert.equal(

        report.readyForReportingValidation,

        false
    );
});

// ---------- Execution Metadata ----------

test('IRG-006: preserves execution identity and timing', t => {

    const workspace = createWorkspace(t);

    const report =
        generateReportingIntegrationReport({

            rootDir: workspace.rootDir
        });

    assert.equal(

        report.execution.executionType,

        'SCHEDULED'
    );

    assert.equal(

        report.execution.durationMs,

        1000
    );

    assert.equal(

        report.execution.commitSha,

        'a'.repeat(40)
    );

    assert.equal(

        report.publicationId,

        'qa-framework-123456-1'
    );
});
test('IRG-007: Integration common summary survives artifact validation', t => {
    const workspace = createWorkspace(t);
    const report = generateReportingIntegrationReport({rootDir: workspace.rootDir});
    const context = JSON.parse(fs.readFileSync(path.join(workspace.rootDir, 'official-reporting-results/execution-context.json'), 'utf8'));
    const {readStandardizedIntegrationReport} = require('../reporting/generate-multi-suite-manifest');
    const args = {artifactDirectory: workspace.suiteDirectory, context, suiteResult: workspace.suiteResult};
    const valid = readStandardizedIntegrationReport(args);
    assert.equal(valid.ready, true, valid.reason);
    assert.deepEqual(valid.commonSummary, report.commonSummary);
    delete report.commonSummary;
    writeJson(path.join(workspace.suiteDirectory, 'reporting-integration-report.json'), report);
    assert.equal(readStandardizedIntegrationReport(args).available, false);
});