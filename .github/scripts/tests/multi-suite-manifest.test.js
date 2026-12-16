// Unified Multi-Suite Manifest Regression Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const {

    createSuiteResult

} = require('../core/suite-execution');

const {

    buildMultiSuiteManifest

} = require('../reporting/generate-multi-suite-manifest');

const CONFIG = require(
    '../../config/reporting-suites.json'
);

// ---------- Fixtures ----------

function createContext(overrides = {}) {

    return {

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
            null,

        officialReportingEligible:
            true,

        publicationEligible:
            true,

        historicalRetentionEligible:
            true,

        publicationPolicy: {

            status: 'ELIGIBLE',

            policyVersion: '1.0.0'
        },

        ...overrides
    };
}

function createResult(
    suiteId,
    status = 'PASSED',
    overrides = {}
) {

    const suite = CONFIG.suites.find(
        item => item.id === suiteId
    );

    const failed =
        status === 'FAILED'
            ? 2
            : 0;

    return {

        ...createSuiteResult({

            context:
                createContext(),

            suite,

            status,

            exitCode:
                status === 'PASSED'
                    ? 0
                    : 1,

            reportAvailable:
                true,

            metrics: {

                total: 10,

                executed: 10,

                passed: 10 - failed,

                failed,

                flaky:
                    suite.runner === 'node'
                        ? null
                        : 0,

                skipped: 0
            }
        }),

        ...(suiteId === 'end-to-end'

            ? {

                standardizedReport: {

                    available: true,

                    ready: true,

                    artifactName:
                        'official-suite-end-to-end-attempt-1',

                    relativePath:
                        'end-to-end-report.json',

                    reason: null
                }
            }

            : {}
        ),

        ...(suiteId === 'reporting-integration'

            ? {

                standardizedReport: {

                    available: true,

                    ready: true,

                    artifactName:

                        'official-suite-reporting-integration-attempt-1',

                    relativePath:

                        'reporting-integration-report.json',

                    reason: null
                }
            }

            : {}
        ),

        ...(suiteId === 'reporting-portal'

            ? {

                standardizedReport: {

                    available: true,

                    ready: true,

                    artifactName:

                        'official-suite-reporting-portal-attempt-1',

                    relativePath:

                        'reporting-portal-report.json',

                    reason: null
                }
            }

            : {}
        ),

        ...overrides
    };
}

function createResults() {

    return CONFIG.suites.map(

        suite => createResult(
            suite.id
        )
    );
}

function build(
    suiteResults,
    jobStatuses = {}
) {

    return buildMultiSuiteManifest({

        context:
            createContext(),

        config:
            CONFIG,

        suiteResults,

        jobStatuses
    });
}

// ---------- Complete Execution ----------

test('MSM-001: all suites pass under one publication identity', () => {

    const manifest = build(
        createResults()
    );

    assert.equal(
        manifest.status,
        'PASSED'
    );

    assert.equal(
        manifest.complete,
        true
    );

    assert.equal(
        manifest.summary.totalSuites,
        3
    );

    assert.equal(
        manifest.summary.passedSuites,
        3
    );
});

test('MSM-002: failed E2E suite preserves complete reporting data', () => {

    const results = createResults();

    results[0] = createResult(

        'end-to-end',

        'FAILED'
    );

    const manifest =
        build(results);

    assert.equal(
        manifest.status,
        'FAILED'
    );

    assert.equal(
        manifest.complete,
        true
    );

    assert.equal(
        manifest.reportingDataAvailable,
        true
    );

    assert.equal(
        manifest.publicationEligible,
        true
    );
});

test('MSM-003: failed integration suite is represented explicitly', () => {

    const results = createResults();

    results[1] = createResult(

        'reporting-integration',

        'FAILED'
    );

    const manifest =
        build(results);

    assert.equal(
        manifest.status,
        'FAILED'
    );

    assert.equal(
        manifest.summary.failedSuites,
        1
    );
});

test('MSM-004: failed portal suite is represented explicitly', () => {

    const results = createResults();

    results[2] = createResult(

        'reporting-portal',

        'FAILED'
    );

    const manifest =
        build(results);

    assert.equal(
        manifest.status,
        'FAILED'
    );

    assert.equal(
        manifest.complete,
        true
    );
});

// ---------- Missing Suite Handling ----------

test('MSM-005: missing suite result is marked as ERROR', () => {

    const results =
        createResults().slice(0, 2);

    const manifest =
        build(results);

    assert.equal(
        manifest.status,
        'ERROR'
    );

    assert.equal(
        manifest.complete,
        false
    );

    assert.equal(
        manifest.suites.length,
        3
    );

    assert.equal(
        manifest.summary.errorSuites,
        1
    );
});

test('MSM-006: skipped suite is represented explicitly', () => {

    const manifest = build(

        createResults().slice(0, 2),

        {
            'reporting-portal': 'skipped'
        }
    );

    assert.equal(
        manifest.status,
        'INCOMPLETE'
    );

    assert.equal(
        manifest.summary.skippedSuites,
        1
    );
});

test('MSM-007: cancelled suite is represented explicitly', () => {

    const manifest = build(

        createResults().slice(0, 2),

        {
            'reporting-portal': 'cancelled'
        }
    );

    assert.equal(
        manifest.status,
        'CANCELLED'
    );

    assert.equal(
        manifest.summary.cancelledSuites,
        1
    );
});

