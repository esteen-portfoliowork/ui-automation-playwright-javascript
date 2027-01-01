// Dedicated Test Suite Result Views Fixtures

const {
    createMultiSuiteData
} = require('./multi-suite-dashboard');

// ---------- Test Execution Identity ----------

function createIdentity(dashboard) {

    const execution = dashboard.execution;

    const repository =
        execution.repository ??
        'example/qa-framework';

    const runId =
        String(execution.runId);

    const runAttempt =
        String(execution.runAttempt);

    const repositoryName =
        repository.split('/').pop();

    return {

        publicationId:
            execution.publicationId ??
            `${repositoryName}-${runId}-${runAttempt}`,

        repository,

        runId,

        runAttempt,

        commitSha:
            execution.commitSha,

        executionType:
            execution.executionType,

        releaseTag:

            execution.executionType === 'RELEASE_TAG'

                ? execution.releaseTag ??
                    dashboard.version.value

                : null

    };
}

// ---------- Individual Test Result ----------

function createTest(
    resultId,
    testCaseIds,
    title,
    module,
    status,
    durationMs = 1000
) {

    return {

        resultId,

        testCaseId:
            testCaseIds[0] ?? null,

        testCaseIds,

        title,

        module,

        status,

        durationMs,

        failureClassification:
            status === 'FAILED'
                ? 'TEST_FAILURE'
                : null
    };
}

// ---------- Suite Metrics ----------

function createMetrics(tests, runner) {

    const counts = {

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0
    };

    for (const test of tests) {

        counts[test.status.toLowerCase()]++;
    }

    return {

        total: tests.length,

        passed: counts.passed,

        failed: counts.failed,

        skipped: counts.skipped,

        flaky:
            runner === 'playwright'
                ? counts.flaky
                : null,

        cancelled:
            runner === 'node:test'
                ? counts.cancelled
                : null,

        todo:
            runner === 'node:test'
                ? counts.todo
                : null,

        passRate:

            tests.length > 0

                ? Number((

                    (counts.passed + counts.flaky) /
                    tests.length * 100

                ).toFixed(2))

                : null
    };
}

// ---------- Suite Result Fixture ----------

function createSuite(suiteId, runner, tests) {

    const metrics = createMetrics(tests, runner);

    return {

        suiteId,

        runner,

        available: true,

        status:

            metrics.failed > 0 ||
            metrics.cancelled > 0

                ? 'FAILED'

                : 'PASSED',

        metrics,

        tests,

        reportUrl:
            `reports/${suiteId}/index.html`
    };
}

// ---------- End-to-End Results ----------

function createEndToEndSuite() {

    return createSuite(

        'end-to-end',

        'playwright',

        [

            createTest(
                'end-to-end-1',
                ['SD-001'],
                'Login with valid credentials',
                'Authentication',
                'PASSED',
                1200
            ),

            createTest(
                'end-to-end-2',
                ['SD-002'],
                'Validate invalid credentials',
                'Authentication',
                'FAILED',
                2100
            ),

            createTest(
                'end-to-end-3',
                ['SD-007', 'SD-008'],
                'Validate inventory information',
                'Inventory',
                'PASSED',
                1500
            ),

            createTest(
                'end-to-end-4',
                ['SD-009'],
                'Validate inventory filtering',
                'Inventory',
                'FLAKY',
                3200
            ),

            createTest(
                'end-to-end-5',
                [],
                'Test case 5',
                'Unclassified',
                'SKIPPED',
                null
            )
        ]
    );
}

// ---------- Reporting Integration Results ----------

function createIntegrationSuite() {

    return createSuite(

        'reporting-integration',

        'node:test',

        [

            createTest(
                'reporting-integration-1',
                ['AI-001'],
                'Validate reporting availability',
                'Reporting Availability',
                'PASSED',
                120
            ),

            createTest(
                'reporting-integration-2',
                ['AI-002'],
                'Validate unavailable reporting',
                'Reporting Availability',
                'FAILED',
                250
            ),

            createTest(
                'reporting-integration-3',
                ['QI-001'],
                'Validate quality intelligence',
                'Quality Intelligence',
                'PASSED',
                180
            ),

            createTest(
                'reporting-integration-4',
                ['QI-002'],
                'Validate quality metrics',
                'Quality Intelligence',
                'TODO',
                null
            )
        ]
    );
}

