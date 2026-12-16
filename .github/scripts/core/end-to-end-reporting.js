// Standardized End-to-End Reporting Utilities

const fs = require('node:fs');
const path = require('node:path');
const { attachCommonSummary } = require('./suite-reporting-contract');

const {

    createPublicationIdentity,

    readPlaywrightMetrics,

    SUITE_STATUS

} = require('./suite-execution');

// ---------- Object Validation ----------

function isObject(value) {

    return (

        value !== null &&

        typeof value === 'object' &&

        !Array.isArray(value)
    );
}

// ---------- Read JSON with Availability ----------

function readJsonSource(filePath, source) {

    try {

        const data = JSON.parse(

            fs.readFileSync(

                filePath,

                'utf8'
            )
        );

        if (!isObject(data)) {

            throw new Error(
                'Expected a JSON object.'
            );
        }

        return {

            available: true,

            data,

            reason: null
        };

    } catch (error) {

        return {

            available: false,

            data: null,

            reason:
                error.code === 'ENOENT'
                    ? `${source} file is missing.`
                    : `${source} is invalid: ${error.message}`
        };
    }
}

// ---------- Unavailable Metrics ----------

function createUnavailableMetrics() {

    return {

        total: null,

        executed: null,

        passed: null,

        failed: null,

        flaky: null,

        skipped: null,

        passRate: null,

        failureRate: null,

        flakyRate: null,

        skippedRate: null
    };
}

// ---------- Calculate Percentage ----------

function calculatePercentage(
    numerator,
    denominator
) {

    if (

        !Number.isFinite(numerator) ||

        !Number.isFinite(denominator) ||

        numerator < 0 ||

        denominator <= 0
    ) {

        return null;
    }

    return Number(

        (
            numerator /
            denominator *
            100
        ).toFixed(2)
    );
}

// ---------- Create Standardized Metrics ----------

function createEndToEndMetrics(counts) {

    if (!isObject(counts)) {

        return createUnavailableMetrics();
    }

    const countFields = [

        'passed',

        'failed',

        'flaky',

        'skipped'
    ];

    for (const field of countFields) {

        if (

            !Number.isSafeInteger(counts[field]) ||

            counts[field] < 0
        ) {

            throw new Error(
                `Invalid End-to-End metric: ${field}`
            );
        }
    }

    const {

        passed,

        failed,

        flaky,

        skipped

    } = counts;

    const executed =
        passed + failed + flaky;

    const total =
        executed + skipped;

    if (

        !Number.isSafeInteger(total) ||

        executed <= 0
    ) {

        throw new Error(
            'No valid executed End-to-End tests.'
        );
    }

    return {

        total,

        executed,

        passed,

        failed,

        flaky,

        skipped,

        passRate:
            calculatePercentage(

                passed + flaky,

                total
            ),

        failureRate:
            calculatePercentage(

                failed,

                total
            ),

        flakyRate:
            calculatePercentage(

                flaky,

                total
            ),

        skippedRate:
            calculatePercentage(

                skipped,

                total
            )
    };
}

// ---------- Validate Suite Identity ----------

function validateEndToEndIdentity(
    suiteResult,
    identity
) {

    if (

        !isObject(suiteResult) ||

        suiteResult.suiteId !== 'end-to-end'
    ) {

        throw new Error(
            'Invalid End-to-End suite identity.'
        );
    }

    for (const field of Object.keys(identity)) {

        if (

            suiteResult[field] !==
            identity[field]
        ) {

            throw new Error(
                `End-to-End execution identity mismatch: ${field}`
            );
        }
    }

    if (

        !Object.values(SUITE_STATUS)
            .includes(suiteResult.status)
    ) {

        throw new Error(
            'Invalid End-to-End suite status.'
        );
    }

    return true;
}

// ---------- Compare Suite Metrics ----------

function validateMetricConsistency(
    metrics,
    suiteMetrics
) {

    if (!isObject(suiteMetrics)) {

        throw new Error(
            'End-to-End suite metrics are unavailable.'
        );
    }

    const fields = [

        'total',

        'executed',

        'passed',

        'failed',

        'flaky',

        'skipped'
    ];

    for (const field of fields) {

        if (

            metrics[field] !==
            suiteMetrics[field]
        ) {

            throw new Error(
                `End-to-End metric mismatch: ${field}`
            );
        }
    }

    return true;
}

// ---------- Read End-to-End Results ----------

