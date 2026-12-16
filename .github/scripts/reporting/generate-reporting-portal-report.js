// Generate Standardized Reporting Portal Regression Report

const fs = require('node:fs');
const path = require('node:path');
const { attachCommonSummary } = require('../core/suite-reporting-contract');

const {

    createPublicationIdentity,

    resolveSuite

} = require('../core/suite-execution');

const {

    DATA_SOURCE,

    readPortalResults

} = require('../core/reporting-portal-results');

const {

    resolveExecutionTiming,

    validateMetricConsistency,

    resolveReportReference

} = require('../core/end-to-end-reporting');

// ---------- Repository Root ----------

const ROOT_DIR = path.resolve(

    __dirname,

    '../../..'
);

// ---------- Read JSON ----------

function readJson(file) {

    return JSON.parse(

        fs.readFileSync(

            file,

            'utf8'
        )
    );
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

        passRate: null
    };
}

// ---------- Validate Portal Suite Identity ----------

function validatePortalIdentity(

    suiteResult,

    identity

) {

    if (

        suiteResult?.suiteId !==
            'reporting-portal'
    ) {

        throw new Error(

            'Invalid Reporting Portal suite identity.'
        );
    }

    for (const field of Object.keys(identity)) {

        if (

            suiteResult[field] !==
            identity[field]
        ) {

            throw new Error(

                `Reporting Portal identity mismatch: ${field}`
            );
        }
    }

    if (

        ![

            'PASSED',

            'FAILED',

            'ERROR',

            'SKIPPED',

            'CANCELLED'

        ].includes(suiteResult.status)
    ) {

        throw new Error(

            'Invalid Reporting Portal suite status.'
        );
    }

    return true;
}

// ---------- Build Portal Report ----------

function buildReportingPortalReport({

    context,

    suiteResult,

    suiteConfig,

    suiteDirectory,

    repositoryRoot = ROOT_DIR,

    generatedAt = new Date().toISOString()

}) {

    const identity =
        createPublicationIdentity(context);

    validatePortalIdentity(

        suiteResult,

        identity
    );

    const issues = [];

    let results = null;

    let status = suiteResult.status;

    let resultsAvailable = false;

    // ---------- Read Structured Results ----------

    try {

        if (

            suiteResult.report?.available !== true
        ) {

            throw new Error(

                'Reporting Portal suite results are unavailable.'
            );
        }

        results = readPortalResults({

            reportFile:

                path.join(

                    suiteDirectory,

                    'results.json'
                ),

            suiteDirectory,

            repositoryRoot
        });

        // Ensure metrics match Ticket 04.

        validateMetricConsistency(

            results.metrics,

            suiteResult.metrics
        );

        // Ensure every test used the approved project.

        if (results.tests.some(

            test =>
                test.project !== suiteConfig.project
        )) {

            throw new Error(

                'Unexpected Reporting Portal browser project.'
            );
        }

        // Preserve diagnostic results but distinguish
        // execution errors from ordinary test failures.

        if (

            results.executionErrors.length > 0 ||

            results.interruptedTests.length > 0
        ) {

            status = 'ERROR';

            issues.push({

                source: 'execution',

                reason:

                    'Playwright execution errors or interrupted tests were detected.'
            });

        } else if (

            status === 'PASSED' &&

            (

                suiteResult.exitCode !== 0 ||

                results.metrics.failed !== 0
            )
        ) {

            throw new Error(

                'Passed Reporting Portal suite is inconsistent.'
            );

        } else if (

            status === 'FAILED' &&

            (

                !Number.isInteger(
                    suiteResult.exitCode
                ) ||

                suiteResult.exitCode === 0 ||

                results.metrics.failed === 0
            )
        ) {

            throw new Error(

                'Failed Reporting Portal suite is inconsistent.'
            );
        }

        resultsAvailable = true;

    } catch (error) {

        results = null;

        issues.push({

            source: 'results',

            reason: error.message
        });

        if (

            ['PASSED', 'FAILED']
                .includes(status)
        ) {

            status = 'ERROR';
        }
    }

    // ---------- Execution Timing ----------

    const timing =
        resolveExecutionTiming(suiteResult);

    if (!timing.available) {

        issues.push({

            source: 'executionTiming',

            reason: timing.reason
        });
    }

    // ---------- Fixture Identification ----------

    const dataSource =

        results?.dataSource ||

        DATA_SOURCE.UNKNOWN;

    const dataSourceAvailable =

        dataSource !== DATA_SOURCE.UNKNOWN;

    if (!dataSourceAvailable) {

        issues.push({

            source: 'dataSource',

            reason:

                'One or more executed portal tests have an unknown or conflicting data source.'
        });
    }

    // ---------- Report References ----------

    const htmlReport =

        resolveReportReference({

            suiteDirectory,

            relativePath:
                'playwright-report/index.html'
        });

    const jsonReport =

        resolveReportReference({

            suiteDirectory,

            relativePath:
                'results.json'
        });

    if (!htmlReport.available) {

        issues.push({

            source: 'htmlReport',

            reason:

                'Reporting Portal HTML report is unavailable.'
        });
    }

    // ---------- Failure Evidence ----------

    const evidence = [];

    if (resultsAvailable) {

        for (const test of results.tests) {

            if (

                !['FAILED', 'FLAKY']
                    .includes(test.status)
            ) {

                continue;
            }

            for (const attempt of test.attempts) {

                for (const attachment of
                    attempt.attachments) {

                    evidence.push({

                        testId: test.id,

                        testName: test.name,

                        retry: attempt.retry,

                        ...attachment
                    });
                }
            }
        }
    }

    // ---------- Reporting Readiness ----------

    const completedNormally =

        ['PASSED', 'FAILED']
            .includes(status);

    const readyForReportingValidation =

        completedNormally &&

        resultsAvailable &&

        timing.available &&

        htmlReport.available &&

        jsonReport.available &&

        (

            suiteConfig.requireDataSourceAnnotation
                !== true ||

            dataSourceAvailable
        );

    return attachCommonSummary({

        schemaVersion: '1.0.0',

        suiteId: 'reporting-portal',

        suiteName: 'Reporting Portal',

        publicationId:
            identity.publicationId,

        generatedAt,

        status,

        execution: {

            ...identity,

            runner: 'playwright',

            browser:
                suiteConfig.browser,

            project:
                suiteConfig.project,

            dataSource,

            fixtureBased:

                dataSource === DATA_SOURCE.FIXTURE

                    ? true

                    : dataSource === DATA_SOURCE.LIVE

                        ? false

                        : null,

            startedAt:
                timing.startedAt,

            completedAt:
                timing.completedAt,

            durationMs:
                timing.durationMs,

            exitCode:
                suiteResult.exitCode ?? null
        },

        metrics:

            resultsAvailable

                ? results.metrics

                : createUnavailableMetrics(),

        tests:

            resultsAvailable

                ? results.tests

                : null,

        failedTests:

            resultsAvailable

                ? results.failedTests

                : null,

        flakyTests:

            resultsAvailable

                ? results.flakyTests

                : null,

        executionErrors:

            resultsAvailable

                ? results.executionErrors

                : [],

        reports: {

            html:
                htmlReport,

            json:
                jsonReport
        },

        failureEvidence: {

            available:

                evidence.some(
                    item => item.available
                ),

            attachments:
                evidence
        },

        availability: {

            results:
                resultsAvailable,

            metrics:
                resultsAvailable,

            testDetails:
                resultsAvailable,

            executionTiming:
                timing.available,

            dataSource:
                dataSourceAvailable,

            htmlReport:
                htmlReport.available,

            jsonReport:
                jsonReport.available
        },

        readyForReportingValidation,

        issues
    }, context, suiteResult);
}