// ---------- Duplicate and Identity Protection ----------

test('MSM-008: rejects duplicate suite results', () => {

    const results =
        createResults();

    results.push(
        results[0]
    );

    assert.throws(

        () => build(results),

        /Duplicate suite result/
    );
});

test('MSM-009: rejects different publication IDs', () => {

    const results =
        createResults();

    results[0].publicationId =
        'different-publication';

    assert.throws(

        () => build(results),

        /identity mismatch/
    );
});

test('MSM-010: rejects different workflow run IDs', () => {

    const results =
        createResults();

    results[0].runId =
        '999999';

    assert.throws(

        () => build(results),

        /identity mismatch/
    );
});

test('MSM-011: rejects different run attempts', () => {

    const results =
        createResults();

    results[1].runAttempt =
        '2';

    assert.throws(

        () => build(results),

        /identity mismatch/
    );
});

test('MSM-012: rejects different source commits', () => {

    const results =
        createResults();

    results[2].commitSha =
        'b'.repeat(40);

    assert.throws(

        () => build(results),

        /identity mismatch/
    );
});

// ---------- Reporting Data Availability ----------

test('MSM-013: completed suite requires valid report data', () => {

    const results =
        createResults();

    results[0].report.available =
        false;

    assert.throws(

        () => build(results),

        /invalid reporting data/
    );
});

test('MSM-014: unavailable reporting data blocks readiness', () => {

    const manifest = build(

        createResults().slice(0, 2)
    );

    assert.equal(
        manifest.publicationEligible,
        true
    );

    assert.equal(
        manifest.reportingDataAvailable,
        false
    );

    assert.equal(
        manifest.readyForReportingValidation,
        false
    );
});

test('MSM-015: failed job cannot be represented as a passed suite', () => {

    const manifest = build(

        createResults(),

        {
            'end-to-end': 'failure'
        }
    );

    assert.equal(
        manifest.status,
        'ERROR'
    );

    assert.equal(
        manifest.complete,
        false
    );
});

test('MSM-016: ineligible execution cannot generate official manifest', () => {

    assert.throws(

        () => buildMultiSuiteManifest({

            context:

                createContext({

                    publicationEligible: false
                }),

            config:
                CONFIG,

            suiteResults:
                createResults()
        }),

        /not eligible/
    );
});


test('MSM-017: complete End-to-End report enables reporting readiness', () => {

    const manifest = build(

        createResults()
    );

    assert.equal(

        manifest.standardizedReporting.endToEndAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.endToEndReady,

        true
    );

    assert.equal(

        manifest.readyForReportingValidation,

        true
    );
});

test('MSM-018: missing standardized report blocks reporting readiness', () => {

    const results = createResults();

    const endToEnd = results.find(

        result =>
            result.suiteId === 'end-to-end'
    );

    delete endToEnd.standardizedReport;

    const manifest = build(results);

    assert.equal(

        manifest.reportingDataAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.endToEndAvailable,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});

test('MSM-019: incomplete standardized report blocks reporting readiness', () => {

    const results = createResults();

    const endToEnd = results.find(

        result =>
            result.suiteId === 'end-to-end'
    );

    endToEnd.standardizedReport.ready = false;

    const manifest = build(results);

    assert.equal(

        manifest.standardizedReporting.endToEndAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.endToEndReady,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});

test('MSM-020: complete Integration reporting enables readiness', () => {

    const manifest = build(

        createResults()
    );

    assert.equal(

        manifest.standardizedReporting.integrationAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.integrationReady,

        true
    );

    assert.equal(

        manifest.readyForReportingValidation,

        true
    );
});

test('MSM-021: missing Integration report blocks readiness', () => {

    const results = createResults();

    const integration = results.find(

        item =>

            item.suiteId === 'reporting-integration'
    );

    delete integration.standardizedReport;

    const manifest = build(results);

    assert.equal(

        manifest.reportingDataAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.integrationAvailable,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});

test('MSM-022: incomplete Integration reporting blocks readiness', () => {

    const results = createResults();

    const integration = results.find(

        item =>

            item.suiteId === 'reporting-integration'
    );

    integration.standardizedReport.ready = false;

    const manifest = build(results);

    assert.equal(

        manifest.standardizedReporting.integrationAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.integrationReady,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});

test('MSM-023: all three standardized reports enable readiness', () => {

    const manifest = build(

        createResults()
    );

    assert.equal(

        manifest.standardizedReporting.portalAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.portalReady,

        true
    );

    assert.equal(

        manifest.readyForReportingValidation,

        true
    );
});

test('MSM-024: missing standardized portal report blocks readiness', () => {

    const results = createResults();

    const portal = results.find(

        item =>

            item.suiteId === 'reporting-portal'
    );

    delete portal.standardizedReport;

    const manifest = build(results);

    assert.equal(

        manifest.reportingDataAvailable,

        true
    );

    assert.equal(

        manifest.standardizedReporting.portalAvailable,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});

test('MSM-025: incomplete portal reporting blocks readiness', () => {

    const results = createResults();

    const portal = results.find(

        item =>

            item.suiteId === 'reporting-portal'
    );

    portal.standardizedReport.ready = false;

    const manifest = build(results);

    assert.equal(

        manifest.standardizedReporting.portalReady,

        false
    );

    assert.equal(

        manifest.readyForReportingValidation,

        false
    );
});