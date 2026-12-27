// Reporting Portal Regression Result Utilities

const fs = require('node:fs');
const path = require('node:path');

// ---------- Test Outcomes ----------

const OUTCOME_STATUS = Object.freeze({

    expected: 'PASSED',

    unexpected: 'FAILED',

    flaky: 'FLAKY',

    skipped: 'SKIPPED'
});

// ---------- Data Sources ----------

const DATA_SOURCE = Object.freeze({

    FIXTURE: 'FIXTURE',

    LIVE: 'LIVE',

    MIXED: 'MIXED',

    UNKNOWN: 'UNKNOWN'
});

// ---------- Object Validation ----------

function isObject(value) {

    return (

        value !== null &&

        typeof value === 'object' &&

        !Array.isArray(value)
    );
}

// ---------- Identify Test Data Source ----------

function resolveTestDataSource(
    annotations = []
) {

    if (!Array.isArray(annotations)) {

        return DATA_SOURCE.UNKNOWN;
    }

    const values = annotations

        .filter(annotation =>

            annotation?.type === 'data-source'
        )

        .map(annotation =>

            annotation.description
        );

    const sources = [...new Set(values)];

    if (

        sources.length === 1 &&

        [
            DATA_SOURCE.FIXTURE,

            DATA_SOURCE.LIVE

        ].includes(sources[0])
    ) {

        return sources[0];
    }

    return DATA_SOURCE.UNKNOWN;
}

// ---------- Identify Suite Data Source ----------

function resolveSuiteDataSource(tests) {

    // Skipped tests may not execute fixture setup.

    const executedTests = tests.filter(

        test => test.status !== 'SKIPPED'
    );

    if (executedTests.length === 0) {

        return DATA_SOURCE.UNKNOWN;
    }

    const sources = new Set(

        executedTests.map(

            test => test.dataSource
        )
    );

    if (sources.has(DATA_SOURCE.UNKNOWN)) {

        return DATA_SOURCE.UNKNOWN;
    }

    if (

        sources.has(DATA_SOURCE.FIXTURE) &&

        sources.has(DATA_SOURCE.LIVE)
    ) {

        return DATA_SOURCE.MIXED;
    }

    if (sources.has(DATA_SOURCE.FIXTURE)) {

        return DATA_SOURCE.FIXTURE;
    }

    if (sources.has(DATA_SOURCE.LIVE)) {

        return DATA_SOURCE.LIVE;
    }

    return DATA_SOURCE.UNKNOWN;
}

// ---------- Normalize Failure Details ----------

function normalizeErrors(result) {

    const errors =

        Array.isArray(result.errors) &&
        result.errors.length > 0

            ? result.errors

            : result.error

                ? [result.error]

                : [];

    return errors.map(error => ({

        message:

            typeof error?.message === 'string'

                ? error.message

                : typeof error?.value === 'string'

                    ? error.value

                    : 'Test execution error.',

        stack:

            typeof error?.stack === 'string'

                ? error.stack

                : null
    }));
}

// ---------- Safe Evidence Path ----------

function resolveEvidencePath({

    attachmentPath,

    suiteDirectory,

    repositoryRoot

}) {

    if (

        typeof attachmentPath !== 'string' ||

        !attachmentPath
    ) {

        return null;
    }

    const candidate = path.isAbsolute(attachmentPath)

        ? attachmentPath

        : path.resolve(

            repositoryRoot,

            attachmentPath
        );

    try {

        const root =
            fs.realpathSync(suiteDirectory);

        const file =
            fs.realpathSync(candidate);

        const relative = path.relative(

            root,

            file
        );

        if (

            !relative ||

            relative === '..' ||

            relative.startsWith(
                `..${path.sep}`
            ) ||

            path.isAbsolute(relative)
        ) {

            return null;
        }

        if (!fs.statSync(file).isFile()) {

            return null;
        }

        return relative.replace(/\\/g, '/');

    } catch {

        return null;
    }
}

// ---------- Normalize Attachments ----------

