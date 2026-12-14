// Unified Multi-Suite Reporting Manifest Generator

const fs = require('node:fs');
const path = require('node:path');

const {

    SUITE_IDS,

    SUITE_STATUS,

    createPublicationIdentity,

    createSuiteResult,

    validateSuiteConfiguration

} = require('../core/suite-execution');

// ---------- Repository Paths ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const RESULTS_DIRECTORY = path.join(
    ROOT_DIR,
    'official-reporting-results'
);

// ---------- Validate Shared Suite Identity ----------

function validateSuiteIdentity(
    result,
    identity
) {

    const identityFields = [

        'publicationId',

        'repository',

        'runId',

        'runAttempt',

        'executionType',

        'commitSha',

        'releaseTag'
    ];

    for (const field of identityFields) {

        if (
            result[field] !== identity[field]
        ) {

            throw new Error(
                `Suite identity mismatch: ${result.suiteId} (${field})`
            );
        }
    }
}

// ---------- Validate Suite Result ----------

function validateSuiteResult(
    result,
    identity
) {

    if (
        !result ||

        typeof result !== 'object' ||

        !SUITE_IDS.includes(result.suiteId)
    ) {

        throw new Error(
            'Invalid suite result structure.'
        );
    }

    validateSuiteIdentity(
        result,
        identity
    );

    if (
        !Object.values(SUITE_STATUS)
            .includes(result.status)
    ) {

        throw new Error(
            `Invalid suite status: ${result.suiteId}`
        );
    }

    if (
        [
            SUITE_STATUS.PASSED,
            SUITE_STATUS.FAILED
        ].includes(result.status)
    ) {

        if (
            result.report?.available !== true ||

            !result.metrics ||

            !Number.isInteger(result.metrics.total) ||

            !Number.isInteger(result.metrics.executed) ||

            result.metrics.executed <= 0 ||

            result.metrics.total <
                result.metrics.executed ||

            !Number.isInteger(result.metrics.failed) ||

            result.metrics.failed < 0 ||

            result.metrics.failed >
                result.metrics.executed
        ) {

            throw new Error(
                `Completed suite has invalid reporting data: ${result.suiteId}`
            );
        }

        if (
            result.status === SUITE_STATUS.PASSED &&

            (
                result.exitCode !== 0 ||

                result.metrics.failed !== 0
            )
        ) {

            throw new Error(
                `Inconsistent passed suite: ${result.suiteId}`
            );
        }

        if (
            result.status === SUITE_STATUS.FAILED &&

            (
                !Number.isInteger(result.exitCode) ||

                result.exitCode === 0 ||

                result.metrics.failed === 0
            )
        ) {

            throw new Error(
                `Inconsistent failed suite: ${result.suiteId}`
            );
        }
    }

    return result;
}

// ---------- Determine Missing Suite Status ----------

function resolveMissingSuiteStatus(jobStatus) {

    switch (jobStatus) {

        case 'cancelled':

            return SUITE_STATUS.CANCELLED;

        case 'skipped':

            return SUITE_STATUS.SKIPPED;

        case 'success':

        case 'failure':

        default:

            return SUITE_STATUS.ERROR;
    }
}

// ---------- Create Missing Suite Result ----------

function createMissingSuiteResult({
    context,
    suite,
    jobStatus
}) {

    const status =
        resolveMissingSuiteStatus(
            jobStatus
        );

    return createSuiteResult({

        context,

        suite,

        status,

        metrics: null,

        reportAvailable: false,

        error:
            `Suite result artifact unavailable. Job status: ${
                jobStatus || 'unknown'
            }.`
    });
}

// ---------- Resolve Overall Execution Status ----------

function resolveOverallStatus(results) {

    const statuses = results.map(
        result => result.status
    );

    if (
        statuses.includes(
            SUITE_STATUS.CANCELLED
        )
    ) {

        return SUITE_STATUS.CANCELLED;
    }

    if (
        statuses.includes(
            SUITE_STATUS.ERROR
        )
    ) {

        return SUITE_STATUS.ERROR;
    }

    if (
        statuses.includes(
            SUITE_STATUS.SKIPPED
        )
    ) {

        return 'INCOMPLETE';
    }

    if (
        statuses.includes(
            SUITE_STATUS.FAILED
        )
    ) {

        return SUITE_STATUS.FAILED;
    }

    return SUITE_STATUS.PASSED;
}

// ---------- Build Unified Manifest ----------

