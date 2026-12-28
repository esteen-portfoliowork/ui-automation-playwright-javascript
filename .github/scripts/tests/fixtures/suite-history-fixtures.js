// Shared Historical Suite Test Fixtures

const REPOSITORY = 'example/qa-framework';

function createConfiguration(overrides = {}) {

    return {

        runner: 'playwright',

        browser: 'chromium',

        environment: 'qa',

        project: 'chromium',

        executionMode: 'headless',

        workers: 2,

        retries: 1,

        nodeVersion: null,

        dataSource: null,

        fixtureBased: null,

        ...overrides
    };
}

function createHistoricalRecord({

    runId = '100',

    suiteId = 'end-to-end',

    repository = REPOSITORY,

    executionType = 'SCHEDULED',

    releaseTag = null,

    generatedAt = '2026-12-01T00:00:00.000Z',

    configuration = {},

    flaky = 0,

    failed = 0

} = {}) {

    const total = 14;

    const passed = total - flaky - failed;

    const rate = value =>
        Number((value / total * 100).toFixed(2));

    return {

        schemaVersion: '1.0.0',

        suiteId,

        publicationId:
            `qa-framework-${runId}-1`,

        repository,

        runId,

        runAttempt: '1',

        commitSha: 'a'.repeat(40),

        executionType,

        releaseTag,

        status: failed === 0
            ? 'PASSED'
            : 'FAILED',

        configuration:
            createConfiguration(configuration),

        metrics: {

            total,

            executed: total,

            passed,

            failed,

            flaky,

            skipped: 0,

            cancelled: null,

            todo: null,

            ordinaryFailed: null,

            executionErrorCount: null,

            passRate: rate(passed + flaky),

            failureRate: rate(failed),

            flakyRate: rate(flaky),

            skippedRate: 0,

            durationMs: 10000
        },

        generatedAt
    };
}

function createCurrentExecution(overrides = {}) {

    return {

        suiteId: 'end-to-end',

        repository: REPOSITORY,

        runId: '999',

        generatedAt:
            '2026-12-28T00:00:00.000Z',

        configuration:
            createConfiguration(),

        ...overrides
    };
}

function createPlaywrightResults({

    browser = 'chromium',

    workers = 2,

    retries = 1,

    startTime = '2026-12-28T00:00:00.000Z'

} = {}) {

    return {

        config: {

            workers,

            projects: [

                {

                    name: browser,

                    retries
                }
            ]
        },

        stats: {

            startTime
        }
    };
}

function createExecutionEnvironment(overrides = {}) {

    return {

        GITHUB_REPOSITORY: REPOSITORY,

        GITHUB_RUN_ID: '999',

        BROWSER: 'chromium',

        TEST_ENV: 'qa',

        EXECUTION_MODE: 'headless',

        ...overrides
    };
}

module.exports = {

    REPOSITORY,

    createConfiguration,

    createHistoricalRecord,

    createCurrentExecution,

    createPlaywrightResults,

    createExecutionEnvironment
};