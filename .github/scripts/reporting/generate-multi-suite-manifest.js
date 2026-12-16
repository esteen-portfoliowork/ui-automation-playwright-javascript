// Unified Multi-Suite Reporting Manifest Generator

const fs = require('node:fs');
const path = require('node:path');
const { SCHEMA_VERSION, validateCommonSummary } = require('../core/suite-reporting-contract');

const {
    SUITE_IDS,
    SUITE_STATUS,
    createPublicationIdentity,
    createSuiteResult,
    validateSuiteConfiguration
} = require('../core/suite-execution');

const {
    validateEndToEndIdentity,
    validateMetricConsistency
} = require('../core/end-to-end-reporting');

const {
    validateIntegrationIdentity,
    buildReportingIntegrationReport
} = require(
    './generate-reporting-integration-report'
);

const {
    validatePortalIdentity
} = require(
    './generate-reporting-portal-report'
);

const {
    calculatePortalMetrics,
    resolveSuiteDataSource
} = require(
    '../core/reporting-portal-results'
);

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

    // ---------- Standardized End-to-End Readiness ----------

    const endToEndSuite = results.find(

        result =>
            result.suiteId === 'end-to-end'
    );

    const standardizedEndToEndAvailable =

        endToEndSuite?.standardizedReport?.available === true;

    const standardizedEndToEndReady =

        endToEndSuite?.standardizedReport?.ready === true;

    // ---------- Standardized Integration Readiness ----------

    const integrationSuite = results.find(

        result =>

            result.suiteId === 'reporting-integration'
    );

    const standardizedIntegrationAvailable =

        integrationSuite?.standardizedReport?.available === true;

    const standardizedIntegrationReady =

        integrationSuite?.standardizedReport?.ready === true;

    // ---------- Standardized Portal Readiness ----------

    const portalSuite = results.find(

        result =>

            result.suiteId === 'reporting-portal'
    );

    const standardizedPortalAvailable =

        portalSuite?.standardizedReport?.available === true;

    const standardizedPortalReady =

        portalSuite?.standardizedReport?.ready === true;

    return {

        schemaVersion: '1.0.0',

        commonSummarySchemaVersion: SCHEMA_VERSION,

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

        standardizedReporting: {

            endToEndAvailable:
                standardizedEndToEndAvailable,

            endToEndReady:
                standardizedEndToEndReady,

            integrationAvailable:
                standardizedIntegrationAvailable,

            integrationReady:
                standardizedIntegrationReady,

            portalAvailable:
                standardizedPortalAvailable,

            portalReady:
                standardizedPortalReady
        },

        // Necessary data readiness flag.
        // This does not authorize actual deployment.

        readyForReportingValidation:

            context.publicationEligible === true &&

            reportingDataAvailable &&

            standardizedEndToEndReady &&

            standardizedIntegrationReady &&

            standardizedPortalReady,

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

// ---------- Validate Standardized End-to-End Report ----------

function readStandardizedEndToEndReport({

    artifactDirectory,

    suiteResult,

    context

}) {

    const reportFile = path.join(

        artifactDirectory,

        'end-to-end-report.json'
    );

    if (!fs.existsSync(reportFile)) {

        return {

            available: false,

            ready: false,

            report: null,

            reason:
                'Standardized End-to-End report is unavailable.'
        };
    }

    try {

        const report =
            readJson(reportFile);

        const identity =
            createPublicationIdentity(context);

        const commonSummary = validateCommonSummary(report, context, suiteResult);

        validateEndToEndIdentity({

            ...report.execution,

            publicationId:
                report.publicationId,

            suiteId:
                report.suiteId,

            status:
                report.status

        }, identity);

        if (

            report.schemaVersion !== '1.0.0' ||

            !report.availability ||

            typeof report.readyForReportingValidation !== 'boolean'
        ) {

            throw new Error(
                'Invalid standardized End-to-End report structure.'
            );
        }

        if (report.availability.metrics === true) {

            validateMetricConsistency(

                report.metrics,

                suiteResult.metrics
            );

            if (

                report.status !==
                suiteResult.status
            ) {

                throw new Error(
                    'Standardized report status does not match suite status.'
                );
            }
        }

        const requiredAvailability = [

            'results',

            'metrics',

            'executionMetadata',

            'executionTiming',

            'analytics',

            'applications',

            'modules',

            'tags',

            'playwrightHtml',

            'allureHtml'
        ];

        const ready =

            report.readyForReportingValidation === true &&

            requiredAvailability.every(

                field =>
                    report.availability[field] === true
            );

        if (ready) {

            const requiredFiles = [

                'results.json',

                'analytics.json',

                'playwright-report/index.html',

                'allure-report/index.html'
            ];

            for (const file of requiredFiles) {

                const absolutePath = path.join(

                    artifactDirectory,

                    file
                );

                if (

                    !fs.existsSync(absolutePath) ||

                    !fs.statSync(absolutePath).isFile() ||

                    fs.statSync(absolutePath).size === 0
                ) {

                    throw new Error(
                        `End-to-End artifact is missing: ${file}`
                    );
                }
            }
        }

        return {

            available: true,

            commonSummary,

            ready,

            report,

            reason:
                ready
                    ? null
                    : 'Standardized End-to-End reporting is incomplete.'
        };

    } catch (error) {

        return {

            available: false,

            ready: false,

            report: null,

            reason: error.message
        };
    }
}

// ---------- Validate Standardized Integration Report ----------

function readStandardizedIntegrationReport({

    artifactDirectory,

    suiteResult,

    context

}) {

    const reportPath = path.join(

        artifactDirectory,

        'reporting-integration-report.json'
    );

    if (!fs.existsSync(reportPath)) {

        return {

            available: false,

            ready: false,

            reason:

                'Standardized Reporting Integration report is unavailable.'
        };
    }

    try {

        const report = readJson(
            reportPath
        );

        const identity =
            createPublicationIdentity(context);

        const commonSummary = validateCommonSummary(report, context, suiteResult);

        validateIntegrationIdentity({

            ...report.execution,

            publicationId:
                report.publicationId,

            suiteId:
                report.suiteId,

            status:
                report.status

        }, identity);

        if (

            report.schemaVersion !== '1.0.0' ||

            typeof report.readyForReportingValidation !==
                'boolean'
        ) {

            throw new Error(

                'Invalid standardized Reporting Integration structure.'
            );
        }

        // Independently rebuild the expected dataset
        // using the downloaded raw evidence.

        const expected =
            buildReportingIntegrationReport({

                context,

                suiteResult,

                suiteDirectory:
                    artifactDirectory
            });

        const comparableFields = [

            'status',

            'publicationId',

            'execution',

            'metrics',

            'tests',

            'executionErrors',

            'availability',

            'reports',

            'readyForReportingValidation'
        ];

        const assert = require(
            'node:assert/strict'
        );

        for (const field of comparableFields) {

            assert.deepEqual(

                report[field],

                expected[field],

                `Standardized Integration mismatch: ${field}`
            );
        }

        return {

            available: true,

            commonSummary,

            ready:
                expected.readyForReportingValidation,

            reason:

                expected.readyForReportingValidation

                    ? null

                    : 'Standardized Reporting Integration data is incomplete.'
        };

    } catch (error) {

        return {

            available: false,

            ready: false,

            reason:
                error.message
        };
    }
}

// ---------- Validate Standardized Reporting Portal Report ----------

function readStandardizedPortalReport({

    artifactDirectory,

    suiteResult,

    context

}) {

    const reportPath = path.join(

        artifactDirectory,

        'reporting-portal-report.json'
    );

    try {

        const report = readJson(reportPath);

        const identity =
            createPublicationIdentity(context);

        const commonSummary = validateCommonSummary(report, context, suiteResult);

        validatePortalIdentity({

            ...report.execution,

            publicationId:
                report.publicationId,

            suiteId:
                report.suiteId,

            status:
                report.status

        }, identity);

        if (

            report.schemaVersion !== '1.0.0' ||

            typeof report.readyForReportingValidation
                !== 'boolean' ||

            typeof report.availability?.results
                !== 'boolean'
        ) {

            throw new Error(

                'Invalid standardized Reporting Portal structure.'
            );
        }

        if (report.availability.results === true) {

            if (!Array.isArray(report.tests)) {

                throw new Error(

                    'Portal test details are unavailable.'
                );
            }

            const ids = new Set();

            for (const test of report.tests) {

                if (

                    typeof test.id !== 'string' ||

                    typeof test.name !== 'string' ||

                    ids.has(test.id)
                ) {

                    throw new Error(

                        'Invalid or duplicate portal test record.'
                    );
                }

                ids.add(test.id);
            }

            const calculated =
                calculatePortalMetrics(report.tests);

            const fields = [

                'total',

                'executed',

                'passed',

                'failed',

                'flaky',

                'skipped',

                'passRate'
            ];

            for (const field of fields) {

                if (

                    calculated[field] !==
                    report.metrics?.[field]
                ) {

                    throw new Error(

                        `Standardized portal metric mismatch: ${field}`
                    );
                }

                if (

                    field !== 'passRate' &&

                    calculated[field] !==
                    suiteResult.metrics?.[field]
                ) {

                    throw new Error(

                        `Portal suite metric mismatch: ${field}`
                    );
                }
            }

            const dataSource =
                resolveSuiteDataSource(
                    report.tests
                );

            if (

                dataSource !==
                report.execution.dataSource
            ) {

                throw new Error(

                    'Portal data source classification mismatch.'
                );
            }

            const assert =
                require('node:assert/strict');

            assert.deepEqual(

                report.failedTests,

                report.tests.filter(

                    test =>
                        test.status === 'FAILED'
                ),

                'Portal failed test records mismatch.'
            );

            assert.deepEqual(

                report.flakyTests,

                report.tests.filter(

                    test =>
                        test.status === 'FLAKY'
                ),

                'Portal flaky test records mismatch.'
            );

            // Check native result statistics.

            const native =
                readJson(

                    path.join(

                        artifactDirectory,

                        'results.json'
                    )
                );

            const {
                validateNativeMetrics
            } = require(
                '../core/reporting-portal-results'
            );

            validateNativeMetrics(

                native,

                calculated
            );
        }

        const requiredAvailability = [

            'results',

            'metrics',

            'testDetails',

            'executionTiming',

            'dataSource',

            'htmlReport',

            'jsonReport'
        ];

        const ready =

            report.readyForReportingValidation === true &&

            [

                'PASSED',

                'FAILED'

            ].includes(report.status) &&

            report.status === suiteResult.status &&

            requiredAvailability.every(

                field =>

                    report.availability[field] === true
            );

        if (ready) {

            for (const file of [

                'results.json',

                'playwright-report/index.html'

            ]) {

                const filePath = path.join(

                    artifactDirectory,

                    file
                );

                if (

                    !fs.existsSync(filePath) ||

                    !fs.statSync(filePath).isFile() ||

                    fs.statSync(filePath).size === 0
                ) {

                    throw new Error(

                        `Required portal evidence missing: ${file}`
                    );
                }
            }
        }

        return {

            available: true,

            commonSummary,

            ready,

            reason:

                ready

                    ? null

                    : 'Standardized Reporting Portal data is incomplete.'
        };

    } catch (error) {

        return {

            available: false,

            ready: false,

            reason:

                error.code === 'ENOENT'

                    ? 'Standardized Reporting Portal evidence is unavailable.'

                    : error.message
        };
    }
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

        // ---------- Standardized End-to-End Report ----------

        if (suiteId === 'end-to-end') {

            const standardized =
                readStandardizedEndToEndReport({

                    artifactDirectory,

                    suiteResult: result,

                    context
                });

            result.standardizedReport = {

                available:
                    standardized.available,

                ready:
                    standardized.ready,

                commonSummary: standardized.commonSummary ?? null,

                artifactName:
                    `official-suite-end-to-end-attempt-${context.runAttempt}`,

                relativePath:

                    standardized.available

                        ? 'end-to-end-report.json'

                        : null,

                reason:
                    standardized.reason
            };
        }

        // ---------- Standardized Reporting Integration ----------

        if (suiteId === 'reporting-integration') {

            const standardized =
                readStandardizedIntegrationReport({

                    artifactDirectory,

                    suiteResult: result,

                    context
                });

            result.standardizedReport = {

                available:
                    standardized.available,

                ready:
                    standardized.ready,

                commonSummary: standardized.commonSummary ?? null,

                artifactName:

                    `official-suite-reporting-integration-attempt-${context.runAttempt}`,

                relativePath:

                    standardized.available

                        ? 'reporting-integration-report.json'

                        : null,

                reason:
                    standardized.reason
            };
        }

        // ---------- Standardized Reporting Portal ----------

        if (suiteId === 'reporting-portal') {

            const standardized =
                readStandardizedPortalReport({

                    artifactDirectory,

                    suiteResult: result,

                    context
                });

            result.standardizedReport = {

                available:
                    standardized.available,

                ready:
                    standardized.ready,

                commonSummary: standardized.commonSummary ?? null,

                artifactName:

                    `official-suite-reporting-portal-attempt-${context.runAttempt}`,

                relativePath:

                    standardized.available

                        ? 'reporting-portal-report.json'

                        : null,

                reason:
                    standardized.reason
            };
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
            manifest.status === SUITE_STATUS.PASSED &&
            manifest.readyForReportingValidation === true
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

    generateMultiSuiteManifest,

    readStandardizedEndToEndReport,

    readStandardizedIntegrationReport,

    readStandardizedPortalReport
};