// ---------- Reporting Portal Results ----------

function createPortalSuite() {

    return createSuite(

        'reporting-portal',

        'playwright',

        [

            createTest(
                'reporting-portal-1',
                ['RPD-001'],
                'Displays unavailable portal results',
                'Portal Regression',
                'PASSED',
                500
            ),

            createTest(
                'reporting-portal-2',
                ['MSP-001'],
                'Displays overall execution summary',
                'Multi-Suite Dashboard',
                'PASSED',
                800
            ),

            createTest(
                'reporting-portal-3',
                ['MSP-002'],
                'Displays independent suite metrics',
                'Multi-Suite Dashboard',
                'PASSED',
                900
            )
        ]
    );
}

// ---------- Complete Dedicated Results Fixture ----------

function createSuiteResultViewsData(identity) {

    return {

        schemaVersion: '1.0.0',

        available: true,

        identity: { ...identity },

        suites: [

            createEndToEndSuite(),

            createIntegrationSuite(),

            createPortalSuite()
        ]
    };
}

// ---------- Synchronize Official Dashboard Evidence ----------

function synchronizeDashboardEvidence(
    dashboard,
    results
) {

    const identity = results.identity;

    // ---------- Official Execution Identity ----------

    dashboard.execution = {

        ...dashboard.execution,

        ...identity

    };

    // ---------- Individual Suite Summaries ----------

    for (const dedicatedSuite of results.suites) {

        const summary = dashboard.suites.find(

            suite =>
                suite.suiteId === dedicatedSuite.suiteId

        );

        if (!summary) {

            throw new Error(

                `Missing dashboard fixture suite: ${dedicatedSuite.suiteId}`

            );

        }

        const metrics = dedicatedSuite.metrics;

        summary.execution = {

            ...summary.execution,

            ...identity

        };

        summary.available =
            dedicatedSuite.available;

        summary.status =
            dedicatedSuite.status;

        summary.runner =
            dedicatedSuite.runner;

        summary.metrics = {

            ...summary.metrics,

            ...metrics,

            executed:

                metrics.passed +

                metrics.failed +

                (metrics.flaky ?? 0)

        };

    }

    // ---------- Overall Metrics ----------

    const totals = {

        total: 0,

        executed: 0,

        passed: 0,

        failed: 0,

        skipped: 0,

        playwrightFlaky: 0,

        nodeCancelled: 0,

        nodeTodo: 0

    };

    for (const suite of dashboard.suites) {

        const metrics = suite.metrics;

        totals.total += metrics.total;

        totals.executed += metrics.executed;

        totals.passed += metrics.passed;

        totals.failed += metrics.failed;

        totals.skipped += metrics.skipped;

        totals.playwrightFlaky +=
            metrics.flaky ?? 0;

        totals.nodeCancelled +=
            metrics.cancelled ?? 0;

        totals.nodeTodo +=
            metrics.todo ?? 0;

    }

    const passRate = totals.total > 0

        ? Number((

            (
                totals.passed +
                totals.playwrightFlaky
            ) /

            totals.total * 100

        ).toFixed(2))

        : null;

    // ---------- Synchronized Overall Metrics ----------

    const overallStatus =

        dashboard.suites.some(

            suite => suite.status === 'FAILED'

        )

            ? 'FAILED'

            : 'PASSED';

    const successful =

        totals.passed +

        totals.playwrightFlaky;

    dashboard.overall = {

        ...dashboard.overall,

        available: true,

        availableSuites:
            dashboard.suites.length,

        status: overallStatus,

        ...totals,

        successful,

        passRate,

        metrics: {

            ...dashboard.overall?.metrics,

            ...totals,

            successful,

            passRate
        }
    };

    return dashboard;

}

/// ---------- Paired Official Reporting Fixtures ----------

function createSuiteResultViewsFixture() {

    const dashboard =
        structuredClone(createMultiSuiteData());

    const identity =
        createIdentity(dashboard);

    const results =
        createSuiteResultViewsData(identity);

    synchronizeDashboardEvidence(

        dashboard,

        results

    );

    return {

        dashboard,

        results

    };
}

/// ---------- Exports ----------

module.exports = {

    createIdentity,

    createTest,

    createMetrics,

    createSuite,

    createSuiteResultViewsData,

    synchronizeDashboardEvidence,

    createSuiteResultViewsFixture

};