// Generate Standardized Reporting Integration Dataset

const fs = require('node:fs');
const path = require('node:path');
const { attachCommonSummary } = require('../core/suite-reporting-contract');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    readStructuredResults,

    createIntegrationMetrics,

    determineIntegrationStatus

} = require(
    '../core/reporting-integration-results'
);

// ---------- Repository Root ----------

const ROOT_DIR = path.resolve(

    __dirname,

    '../../..'
);

// ---------- Read JSON ----------

function readJson(file) {

    return JSON.parse(

        fs.readFileSync(file, 'utf8')
    );
}

// ---------- Unavailable Metrics ----------

function createUnavailableMetrics() {

    return {

        total: null,

        executed: null,

        passed: null,

        failed: null,

        skipped: null,

        cancelled: null,

        todo: null,

        flaky: null,

        ordinaryFailed: null,

        executionErrorCount: null,

        passRate: null
    };
}

// ---------- Validate Identity ----------

function validateIntegrationIdentity(
    suiteResult,
    identity
) {

    if (
        suiteResult?.suiteId !==
            'reporting-integration'
    ) {

        throw new Error(

            'Invalid Reporting Integration suite identity.'
        );
    }

    for (const field of Object.keys(identity)) {

        if (

            suiteResult[field] !==
            identity[field]
        ) {

            throw new Error(

                `Reporting Integration identity mismatch: ${field}`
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

            'Invalid Reporting Integration suite status.'
        );
    }

    return true;
}

// ---------- Resolve Evidence Reference ----------

function resolveEvidence(
    suiteDirectory,
    relativePath
) {

    let available = false;

    try {

        const stats = fs.statSync(

            path.join(
                suiteDirectory,
                relativePath
            )
        );

        available =

            stats.isFile() &&

            stats.size > 0;

    } catch {

        available = false;
    }

    return {

        available,

        relativePath:
            available
                ? relativePath
                : null,

        url: null
    };
}

// ---------- Build Standardized Report ----------

function buildReportingIntegrationReport({

    context,

    suiteResult,

    suiteDirectory,

    generatedAt = new Date().toISOString()

}) {

    const identity =
        createPublicationIdentity(context);

    validateIntegrationIdentity(

        suiteResult,

        identity
    );

    const issues = [];

    let structured = null;

    let metrics = createUnavailableMetrics();

    let resultsAvailable = false;

    let status = suiteResult.status;

    // ---------- Structured Test Results ----------

    try {

        structured = readStructuredResults(

            path.join(
                suiteDirectory,
                'results.json'
            )
        );

        const calculated =
            createIntegrationMetrics(
                structured
            );

        const fields = [

            'total',

            'executed',

            'passed',

            'failed',

            'skipped',

            'cancelled',

            'todo',

            'flaky',

            'ordinaryFailed',

            'executionErrorCount'
        ];

        // Compare raw metrics with Ticket 04
        // suite execution metadata.

        for (const field of fields) {

            if (

                calculated[field] !==
                suiteResult.metrics?.[field]
            ) {

                throw new Error(

                    `Reporting Integration metric mismatch: ${field}`
                );
            }
        }

        const calculatedStatus =
            determineIntegrationStatus({

                exitCode: suiteResult.exitCode,

                report: structured,

                executionError: suiteResult.error
            });

        if (

            calculatedStatus !==
            suiteResult.status
        ) {

            throw new Error(

                'Reporting Integration status mismatch.'
            );
        }

        if (
            suiteResult.report?.available !== true
        ) {

            throw new Error(

                'Suite result does not confirm report availability.'
            );
        }

        metrics = {

            ...calculated,

            passRate:

                calculated.total > 0

                    ? Number(

                        (
                            calculated.passed /

                            calculated.total *

                            100
                        ).toFixed(2)
                    )

                    : null
        };

        resultsAvailable = true;

    } catch (error) {

        issues.push({

            source: 'results',

            reason: error.message
        });

        if (

            ['PASSED', 'FAILED']
                .includes(suiteResult.status)
        ) {

            status = 'ERROR';
        }
    }

    // ---------- Execution Timing ----------

    const startedAt =
        suiteResult.startedAt;

    const completedAt =
        suiteResult.completedAt;

    const durationMs =
        suiteResult.durationMs;

    const timingAvailable =

        typeof startedAt === 'string' &&

        typeof completedAt === 'string' &&

        Number.isFinite(Date.parse(startedAt)) &&

        Number.isFinite(Date.parse(completedAt)) &&

        Date.parse(completedAt) >=
            Date.parse(startedAt) &&

        Number.isFinite(durationMs) &&

        durationMs >= 0;

    if (!timingAvailable) {

        issues.push({

            source: 'executionTiming',

            reason: 'Execution timing is unavailable.'
        });
    }

    // ---------- Raw Evidence ----------

    const tapReport =
        resolveEvidence(

            suiteDirectory,

            'results.tap'
        );

    const structuredReport =
        resolveEvidence(

            suiteDirectory,

            'results.json'
        );

    const executionLog =
        resolveEvidence(

            suiteDirectory,

            'execution.log'
        );

    if (!tapReport.available) {

        issues.push({

            source: 'rawTap',

            reason: 'Raw TAP evidence is unavailable.'
        });
    }

    // ---------- Execution Errors ----------

    const executionErrors =

        resultsAvailable

            ? [...structured.executionErrors]

            : [];

    if (suiteResult.error) {

        executionErrors.push({

            kind: 'SUITE_PROCESS',

            message: suiteResult.error
        });
    }

    if (status === 'ERROR') {

        issues.push({

            source: 'executionStatus',

            reason: 'The suite encountered an execution or reporting error.'
        });
    }

    // ---------- Reporting Readiness ----------

    const completedNormally =

        ['PASSED', 'FAILED']
            .includes(status);

    const readyForReportingValidation =

        completedNormally &&

        resultsAvailable &&

        timingAvailable &&

        tapReport.available;

    return attachCommonSummary({

        schemaVersion: '1.0.0',

        suiteId: 'reporting-integration',

        suiteName: 'Reporting Integration',

        publicationId:
            identity.publicationId,

        generatedAt,

        status,

        execution: {

            ...identity,

            runner: 'node:test',

            nodeVersion:

                resultsAvailable

                    ? structured.nodeVersion

                    : null,

            startedAt:

                timingAvailable
                    ? startedAt
                    : null,

            completedAt:

                timingAvailable
                    ? completedAt
                    : null,

            durationMs:

                timingAvailable
                    ? durationMs
                    : null,

            nativeTestDurationMs:

                resultsAvailable

                    ? structured.summary.durationMs

                    : null,

            exitCode:
                suiteResult.exitCode ?? null
        },

        metrics,

        tests:

            resultsAvailable

                ? structured.tests

                : null,

        executionErrors,

        reports: {

            structuredJson:
                structuredReport,

            rawTap:
                tapReport,

            executionLog
        },

        availability: {

            results:
                resultsAvailable,

            metrics:
                resultsAvailable,

            testDetails:
                resultsAvailable,

            executionTiming:
                timingAvailable,

            structuredJson:
                structuredReport.available,

            rawTap:
                tapReport.available,

            executionLog:
                executionLog.available
        },

        readyForReportingValidation,

        issues
    }, context, suiteResult);
}

// ---------- Generate Report ----------

function generateReportingIntegrationReport({

    rootDir = ROOT_DIR

} = {}) {

    const resultsDirectory = path.join(

        rootDir,

        'official-reporting-results'
    );

    const suiteDirectory = path.join(

        resultsDirectory,

        'suites',

        'reporting-integration'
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

    const report =
        buildReportingIntegrationReport({

            context,

            suiteResult,

            suiteDirectory
        });

    const outputPath = path.join(

        suiteDirectory,

        'reporting-integration-report.json'
    );

    fs.writeFileSync(

        outputPath,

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

        ' STANDARDIZED REPORTING INTEGRATION REPORT'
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

    console.table(report.metrics);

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
            generateReportingIntegrationReport();

        process.exitCode =

            report.readyForReportingValidation

                ? 0

                : 1;

    } catch (error) {

        console.error(

            `Reporting Integration report generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {

    createUnavailableMetrics,

    validateIntegrationIdentity,

    resolveEvidence,

    buildReportingIntegrationReport,

    generateReportingIntegrationReport
};