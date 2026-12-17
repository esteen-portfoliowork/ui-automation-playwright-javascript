// Centralized Multi-Suite Execution Utilities

const fs = require('node:fs');
const path = require('node:path');

const {

    readStructuredResults,

    createIntegrationMetrics,

    determineIntegrationStatus

} = require('./reporting-integration-results');

// ---------- Supported Suites ----------

const SUITE_IDS = Object.freeze([
    'end-to-end',
    'reporting-integration',
    'reporting-portal'
]);

// ---------- Execution Status ----------

const SUITE_STATUS = Object.freeze({
    PASSED: 'PASSED',
    FAILED: 'FAILED',
    ERROR: 'ERROR',
    SKIPPED: 'SKIPPED',
    CANCELLED: 'CANCELLED'
});

// ---------- Object Validation ----------

function isObject(value) {

    return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
    );
}

// ---------- Validate Publication Context ----------

function validatePublicationContext(context) {

    if (!isObject(context)) {

        throw new Error(
            'Official execution context is missing or invalid.'
        );
    }

    if (
        !['SCHEDULED', 'RELEASE_TAG']
            .includes(context.executionType) ||

        context.officialReportingEligible !== true ||

        context.publicationEligible !== true ||

        context.historicalRetentionEligible !== true ||

        context.publicationPolicy?.status !== 'ELIGIBLE'
    ) {

        throw new Error(
            'Execution is not eligible for official reporting.'
        );
    }

    if (
        typeof context.repository !== 'string' ||

        !/^[^/\s]+\/[^/\s]+$/.test(
            context.repository
        ) ||

        !/^\d+$/.test(
            String(context.runId || '')
        ) ||

        !/^[1-9]\d*$/.test(
            String(context.runAttempt || '')
        ) ||

        !/^[a-f0-9]{40}$/i.test(
            context.commitSha || ''
        )
    ) {

        throw new Error(
            'Official publication identity is missing or invalid.'
        );
    }

    if (
        context.executionType === 'RELEASE_TAG' &&

        (
            typeof context.releaseTag !== 'string' ||

            !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
                .test(context.releaseTag) ||

            context.ref !==
                `refs/tags/${context.releaseTag}`
        )
    ) {

        throw new Error(
            'Invalid release-tag execution identity.'
        );
    }

    return context;
}

// ---------- Resolve Publication Identity ----------

function createPublicationIdentity(context) {

    validatePublicationContext(context);

    const repositoryName =
        context.repository.split('/').pop();

    const publicationId =
        context.publicationId ??
        `${repositoryName}-${context.runId}-${context.runAttempt}`;

    if (
        typeof publicationId !== 'string' ||

        !/^[A-Za-z0-9][A-Za-z0-9._-]*$/
            .test(publicationId)
    ) {

        throw new Error(
            'Invalid publication ID.'
        );
    }

    return {

        publicationId,

        repository:
            context.repository,

        runId:
            String(context.runId),

        runAttempt:
            String(context.runAttempt),

        executionType:
            context.executionType,

        commitSha:
            context.commitSha,

        releaseTag:
            context.releaseTag ?? null
    };
}

// ---------- Validate Suite Configuration ----------