function buildMultiSuiteManifest({
    context,
    config,
    suiteResults,
    jobStatuses = {}
}) {

    const identity =
        createPublicationIdentity(
            context
        );

    validateSuiteConfiguration(
        config
    );

    if (!Array.isArray(suiteResults)) {

        throw new Error(
            'Suite results must be an array.'
        );
    }

    const registeredResults = new Map();

    for (const result of suiteResults) {

        validateSuiteResult(
            result,
            identity
        );

        if (
            registeredResults.has(
                result.suiteId
            )
        ) {

            throw new Error(
                `Duplicate suite result: ${result.suiteId}`
            );
        }

        registeredResults.set(
            result.suiteId,
            result
        );
    }

    const results = config.suites.map(
        suite => {

            const existingResult =
                registeredResults.get(
                    suite.id
                );

            const jobStatus =
                jobStatuses[suite.id];

            // Cancelled or skipped jobs cannot
            // be represented as completed suites.

            if (
                ['cancelled', 'skipped']
                    .includes(jobStatus)
            ) {

                return createMissingSuiteResult({

                    context,

                    suite,

                    jobStatus
                });
            }

            if (!existingResult) {

                return createMissingSuiteResult({

                    context,

                    suite,

                    jobStatus
                });
            }

            // A successful test report does not
            // override a failed GitHub job.

            if (
                jobStatus === 'failure' &&

                existingResult.status === SUITE_STATUS.PASSED
            ) {

                return {

                    ...existingResult,

                    status: SUITE_STATUS.ERROR,

                    error:
                        'Suite tests passed, but the workflow job failed.'
                };
            }

            if (
                jobStatus === 'success' &&

                existingResult.status !== SUITE_STATUS.PASSED
            ) {

                throw new Error(
                    `Suite status conflicts with job conclusion: ${suite.id}`
                );
            }

            return existingResult;
        }
    );

    const count = status => results.filter(
        result => result.status === status
    ).length;

    const complete = results.every(
        result => [

            SUITE_STATUS.PASSED,

            SUITE_STATUS.FAILED

        ].includes(result.status)
    );

    const reportingDataAvailable =
        complete &&

        results.every(
            result =>
                result.report?.available === true
        );

    return {

        schemaVersion: '1.0.0',

        ...identity,

        generatedAt:
            new Date().toISOString(),

        status:
            resolveOverallStatus(results),

        complete,

        publicationEligible:
            context.publicationEligible === true,

        historicalRetentionEligible:
            context.historicalRetentionEligible === true,

        publicationPolicy:
            context.publicationPolicy,

        reportingDataAvailable,

        // Necessary data readiness flag.
        // This does not authorize actual deployment.

        readyForReportingValidation:
            context.publicationEligible === true &&

            reportingDataAvailable,

        summary: {

            totalSuites:
                results.length,

            passedSuites:
                count(SUITE_STATUS.PASSED),

            failedSuites:
                count(SUITE_STATUS.FAILED),

            errorSuites:
                count(SUITE_STATUS.ERROR),

            skippedSuites:
                count(SUITE_STATUS.SKIPPED),

            cancelledSuites:
                count(SUITE_STATUS.CANCELLED)
        },

        suites:
            results
    };
}

// ---------- Read JSON ----------

function readJson(file) {

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

// ---------- Generate Manifest ----------

function generateMultiSuiteManifest({

    rootDir = ROOT_DIR,

    jobStatuses = {}

} = {}) {

    const resultsDirectory = path.join(
        rootDir,
        'official-reporting-results'
    );

    const context = readJson(
        path.join(
            resultsDirectory,
            'execution-context.json'
        )
    );

    const config = readJson(
        path.join(
            rootDir,
            '.github/config/reporting-suites.json'
        )
    );

    const suiteResults = [];

    for (const suiteId of SUITE_IDS) {

        const artifactDirectory = path.join(

            resultsDirectory,

            'downloaded-suites',

            `official-suite-${suiteId}-attempt-${context.runAttempt}`
        );

        const resultPath = path.join(

            artifactDirectory,

            'suite-result.json'
        );

        if (!fs.existsSync(resultPath)) {

            continue;
        }

        const result = readJson(
            resultPath
        );

        if (result.suiteId !== suiteId) {

            throw new Error(
                `Downloaded artifact has an incorrect suite identity: ${suiteId}`
            );
        }

        // Verify that the primary report is
        // actually included in completed suite artifacts.

        if (
            [
                SUITE_STATUS.PASSED,

                SUITE_STATUS.FAILED
            ].includes(result.status)
        ) {

            const expectedReport = config.suites.find(
                suite => suite.id === suiteId
            );

            const reportPath = path.join(

                artifactDirectory,

                expectedReport.reportFile
            );

            if (!fs.existsSync(reportPath)) {

                throw new Error(
                    `Suite artifact is missing its primary report: ${suiteId}`
                );
            }
        }

        suiteResults.push(result);
    }

    const manifest =
        buildMultiSuiteManifest({

            context,

            config,

            suiteResults,

            jobStatuses
        });

    const outputPath = path.join(

        resultsDirectory,

        'multi-suite-manifest.json'
    );

    fs.writeFileSync(

        outputPath,

        JSON.stringify(
            manifest,
            null,
            2
        ) + '\n',

        'utf8'
    );

    console.log(
        '\n=========================================='
    );

    console.log(
        ' UNIFIED MULTI-SUITE EXECUTION'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Publication ID: ${manifest.publicationId}`
    );

    console.table(

        manifest.suites.map(result => ({

            Suite:
                result.suiteName,

            Status:
                result.status,

            Total:
                result.metrics?.total ?? 'Unavailable',

            Passed:
                result.metrics?.passed ?? 'Unavailable',

            Failed:
                result.metrics?.failed ?? 'Unavailable',

            Report:
                result.report.available
        }))
    );

    console.log(
        `Overall status: ${manifest.status}`
    );

    console.log(
        `Complete: ${manifest.complete}`
    );

    console.log(
        `Reporting data available: ${manifest.reportingDataAvailable}`
    );

    return manifest;
}

// ---------- CLI Execution ----------

if (require.main === module) {

    try {

        const jobStatuses = JSON.parse(

            process.env.SUITE_JOB_STATUSES ||
            '{}'
        );

        const manifest =
            generateMultiSuiteManifest({
                jobStatuses
            });

        process.exitCode =
            manifest.status === SUITE_STATUS.PASSED
                ? 0
                : 1;

    } catch (error) {

        console.error(
            `Multi-suite manifest generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {

    validateSuiteIdentity,

    validateSuiteResult,

    resolveMissingSuiteStatus,

    createMissingSuiteResult,

    resolveOverallStatus,

    buildMultiSuiteManifest,

    generateMultiSuiteManifest
};