// Dedicated QA Test Suite Result Views

const { isDeepStrictEqual } = require('node:util');

const {
    extractTestCaseIds,
    validateIndividualTest
} = require('./individual-test-results');

// ---------- Supported Suites ----------

const SUITES = Object.freeze([

    {
        id: 'end-to-end',
        title: 'End-to-End',
        runner: 'playwright'
    },

    {
        id: 'reporting-integration',
        title: 'Reporting Integration',
        runner: 'node:test'
    },

    {
        id: 'reporting-portal',
        title: 'Reporting Portal',
        runner: 'playwright'
    }
]);

// ---------- Individual Result Runner Mapping ----------

const INDIVIDUAL_RESULT_RUNNERS = Object.freeze({
    'playwright': 'PLAYWRIGHT',
    'node:test': 'NODE_TEST'
});

const SUPPORTED_STATUSES = new Set([

    'PASSED',
    'FAILED',
    'FLAKY',
    'SKIPPED',
    'CANCELLED',
    'TODO'

]);

const IDENTITY_FIELDS = [

    'publicationId',
    'repository',
    'runId',
    'runAttempt',
    'commitSha',
    'executionType',
    'releaseTag'

];

// ---------- Identity Validation ----------

function validateIdentity(actual, expected) {

    if (!actual || !expected) {

        throw new Error(
            'Suite result identity is unavailable.'
        );
    }

    for (const field of IDENTITY_FIELDS) {

        if (
            actual[field] === undefined ||
            expected[field] === undefined ||
            actual[field] !== expected[field]
        ) {

            throw new Error(
                `Suite result identity mismatch: ${field}`
            );
        }
    }

    return true;
}

// ---------- Public Metadata ----------

function extractTestCaseId(value) {

    return extractTestCaseIds(value)[0] || null;
}

function getPublicMetadata({
    suiteId,
    testCaseId,
    testCaseIds = testCaseId ? [testCaseId] : [],
    catalog,
    index
}) {

    const entries =
        catalog?.suites?.[suiteId] || {};

    // ---------- Approved Public Test IDs ----------

    const approvedIds = testCaseIds.filter(id => {

        if (!Object.hasOwn(entries, id)) {

            return false;
        }

        const entry = entries[id];

        return Boolean(

            entry &&

            typeof entry.title === 'string' &&

            entry.title.trim() &&

            typeof entry.module === 'string' &&

            entry.module.trim()
        );
    });

    // ---------- Approved Public Metadata ----------

    const primaryId =
        approvedIds[0] || null;

    if (primaryId) {

        const entry = entries[primaryId];

        return {

            testCaseId: primaryId,

            testCaseIds: approvedIds,

            title: entry.title,

            module: entry.module
        };
    }

    // ---------- Unreviewed Test Metadata ----------

    return {

        testCaseId: null,

        testCaseIds: [],

        title: `Test case ${index + 1}`,

        module: 'Unclassified'
    };
}

// ---------- Test Result Normalization ----------

function normalizeStatus(status) {

    if (typeof status !== 'string') {

        throw new Error(
            'Invalid individual test status.'
        );
    }

    const normalized =
        status.toUpperCase();

    if (!SUPPORTED_STATUSES.has(normalized)) {

        throw new Error(
            'Unsupported individual test status.'
        );
    }

    return normalized;
}

function normalizeDuration(value) {

    if (value == null) {
        return null;
    }

    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value < 0
    ) {

        throw new Error(
            'Invalid individual test duration.'
        );
    }

    return Math.round(value);
}

// ---------- Public Test Projection ----------

function projectTestResult({
    suite,
    record,
    catalog,
    index
}) {

    // ---------- Resolve Artifact Runner ----------

    const artifactRunner =
        INDIVIDUAL_RESULT_RUNNERS[suite.runner];

    if (!artifactRunner) {

        throw new Error(
            `Unsupported suite runner: ${suite.runner}`
        );
    }

    // ---------- Validate Normalized Result ----------

    const normalized = validateIndividualTest(
        record,
        artifactRunner
    );

    // ---------- Approved Public Metadata ----------

    const metadata = getPublicMetadata({

        suiteId: suite.id,

        testCaseId: normalized.testCaseId,

        testCaseIds: normalized.testCaseIds,

        catalog,

        index
    });

    // ---------- Public Result Projection ----------

    return {

        resultId:
            `${suite.id}-${index + 1}`,

        ...metadata,

        status:
            normalized.status,

        durationMs:
            normalized.durationMs,

        failureClassification:
            normalized.status === 'FAILED'
                ? 'TEST_FAILURE'
                : null
    };
}

