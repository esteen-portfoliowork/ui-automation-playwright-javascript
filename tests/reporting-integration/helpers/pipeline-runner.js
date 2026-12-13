// Execute actual reporting generators inside
// an isolated reporting integration workspace.

const fs = require('node:fs');
const path = require('node:path');

const {
    spawnSync
} = require('node:child_process');

const {

    ROOT_DIR,

    GENERATORS

} = require('../config/pipeline.config');

const {

    createWorkspace,

    removeWorkspace

} = require('./workspace');

const {

    runPlaywrightScenario

} = require('./playwright-runner');


// ==================================================
// 1. Create controlled execution context
// ==================================================

function createExecutionEnvironment(
    workspace,
    overrides = {}
) {

    // Inherit only basic operating-system
    // environment variables.
    const env = {};

    for (const key of [

        'PATH',

        'Path',

        'SystemRoot',

        'SYSTEMROOT',

        'WINDIR',

        'COMSPEC',

        'TEMP',

        'TMP',

        'TMPDIR',

        'HOME',

        'USERPROFILE',

        'LANG'

    ]) {

        if (process.env[key] !== undefined) {

            env[key] = process.env[key];

        }

    }

    const eventPath = path.join(
        workspace,
        'integration-event.json'
    );

    fs.writeFileSync(

        eventPath,

        JSON.stringify({

            ref: 'refs/heads/main',

            repository: {

                full_name:
                    'integration/qa-reporting'

            }

        })

    );

    const summaryPath = path.join(

        workspace,

        'workflow-summary.md'

    );

    fs.writeFileSync(
        summaryPath,
        ''
    );

    return {

        ...env,

        NODE_PATH: path.join(
            ROOT_DIR,
            'node_modules'
        ),

        CI: 'true',

        GITHUB_EVENT_NAME: 'push',

        GITHUB_REPOSITORY:
            'integration/qa-reporting',

        GITHUB_RUN_ID: '900001',

        GITHUB_RUN_NUMBER: '101',

        GITHUB_RUN_ATTEMPT: '1',

        GITHUB_REF: 'refs/heads/main',

        GITHUB_REF_NAME: 'main',

        GITHUB_SHA: 'a'.repeat(40),

        GITHUB_WORKSPACE: workspace,

        GITHUB_EVENT_PATH: eventPath,

        GITHUB_STEP_SUMMARY: summaryPath,

        GITHUB_SERVER_URL:
            'https://github.com',

        BROWSER: 'chromium',

        ENVIRONMENT: 'qa',

        EXECUTED_TAG: '@smoke',

        ...overrides

    };

}

// ==================================================
// 2. Create execution metrics environment
// ==================================================

function createExecutionMetricsEnvironment(
    playwrightReport
) {

    const stats = playwrightReport?.stats;

    if (!stats || typeof stats !== 'object') {

        throw new Error(
            'Playwright execution statistics are unavailable.'
        );

    }

    // Validate actual Playwright statistics.
    for (const key of [

        'expected',

        'unexpected',

        'flaky',

        'skipped'

    ]) {

        if (
            !Number.isInteger(stats[key]) ||
            stats[key] < 0
        ) {

            throw new Error(
                `Invalid Playwright execution statistic: ${key}`
            );

        }

    }

    // Extract actual Playwright execution results.
    const passed = stats.expected;

    const failed = stats.unexpected;

    const flaky = stats.flaky;

    const skipped = stats.skipped;

    const total =

        passed +
        failed +
        flaky +
        skipped;

    const executed =

        passed +
        failed +
        flaky;

    // Calculate execution percentages.
    const passRate = total > 0
        ? ((passed + flaky) / total) * 100
        : null;

    const failureRate = total > 0
        ? (failed / total) * 100
        : null;

    const flakyRate = total > 0
        ? (flaky / total) * 100
        : null;

    const skippedRate = total > 0
        ? (skipped / total) * 100
        : null;

    // Convert values to environment variable strings.
    return {

        TOTAL_TESTS: String(total),

        EXECUTED_TESTS: String(executed),

        PASSED_TESTS: String(passed),

        FAILED_TESTS: String(failed),

        FLAKY_TESTS: String(flaky),

        SKIPPED_TESTS: String(skipped),

        PASS_RATE: passRate === null
            ? ''
            : String(passRate),

        FAILURE_RATE: failureRate === null
            ? ''
            : String(failureRate),

        FLAKY_RATE: flakyRate === null
            ? ''
            : String(flakyRate),

        SKIPPED_RATE: skippedRate === null
            ? ''
            : String(skippedRate)

    };

}

// ==================================================
// 2. Execute one reporting generator
// ==================================================

function runGenerator(

    workspace,

    relativeScript,

    env

) {

    const scriptPath = path.join(

        workspace,

        '.github/scripts',

        relativeScript

    );

    if (!fs.existsSync(scriptPath)) {

        throw new Error(

            `Reporting generator not found: ${relativeScript}`

        );

    }

    const result = spawnSync(

        process.execPath,

        [scriptPath],

        {

            cwd: workspace,

            env,

            encoding: 'utf8',

            timeout: 60000,

            maxBuffer: 10 * 1024 * 1024

        }

    );

    if (result.error) {

        throw result.error;

    }

    if (result.status !== 0) {

        throw new Error(

            [

                `Reporting generator failed: ${relativeScript}`,

                `Exit code: ${result.status}`,

                `STDOUT: ${result.stdout}`,

                `STDERR: ${result.stderr}`

            ].join('\n')

        );

    }

    return {

        script: relativeScript,

        exitCode: result.status,

        stdout: result.stdout,

        stderr: result.stderr

    };

}


// ==================================================
// 3. Execute reporting pipeline
// ==================================================

function runPipeline(

    workspace,

    {

        generators = GENERATORS,

        env = createExecutionEnvironment(workspace)

    } = {}

) {

    const results = [];

    for (const generator of generators) {

        results.push(

            runGenerator(

                workspace,

                generator,

                env

            )

        );

    }

    return results;

}


// ==================================================
// 5. Execute complete integration scenario
// ==================================================

function runScenario(

    testContext,

    scenario,

    {

        envOverrides = {},

        generators = GENERATORS

    } = {}

) {

    // Create isolated integration workspace.
    const workspace = createWorkspace();

    // Always remove the workspace after testing.
    testContext.after(() => {

        removeWorkspace(workspace);

    });

    // Execute actual controlled Playwright tests.
    const playwrightReport = runPlaywrightScenario(

        workspace,

        scenario

    );

    // Extract execution metrics from actual results.
    const executionMetricsEnv =
        createExecutionMetricsEnvironment(

            playwrightReport

        );

    // Create execution context with actual metrics.
    const env = createExecutionEnvironment(

        workspace,

        {

            ...executionMetricsEnv,

            ...envOverrides

        }

    );

    // Execute actual reporting generators.
    const generatorResults = runPipeline(

        workspace,

        {

            generators,

            env

        }

    );

    return {

        workspace,

        env,

        playwrightReport,

        generatorResults

    };

}

module.exports = {

    createExecutionEnvironment,

    createExecutionMetricsEnvironment,

    runGenerator,

    runPipeline,

    runScenario

};