// ---------- Generate Portal Report ----------

function generateReportingPortalReport({

    rootDir = ROOT_DIR

} = {}) {

    const resultsDirectory = path.join(

        rootDir,

        'official-reporting-results'
    );

    const suiteDirectory = path.join(

        resultsDirectory,

        'suites',

        'reporting-portal'
    );

    const context = readJson(

        path.join(

            resultsDirectory,

            'execution-context.json'
        )
    );

    const suiteResult = readJson(

        path.join(

            suiteDirectory,

            'suite-result.json'
        )
    );

    const config = readJson(

        path.join(

            rootDir,

            '.github/config/reporting-suites.json'
        )
    );

    const suiteConfig = resolveSuite(

        config,

        'reporting-portal'
    );

    const report = buildReportingPortalReport({

        context,

        suiteResult,

        suiteConfig,

        suiteDirectory,

        repositoryRoot: rootDir
    });

    const outputFile = path.join(

        suiteDirectory,

        'reporting-portal-report.json'
    );

    fs.writeFileSync(

        outputFile,

        JSON.stringify(

            report,

            null,

            2

        ) + '\n',

        'utf8'
    );

    console.log(

        '\n=========================================='
    );

    console.log(

        ' STANDARDIZED REPORTING PORTAL RESULTS'
    );

    console.log(

        '=========================================='
    );

    console.log(

        `Publication ID: ${report.publicationId}`
    );

    console.log(

        `Status: ${report.status}`
    );

    console.log(

        `Data source: ${report.execution.dataSource}`
    );

    console.table(report.metrics);

    console.log(

        `HTML report available: ${report.availability.htmlReport}`
    );

    console.log(

        `Reporting ready: ${report.readyForReportingValidation}`
    );

    for (const issue of report.issues) {

        console.log(

            `[${issue.source}] ${issue.reason}`
        );
    }

    return report;
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        const report =

            generateReportingPortalReport();

        process.exitCode =

            report.readyForReportingValidation

                ? 0

                : 1;

    } catch (error) {

        console.error(

            `Reporting Portal report generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {

    createUnavailableMetrics,

    validatePortalIdentity,

    buildReportingPortalReport,

    generateReportingPortalReport
};