// ---------- Individual Result Aggregation ----------

function summarizeTests(tests) {

    const counts = {

        total: tests.length,

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0
    };

    for (const test of tests) {

        const key =
            test.status.toLowerCase();

        if (!Object.hasOwn(counts, key)) {

            throw new Error(
                'Unsupported test aggregation status.'
            );
        }

        counts[key]++;
    }

    return counts;
}

// ---------- Suite Summary Reconciliation ----------

function validateSuiteCounts({
    counts,
    expected,
    runner
}) {

    const required = [

        'total',
        'passed',
        'failed',
        'skipped'
    ];

    if (runner === 'playwright') {

        required.push('flaky');

    } else {

        required.push(
            'cancelled',
            'todo'
        );
    }

    for (const key of required) {

        if (
            !Number.isSafeInteger(expected?.[key]) ||
            expected[key] < 0 ||
            counts[key] !== expected[key]
        ) {

            throw new Error(
                `Suite test count mismatch: ${key}`
            );
        }
    }

    return true;
}

// ---------- Detailed Report Links ----------

function resolveReportLink({

    suiteId,

    catalog

}) {

    const expectedUrl =
        `reports/${suiteId}/index.html`;

    if (

        catalog?.available !== true ||

        !Array.isArray(catalog.reports)

    ) {

        return null;
    }

    const matches = catalog.reports.filter(

        item => item?.suiteId === suiteId

    );

    if (matches.length !== 1) {

        return null;
    }

    const report = matches[0];

    const expectedFormat =

        suiteId === 'reporting-integration'

            ? 'NODE_HTML'

            : 'ALLURE';

    if (

        report.url !== expectedUrl ||

        report.format !== expectedFormat

    ) {

        return null;
    }

    return expectedUrl;
}

// ---------- Build Dedicated Result Views ----------