function validateSuiteConfiguration(config) {

    if (
        !isObject(config) ||

        !Array.isArray(config.suites)
    ) {

        throw new Error(
            'Invalid reporting suite configuration.'
        );
    }

    const registeredSuites = new Set();

    for (const suite of config.suites) {

        if (
            !isObject(suite) ||

            !SUITE_IDS.includes(suite.id)
        ) {

            throw new Error(
                `Unsupported suite: ${suite?.id}`
            );
        }

        if (registeredSuites.has(suite.id)) {

            throw new Error(
                `Duplicate suite registration: ${suite.id}`
            );
        }

        registeredSuites.add(suite.id);

        // ---------- Expected Runner ----------

        const expectedRunner =
            suite.id === 'reporting-integration'
                ? 'node'
                : 'playwright';

        const expectedReportFile =
            'results.json';

        const expectedReportFormat =
            expectedRunner === 'node'
                ? 'node-test-json'
                : 'playwright-json';

        // ---------- Validate General Configuration ----------

        if (
            suite.runner !== expectedRunner ||

            suite.reportFile !== expectedReportFile ||

            suite.reportFormat !== expectedReportFormat ||

            typeof suite.name !== 'string' ||

            !suite.name.trim() ||

            typeof suite.testDirectory !== 'string' ||

            !Number.isInteger(suite.timeoutMs) ||

            suite.timeoutMs <= 0
        ) {

            throw new Error(
                `Invalid configuration for suite: ${suite.id}`
            );
        }

        // ---------- Validate Test Scope ----------

        const expectedDirectory = {

            'end-to-end':
                'tests/sauce-demo',

            'reporting-integration':
                'tests/reporting-integration',

            'reporting-portal':
                'tests/reporting-portal'

        }[suite.id];

        if (
            suite.testDirectory !== expectedDirectory
        ) {

            throw new Error(
                `Invalid test scope for suite: ${suite.id}`
            );
        }

        // ---------- Validate Playwright Configuration ----------

        if (expectedRunner === 'playwright') {

            const expectedConfig =
                suite.id === 'end-to-end'
                    ? 'playwright.config.js'
                    : 'playwright.dashboard.config.js';

            if (
                suite.configFile !== expectedConfig
            ) {

                throw new Error(
                    `Invalid Playwright configuration for suite: ${suite.id}`
                );
            }
        }

        // ---------- Validate Reporting Portal Configuration ----------

        if (suite.id === 'reporting-portal') {

            if (
                suite.project !== 'dashboard-chromium' ||

                suite.browser !== 'chromium' ||

                typeof suite.requireDataSourceAnnotation !== 'boolean'
            ) {

                throw new Error(
                    'Invalid Reporting Portal execution configuration.'
                );
            }
        }

        // ---------- Validate Raw TAP Evidence Configuration ----------

        if (
            expectedRunner === 'node' &&
            suite.rawReportFile !== 'results.tap'
        ) {

            throw new Error(
                'Invalid raw reporting integration report configuration.'
            );
        }
    }

    // ---------- Validate Required Suites ----------

    if (
        registeredSuites.size !== SUITE_IDS.length
    ) {

        throw new Error(
            'All three official reporting suites must be configured.'
        );
    }

    return config;
}

// ---------- Resolve Suite Configuration ----------

function resolveSuite(config, suiteId) {

    validateSuiteConfiguration(config);

    const suite = config.suites.find(
        item => item.id === suiteId
    );

    if (!suite) {

        throw new Error(
            `Unknown reporting suite: ${suiteId}`
        );
    }

    return suite;
}

// ---------- Resolve Isolated Output Directory ----------

function resolveSuiteOutputDirectory(
    rootDir,
    suiteId
) {

    if (!SUITE_IDS.includes(suiteId)) {

        throw new Error(
            `Unsupported suite output directory: ${suiteId}`
        );
    }

    return path.join(
        rootDir,
        'official-reporting-results',
        'suites',
        suiteId
    );
}

// ---------- Read Playwright Result Metadata ----------

function readPlaywrightMetrics(reportFile) {

    const report = JSON.parse(
        fs.readFileSync(reportFile, 'utf8')
    );

    if (
        !isObject(report) ||

        !Array.isArray(report.suites) ||

        !isObject(report.stats)
    ) {

        throw new Error(
            'Invalid Playwright reporting structure.'
        );
    }

    // Global runner errors or interrupted tests are not ordinary test failures.
    if (report.errors !== undefined &&
        (!Array.isArray(report.errors) || report.errors.length > 0)) {
        throw new Error('Playwright global execution errors are present.');
    }

    function containsInterrupted(suites) {
        return suites.some(suite =>
            (suite.specs ?? []).some(spec =>
                (spec.tests ?? []).some(test =>
                    (test.results ?? []).some(result => result.status === 'interrupted')
                )
            ) || containsInterrupted(suite.suites ?? [])
        );
    }
    if (containsInterrupted(report.suites)) {
        throw new Error('Playwright execution was interrupted.');
    }

    const fields = [
        'expected',
        'unexpected',
        'flaky',
        'skipped'
    ];

    for (const field of fields) {

        if (
            !Number.isInteger(report.stats[field]) ||

            report.stats[field] < 0
        ) {

            throw new Error(
                `Invalid Playwright metric: ${field}`
            );
        }
    }

    const passed = report.stats.expected;
    const failed = report.stats.unexpected;
    const flaky = report.stats.flaky;
    const skipped = report.stats.skipped;

    const executed =
        passed + failed + flaky;

    if (executed === 0) {

        throw new Error(
            'No Playwright tests were executed.'
        );
    }

    return {

        total:
            executed + skipped,

        executed,

        passed,

        failed,

        flaky,

        skipped
    };
}

