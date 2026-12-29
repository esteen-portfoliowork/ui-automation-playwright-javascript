// Dedicated QA Test Suite Result Views

const { isDeepStrictEqual } = require('node:util');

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

    if (typeof value !== 'string') {
        return null;
    }

    const match = value.match(

        /^([A-Z][A-Z0-9]{1,11}-\d{3,6})(?=[:\s]|$)/

    );

    return match
        ? match[1]
        : null;
}

function getPublicMetadata({
    suiteId,
    testCaseId,
    catalog,
    index
}) {

    const entries =
        catalog?.suites?.[suiteId] || {};

    const entry = testCaseId &&
        Object.hasOwn(entries, testCaseId)

        ? entries[testCaseId]

        : null;

    if (
        entry &&
        typeof entry.title === 'string' &&
        entry.title.trim() &&
        typeof entry.module === 'string' &&
        entry.module.trim()
    ) {

        return {

            testCaseId,

            title: entry.title,

            module: entry.module
        };
    }

    return {

        testCaseId: null,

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

    if (
        !record ||
        typeof record !== 'object'
    ) {

        throw new Error(
            'Invalid individual test result.'
        );
    }

    const status =
        normalizeStatus(record.status);

    if (
        suite.runner === 'node:test' &&
        status === 'FLAKY'
    ) {

        throw new Error(
            'Unsupported Node.js flaky status.'
        );
    }

    if (
        suite.runner === 'playwright' &&
        ['CANCELLED', 'TODO'].includes(status)
    ) {

        throw new Error(
            'Unsupported Playwright test status.'
        );
    }

    const testCaseId = extractTestCaseId(

        record.testCaseId || record.title

    );

    const metadata = getPublicMetadata({

        suiteId: suite.id,

        testCaseId,

        catalog,

        index
    });

    return {

        resultId:
            `${suite.id}-${index + 1}`,

        ...metadata,

        status,

        durationMs:
            normalizeDuration(record.durationMs),

        failureClassification:
            status === 'FAILED'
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

    const report = catalog?.reports?.find(

        item => item.suiteId === suiteId

    );

    if (
        catalog?.available !== true ||
        report?.url !== expectedUrl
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

    validateIdentity(
        dashboard.identity,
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

                result => result.suiteId === suite.id ||
                    result.id === suite.id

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

        validateIdentity(
            source.identity,
            identity
        );

        if (
            source.runner !== suite.runner ||
            summary.available !== true ||
            !Array.isArray(source.tests) ||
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

        if (
            (
                counts.failed > 0 ||
                counts.cancelled > 0
            ) &&
            summary.status !== 'FAILED'
        ) {

            throw new Error(
                'Suite execution status mismatch.'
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