function normalizeAttachments({

    attachments,

    suiteDirectory,

    repositoryRoot,

    publicReporting =
        process.env.QA_PUBLIC_REPORTING === 'true'

}) {

    // ---------- Public Reporting Attachment Protection ----------

    if (publicReporting) {

        return [];
    }

    // ---------- Attachment Validation ----------

    if (!Array.isArray(attachments)) {

        return [];
    }

    return attachments

        .filter(attachment =>
            isObject(attachment)
        )

        .map(attachment => {

            const relativePath =
                resolveEvidencePath({

                    attachmentPath:
                        attachment.path,

                    suiteDirectory,

                    repositoryRoot
                });

            return {

                name:
                    attachment.name || 'Attachment',

                contentType:
                    attachment.contentType || null,

                available:
                    relativePath !== null,

                relativePath,

                // Hosted URLs are assigned later.

                url: null
            };
        });
}

// ---------- Normalize Test Attempt ----------

function normalizeAttempt({

    result,

    suiteDirectory,

    repositoryRoot

}) {

    return {

        retry:

            Number.isInteger(result.retry)

                ? result.retry

                : null,

        status:
            result.status || 'unknown',

        startedAt:
            result.startTime || null,

        durationMs:

            Number.isFinite(result.duration) &&
            result.duration >= 0

                ? result.duration

                : null,

        errors:
            normalizeErrors(result),

        attachments:

            normalizeAttachments({

                attachments:
                    result.attachments,

                suiteDirectory,

                repositoryRoot
            })
    };
}

// ---------- Extract Individual Portal Tests ----------

function extractPortalTests({

    report,

    suiteDirectory,

    repositoryRoot

}) {

    if (!Array.isArray(report.suites)) {

        throw new Error(

            'Invalid Playwright suite structure.'
        );
    }

    const tests = [];

    const registeredIds = new Set();

    function walk(suite, parents = []) {

        if (!isObject(suite)) {

            throw new Error(

                'Invalid nested Playwright suite.'
            );
        }

        const titlePath = [

            ...parents,

            suite.title

        ].filter(Boolean);

        for (const spec of suite.specs || []) {

            if (

                !isObject(spec) ||

                !Array.isArray(spec.tests) ||

                typeof spec.title !== 'string'
            ) {

                throw new Error(

                    'Invalid Playwright test specification.'
                );
            }

            for (const test of spec.tests) {

                if (!isObject(test)) {

                    throw new Error(

                        'Invalid Playwright test record.'
                    );
                }

                const status =
                    OUTCOME_STATUS[test.status];

                if (!status) {

                    throw new Error(

                        `Unsupported Playwright test outcome: ${test.status}`
                    );
                }

                const id = JSON.stringify([

                    spec.id ?? null,

                    spec.file || suite.file || null,

                    spec.line ?? null,

                    spec.column ?? null,

                    test.projectId ||
                        test.projectName ||
                        null,

                    test.repeatEachIndex ?? 0,

                    ...titlePath,

                    spec.title
                ]);

                if (registeredIds.has(id)) {

                    throw new Error(

                        `Duplicate portal test execution: ${spec.title}`
                    );
                }

                registeredIds.add(id);

                const attempts = (

                    Array.isArray(test.results)

                        ? test.results

                        : []

                ).map(result =>

                    normalizeAttempt({

                        result,

                        suiteDirectory,

                        repositoryRoot
                    })
                );

                const durationMs =

                    attempts.length > 0 &&

                    attempts.every(

                        attempt =>
                            attempt.durationMs !== null
                    )

                        ? attempts.reduce(

                            (sum, attempt) =>

                                sum + attempt.durationMs,

                            0
                        )

                        : null;

                tests.push({

                    id,

                    name:
                        spec.title,

                    titlePath: [

                        ...titlePath,

                        spec.title
                    ],

                    file:
                        spec.file ||
                        suite.file ||
                        null,

                    line:
                        spec.line ?? null,

                    project:
                        test.projectName || null,

                    status,

                    expectedStatus:
                        test.expectedStatus || null,

                    dataSource:

                        resolveTestDataSource(

                            test.annotations
                        ),

                    durationMs,

                    attempts
                });
            }
        }

        for (const child of suite.suites || []) {

            walk(

                child,

                titlePath
            );
        }
    }

    for (const suite of report.suites) {

        walk(suite);
    }

    return tests;
}