function buildSuiteResultViews({
    identity,
    suiteResults,
    dashboard,
    detailedReports,
    publicCatalog
}) {

    // ---------- Public Metadata Catalog Validation ----------

    if (

        publicCatalog?.schemaVersion !== '1.0.0' ||

        !publicCatalog.suites ||

        typeof publicCatalog.suites !== 'object' ||

        Array.isArray(publicCatalog.suites)
    ) {

        throw new Error(
            'Invalid public test metadata catalog.'
        );
    }

    for (const suite of SUITES) {

        const entries =
            publicCatalog.suites[suite.id];

        if (

            !Object.hasOwn(
                publicCatalog.suites,
                suite.id
            ) ||

            !entries ||

            typeof entries !== 'object' ||

            Array.isArray(entries)
        ) {

            throw new Error(
                `Invalid public metadata suite: ${suite.id}`
            );
        }
    }

    // ---------- Existing Identity Validation ----------

    validateIdentity(
        dashboard?.execution,
        identity
    );

    validateIdentity(
        detailedReports,
        identity
    );

    if (
        dashboard.available !== true ||
        detailedReports.available !== true ||
        !Array.isArray(dashboard.suites) ||
        dashboard.suites.length !== SUITES.length ||
        !Array.isArray(suiteResults) ||
        suiteResults.length !== SUITES.length
    ) {

        throw new Error(
            'Required official suite evidence is unavailable.'
        );
    }

    const views = SUITES.map(suite => {

        const matchingResults =
            suiteResults.filter(

                result => result.suiteId === suite.id

            );

        const matchingSummaries =
            dashboard.suites.filter(

                result => result?.suiteId === suite.id

            );

        if (
            matchingResults.length !== 1 ||
            matchingSummaries.length !== 1
        ) {

            throw new Error(
                `Missing or duplicate suite: ${suite.id}`
            );
        }

        const source =
            matchingResults[0];

        const summary =
            matchingSummaries[0];

        // ---------- Individual Artifact Identity ----------

        validateIdentity(
            source.identity,
            identity
        );

        // ---------- Official Suite Summary Identity ----------

        validateIdentity(
            summary.execution,
            identity
        );

        // ---------- Individual Suite Evidence Validation ----------

        if (

            source.schemaVersion !== '1.0.0' ||

            source.suiteId !== suite.id ||

            source.runner !==
                INDIVIDUAL_RESULT_RUNNERS[suite.runner] ||

            summary.suiteId !== suite.id ||

            summary.runner !== suite.runner ||

            summary.available !== true ||

            !Array.isArray(source.tests) ||

            source.tests.length === 0 ||

            !['PASSED', 'FAILED'].includes(summary.status)

        ) {

            throw new Error(
                `Invalid suite evidence: ${suite.id}`
            );
        }

        const tests = source.tests.map(

            (record, index) => projectTestResult({

                suite,

                record,

                catalog: publicCatalog,

                index

            })

        );

        const counts =
            summarizeTests(tests);

        validateSuiteCounts({

            counts,

            expected: summary.metrics,

            runner: suite.runner

        });

        // ---------- Execution Status Reconciliation ----------

        if (counts.cancelled > 0) {

            throw new Error(
                'Cancelled test execution cannot be published.'
            );
        }

        const expectedStatus =

            counts.failed > 0

                ? 'FAILED'

                : 'PASSED';

        if (summary.status !== expectedStatus) {

            throw new Error(
                `Suite execution status mismatch: ${suite.id}`
            );
        }

        // ---------- Pass Rate Reconciliation ----------

        const passRate = Number(

            (
                (
                    counts.passed +
                    counts.flaky
                ) /
                counts.total * 100
            ).toFixed(2)

        );

        if (summary.metrics.passRate !== passRate) {

            throw new Error(
                `Suite pass rate mismatch: ${suite.id}`
            );
        }

        const reportUrl = resolveReportLink({

            suiteId: suite.id,

            catalog: detailedReports

        });

        if (!reportUrl) {

            throw new Error(
                `Required detailed report unavailable: ${suite.id}`
            );
        }

        // ---------- Detailed Report Reconciliation ----------

        const report = detailedReports.reports.find(

            item => item.suiteId === suite.id

        );

        if (

            report.status !== summary.status ||

            report.total !== counts.total ||

            report.failed !== counts.failed ||

            report.completedAt !== summary.completedAt

        ) {

            throw new Error(
                `Detailed report evidence mismatch: ${suite.id}`
            );
        }

        return {

            suiteId: suite.id,

            title: suite.title,

            runner: suite.runner,

            available: true,

            status: summary.status,

            metrics: {

                ...counts,

                flaky:
                    suite.runner === 'playwright'
                        ? counts.flaky
                        : null,

                cancelled:
                    suite.runner === 'node:test'
                        ? counts.cancelled
                        : null,

                todo:
                    suite.runner === 'node:test'
                        ? counts.todo
                        : null,

                passRate:

                    counts.total > 0

                        ? Number((

                            (
                                counts.passed +
                                counts.flaky
                            ) /
                            counts.total * 100

                        ).toFixed(2))

                        : null
            },

            reportUrl,

            tests
        };
    });

    return {

        schemaVersion: '1.0.0',

        available: true,

        identity,

        suites: views
    };
}

// ---------- Staged Dataset Verification ----------

function verifySuiteResultViews({
    expected,
    actual
}) {

    if (!isDeepStrictEqual(expected, actual)) {

        throw new Error(
            'Staged suite result views do not match official evidence.'
        );
    }

    return true;
}

// ---------- Exports ----------

module.exports = {

    SUITES,

    INDIVIDUAL_RESULT_RUNNERS,

    validateIdentity,

    extractTestCaseId,

    getPublicMetadata,

    normalizeStatus,

    normalizeDuration,

    projectTestResult,

    summarizeTests,

    validateSuiteCounts,

    resolveReportLink,

    buildSuiteResultViews,

    verifySuiteResultViews
};