function readEndToEndResults(
    reportFile,
    suiteResult
) {

    try {

        if (

            ![
                SUITE_STATUS.PASSED,
                SUITE_STATUS.FAILED
            ].includes(suiteResult.status)
        ) {

            throw new Error(
                `Suite status ${suiteResult.status} does not provide a completed test outcome.`
            );
        }

        if (

            suiteResult.report?.available !== true
        ) {

            throw new Error(
                'Suite report is unavailable.'
            );
        }

        const counts =
            readPlaywrightMetrics(reportFile);

        const metrics =
            createEndToEndMetrics(counts);

        validateMetricConsistency(

            metrics,

            suiteResult.metrics
        );

        if (

            suiteResult.status === SUITE_STATUS.PASSED &&

            (
                suiteResult.exitCode !== 0 ||

                metrics.failed !== 0
            )
        ) {

            throw new Error(
                'Passed suite has inconsistent test results.'
            );
        }

        if (

            suiteResult.status === SUITE_STATUS.FAILED &&

            (
                !Number.isInteger(suiteResult.exitCode) ||

                suiteResult.exitCode === 0 ||

                metrics.failed === 0
            )
        ) {

            throw new Error(
                'Failed suite has inconsistent test results.'
            );
        }

        return {

            available: true,

            metrics,

            reason: null
        };

    } catch (error) {

        return {

            available: false,

            metrics:
                createUnavailableMetrics(),

            reason:
                error.code === 'ENOENT'
                    ? 'Playwright JSON results are missing.'
                    : error.message
        };
    }
}

// ---------- Validate Execution Timing ----------

function resolveExecutionTiming(suiteResult) {

    const {

        startedAt,

        completedAt,

        durationMs

    } = suiteResult;

    const validStart =

        typeof startedAt === 'string' &&

        Number.isFinite(
            Date.parse(startedAt)
        );

    const validEnd =

        typeof completedAt === 'string' &&

        Number.isFinite(
            Date.parse(completedAt)
        );

    const validDuration =

        Number.isFinite(durationMs) &&

        durationMs >= 0;

    const validOrder =

        validStart &&

        validEnd &&

        Date.parse(completedAt) >=
            Date.parse(startedAt);

    const available =

        validStart &&

        validEnd &&

        validDuration &&

        validOrder;

    return {

        available,

        startedAt:
            validStart ? startedAt : null,

        completedAt:
            validEnd && validOrder
                ? completedAt
                : null,

        durationMs:
            validDuration
                ? durationMs
                : null,

        reason:
            available
                ? null
                : 'Execution timing is missing or invalid.'
    };
}

// ---------- Unavailable Analytics ----------

function createUnavailableAnalytics(reason) {

    return {

        available: false,

        applications: null,

        modules: null,

        tags: null,

        sourceGeneratedAt: null,

        reason
    };
}

// ---------- Read Analytics ----------

function readEndToEndAnalytics(
    filePath,
    identity,
    metrics
) {

    const source = readJsonSource(

        filePath,

        'Analytics'
    );

    if (!source.available) {

        return createUnavailableAnalytics(
            source.reason
        );
    }

    const analytics =
        source.data;

    if (!isObject(analytics.execution)) {

        return createUnavailableAnalytics(
            'Analytics execution identity is missing.'
        );
    }

    // Reject analytics from another execution.

    for (const field of Object.keys(identity)) {

        if (

            analytics.execution[field] !==
            identity[field]
        ) {

            return createUnavailableAnalytics(

                `Analytics execution identity mismatch: ${field}`
            );
        }
    }

    const sections = [

        'applications',

        'modules',

        'tags'
    ];

    for (const section of sections) {

        if (!Array.isArray(analytics[section])) {

            return createUnavailableAnalytics(

                `Analytics ${section} must be an array.`
            );
        }
    }

    // Application and module groups must each
    // represent the full test inventory.

    for (const section of [

        'applications',

        'modules'

    ]) {

        const rows = analytics[section];

        if (

            rows.some(row =>

                !isObject(row) ||

                !Number.isSafeInteger(row.total) ||

                row.total < 0
            )
        ) {

            return createUnavailableAnalytics(

                `Invalid ${section} analytics counts.`
            );
        }

        const total = rows.reduce(

            (sum, row) => sum + row.total,

            0
        );

        if (total !== metrics.total) {

            return createUnavailableAnalytics(

                `${section} analytics total does not match Playwright results.`
            );
        }
    }

    // Do not compare the sum of tag totals against
    // the overall test count.
    //
    // One test may belong to multiple tags.

    return {

        available: true,

        applications:
            analytics.applications,

        modules:
            analytics.modules,

        tags:
            analytics.tags,

        sourceGeneratedAt:

            typeof analytics.generatedAt === 'string'

                ? analytics.generatedAt

                : null,

        reason: null
    };
}

// ---------- Resolve Report Reference ----------