// ---------- Calculate Portal Metrics ----------

function calculatePortalMetrics(tests) {

    const metrics = {

        total:
            tests.length,

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0
    };

    const fields = {

        PASSED: 'passed',

        FAILED: 'failed',

        FLAKY: 'flaky',

        SKIPPED: 'skipped'
    };

    for (const test of tests) {

        const field =
            fields[test.status];

        if (!field) {

            throw new Error(

                `Invalid portal test status: ${test.status}`
            );
        }

        metrics[field]++;
    }

    metrics.executed =

        metrics.passed +

        metrics.failed +

        metrics.flaky;

    metrics.passRate = metrics.total > 0

        ? Number(

            (

                (

                    metrics.passed +

                    metrics.flaky

                ) /

                metrics.total *

                100

            ).toFixed(2)
        )

        : null;

    return metrics;
}

// ---------- Reconcile Native Statistics ----------

function validateNativeMetrics(

    report,

    metrics

) {

    const stats = report.stats;

    if (!isObject(stats)) {

        throw new Error(

            'Playwright execution statistics are unavailable.'
        );
    }

    const mapping = {

        passed: 'expected',

        failed: 'unexpected',

        flaky: 'flaky',

        skipped: 'skipped'
    };

    for (const [field, nativeField] of
        Object.entries(mapping)) {

        if (

            !Number.isSafeInteger(
                stats[nativeField]
            ) ||

            stats[nativeField] < 0
        ) {

            throw new Error(

                `Invalid native Playwright metric: ${nativeField}`
            );
        }

        if (

            metrics[field] !==
            stats[nativeField]
        ) {

            throw new Error(

                `Portal metric mismatch: ${field}`
            );
        }
    }

    if (metrics.executed === 0) {

        throw new Error(

            'No Reporting Portal tests were executed.'
        );
    }

    return true;
}

// ---------- Read Portal Results ----------

function readPortalResults({

    reportFile,

    suiteDirectory,

    repositoryRoot = process.cwd()

}) {

    const report = JSON.parse(

        fs.readFileSync(

            reportFile,

            'utf8'
        )
    );

    if (!isObject(report)) {

        throw new Error(

            'Invalid Reporting Portal JSON results.'
        );
    }

    const tests = extractPortalTests({

        report,

        suiteDirectory,

        repositoryRoot
    });

    const metrics =
        calculatePortalMetrics(tests);

    validateNativeMetrics(

        report,

        metrics
    );

    const executionErrors =

        Array.isArray(report.errors)

            ? report.errors.map(error => ({

                message:

                    error?.message ||

                    error?.value ||

                    'Playwright execution error.'
            }))

            : [];

    const interruptedTests = tests.filter(

        test => test.attempts.some(

            attempt =>
                attempt.status === 'interrupted'
        )
    );

    return {

        metrics,

        tests,

        failedTests:

            tests.filter(

                test =>
                    test.status === 'FAILED'
            ),

        flakyTests:

            tests.filter(

                test =>
                    test.status === 'FLAKY'
            ),

        dataSource:

            resolveSuiteDataSource(tests),

        executionErrors,

        interruptedTests
    };
}

// ---------- Exports ----------

module.exports = {

    OUTCOME_STATUS,

    DATA_SOURCE,

    resolveTestDataSource,

    resolveSuiteDataSource,

    normalizeErrors,

    resolveEvidencePath,

    normalizeAttachments,

    normalizeAttempt,

    extractPortalTests,

    calculatePortalMetrics,

    validateNativeMetrics,

    readPortalResults
};