// ---------- Read Node.js TAP Result Metadata ----------

// Read the summary emitted by the Node.js TAP reporter.
// Validate the complete reporter format against the
// Node.js versions supported by the repository.

function readTapMetrics(reportFile) {

    const content = fs.readFileSync(
        reportFile,
        'utf8'
    );

    function readCount(name) {

        const expression = new RegExp(
            `^# ${name}\\s+(\\d+)\\s*$`,
            'gm'
        );

        const matches = [
            ...content.matchAll(expression)
        ];

        if (matches.length !== 1) {

            throw new Error(
                `Missing or ambiguous TAP metric: ${name}`
            );
        }

        return Number(matches[0][1]);
    }

    const total = readCount('tests');
    const passed = readCount('pass');
    const failed = readCount('fail');
    const cancelled = readCount('cancelled');
    const skipped = readCount('skipped');
    const todo = readCount('todo');

    if (
        passed +
        failed +
        cancelled +
        skipped +
        todo !== total
    ) {

        throw new Error(
            'TAP result counts are inconsistent.'
        );
    }

    if (passed + failed === 0) {

        throw new Error(
            'No completed Node.js tests were recorded.'
        );
    }

    return {

        total,

        executed:
            passed + failed,

        passed,

        failed,

        // Node.js does not provide the same
        // retry-based flaky classification as Playwright.

        flaky: null,

        skipped,

        cancelled,

        todo
    };
}

// ---------- Read Suite Result Metrics ----------

function readSuiteMetrics(suite, reportFile) {

    if (
        suite.reportFormat === 'playwright-json'
    ) {

        return readPlaywrightMetrics(
            reportFile
        );
    }

    if (
        suite.reportFormat === 'node-test-json'
    ) {

        const report =
            readStructuredResults(reportFile);

        return createIntegrationMetrics(
            report
        );
    }

    // Retain compatibility with older TAP consumers.

    if (suite.reportFormat === 'tap') {

        return readTapMetrics(reportFile);
    }

    throw new Error(

        `Unsupported suite report format: ${suite.reportFormat}`
    );
}

// ---------- Determine Suite Status ----------

function determineSuiteStatus({
    exitCode,
    metrics,
    executionError = null,
    cancelled = false
} = {}) {

    if (cancelled) {

        return SUITE_STATUS.CANCELLED;
    }

    if (
        executionError ||

        !metrics ||

        !Number.isInteger(exitCode)
    ) {

        return SUITE_STATUS.ERROR;
    }

    if (metrics.cancelled > 0) {

        return SUITE_STATUS.ERROR;
    }

    if (
        exitCode === 0 &&
        metrics.failed === 0
    ) {

        return SUITE_STATUS.PASSED;
    }

    if (
        exitCode !== 0 &&
        metrics.failed > 0
    ) {

        return SUITE_STATUS.FAILED;
    }

    // Inconsistent exit code and reporting data
    // must not silently pass.

    return SUITE_STATUS.ERROR;
}

// ---------- Create Suite Result ----------

function createSuiteResult({
    context,
    suite,
    status,
    exitCode = null,
    startedAt = null,
    completedAt = null,
    durationMs = null,
    metrics = null,
    error = null,
    reportAvailable = false
}) {

    if (
        !Object.values(SUITE_STATUS)
            .includes(status)
    ) {

        throw new Error(
            `Invalid suite execution status: ${status}`
        );
    }

    if (!SUITE_IDS.includes(suite.id)) {

        throw new Error(
            `Invalid suite identity: ${suite.id}`
        );
    }

    return {

        schemaVersion: '1.0.0',

        ...createPublicationIdentity(context),

        suiteId:
            suite.id,

        suiteName:
            suite.name,

        runner:
            suite.runner,

        status,

        exitCode,

        startedAt,

        completedAt,

        durationMs,

        metrics,

        report: {

            available: reportAvailable,

            format: suite.reportFormat,

            file: suite.reportFile,

            ...(suite.rawReportFile

                ? {
                    rawFile: suite.rawReportFile
                }

                : {}
            )
        },

        error
    };
}

// ---------- Exports ----------

module.exports = {

    SUITE_IDS,

    SUITE_STATUS,

    validatePublicationContext,

    createPublicationIdentity,

    validateSuiteConfiguration,

    resolveSuite,

    resolveSuiteOutputDirectory,

    readPlaywrightMetrics,

    readTapMetrics,

    readSuiteMetrics,

    determineSuiteStatus,

    createSuiteResult
};