function resolveReportReference({

    suiteDirectory,

    relativePath,

    url = null

}) {

    const fullPath = path.join(

        suiteDirectory,

        relativePath
    );

    let available = false;

    try {

        const stats = fs.statSync(fullPath);

        available =

            stats.isFile() &&

            stats.size > 0;

    } catch {

        available = false;
    }

    return {

        available,

        relativePath:
            available ? relativePath : null,

        url:

            available &&

            typeof url === 'string' &&

            /^https:\/\//i.test(url)

                ? url

                : null
    };
}

// ---------- Build End-to-End Report ----------

function buildEndToEndReport({

    context,

    suiteResult,

    suiteDirectory,

    reportUrls = {},

    generatedAt = new Date().toISOString()

}) {

    const identity =
        createPublicationIdentity(context);

    validateEndToEndIdentity(

        suiteResult,

        identity
    );

    const results =
        readEndToEndResults(

            path.join(
                suiteDirectory,
                'results.json'
            ),

            suiteResult
        );

    const timing =
        resolveExecutionTiming(
            suiteResult
        );

    const analytics = results.available

        ? readEndToEndAnalytics(

            path.join(

                suiteDirectory,

                'analytics.json'
            ),

            identity,

            results.metrics
        )

        : createUnavailableAnalytics(

            'Analytics unavailable because test results are unavailable.'
        );

    const playwrightHtml =
        resolveReportReference({

            suiteDirectory,

            relativePath:
                'playwright-report/index.html',

            url:
                reportUrls.playwrightHtml
        });

    const allureHtml =
        resolveReportReference({

            suiteDirectory,

            relativePath:
                'allure-report/index.html',

            url:
                reportUrls.allureHtml
        });

    const settings =
        context.executionSettings || {};

    const issues = [];

    function addIssue(
        source,
        reason
    ) {

        if (reason) {

            issues.push({

                source,

                reason
            });
        }
    }

    addIssue(
        'results',
        results.reason
    );

    addIssue(
        'executionTiming',
        timing.reason
    );

    addIssue(
        'analytics',
        analytics.reason
    );

    if (!playwrightHtml.available) {

        addIssue(

            'playwrightHtml',

            'Playwright HTML report is unavailable.'
        );
    }

    if (!allureHtml.available) {

        addIssue(

            'allureHtml',

            'Allure HTML report is unavailable.'
        );
    }

    const executionMetadataAvailable =

        typeof settings.browser === 'string' &&

        settings.browser.length > 0 &&

        typeof settings.environment === 'string' &&

        settings.environment.length > 0;

    if (!executionMetadataAvailable) {

        addIssue(

            'executionMetadata',

            'Browser or environment metadata is unavailable.'
        );
    }

    const status =

        !results.available &&

        [
            SUITE_STATUS.PASSED,
            SUITE_STATUS.FAILED
        ].includes(suiteResult.status)

            ? SUITE_STATUS.ERROR

            : suiteResult.status;

    return attachCommonSummary({

        schemaVersion: '1.0.0',

        suiteId: 'end-to-end',

        suiteName: 'End-to-End',

        publicationId:
            identity.publicationId,

        generatedAt,

        status,

        execution: {

            ...identity,

            browser:
                settings.browser ?? null,

            environment:
                settings.environment ?? null,

            executionMode:
                settings.mode ?? null,

            workers:
                settings.workers ?? null,

            retries:
                settings.retries ?? null,

            startedAt:
                timing.startedAt,

            completedAt:
                timing.completedAt,

            durationMs:
                timing.durationMs
        },

        metrics:
            results.metrics,

        analytics: {

            applications:
                analytics.applications,

            modules:
                analytics.modules,

            tags:
                analytics.tags,

            sourceGeneratedAt:
                analytics.sourceGeneratedAt
        },

        reports: {

            playwrightHtml,

            allureHtml
        },

        availability: {

            results:
                results.available,

            metrics:
                results.available,

            executionMetadata:
                executionMetadataAvailable,

            executionTiming:
                timing.available,

            analytics:
                analytics.available,

            applications:
                analytics.available,

            modules:
                analytics.available,

            tags:
                analytics.available,

            playwrightHtml:
                playwrightHtml.available,

            allureHtml:
                allureHtml.available
        },

        readyForReportingValidation:

            results.available &&

            executionMetadataAvailable &&

            timing.available &&

            analytics.available &&

            playwrightHtml.available &&

            allureHtml.available,

        issues
    }, context, suiteResult);
}

// ---------- Exports ----------

module.exports = {

    readJsonSource,

    createUnavailableMetrics,

    calculatePercentage,

    createEndToEndMetrics,

    validateEndToEndIdentity,

    validateMetricConsistency,

    readEndToEndResults,

    resolveExecutionTiming,

    createUnavailableAnalytics,

    readEndToEndAnalytics,

    resolveReportReference,

    buildEndToEndReport
};