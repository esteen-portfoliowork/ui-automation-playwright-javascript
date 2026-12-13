// Generate actual Playwright JSON results
// without accessing external applications.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const {
    spawnSync
} = require('node:child_process');


// ==================================================
// 1. Build controlled Playwright tests
// ==================================================

function createTestSource(scenario) {

    const playwrightPath =
        require.resolve('@playwright/test');

    const source = [

        `const { test, expect } = require(${JSON.stringify(playwrightPath)});`,

        '',

        `test.describe('Reporting Integration @smoke', () => {`

    ];

    // Successful tests.
    for (
        let index = 1;
        index <= scenario.passed;
        index++
    ) {

        source.push(`

    test('Passed Test ${index} @smoke', () => {

        expect(true).toBe(true);

    });

        `);

    }

    // Failed tests.
    for (
        let index = 1;
        index <= scenario.failed;
        index++
    ) {

        source.push(`

    test('Failed Test ${index} @smoke', () => {

        expect(false).toBe(true);

    });

        `);

    }

    // Flaky tests: fail initially,
    // then pass during retry.
    for (
        let index = 1;
        index <= scenario.flaky;
        index++
    ) {

        source.push(`

    test('Flaky Test ${index} @smoke', ({}, testInfo) => {

        expect(testInfo.retry).toBeGreaterThan(0);

    });

        `);

    }

    // Skipped tests.
    for (
        let index = 1;
        index <= scenario.skipped;
        index++
    ) {

        source.push(`

    test.skip('Skipped Test ${index} @smoke', () => {});

        `);

    }

    source.push('});');

    return source.join('\n');

}


// ==================================================
// 2. Create isolated Playwright configuration
// ==================================================

function createPlaywrightConfig(workspace) {

    const configPath = path.join(
        workspace,
        'playwright.integration.config.cjs'
    );

    const config = {

        testDir: './tests/sauce-demo',

        testMatch: '**/*.spec.js',

        retries: 1,

        workers: 1,

        fullyParallel: false,

        forbidOnly: true,

        maxFailures: 0,

        reporter: [

            [
                'json',
                {
                    outputFile:
                        'playwright-report/results.json'
                }
            ]

        ],

        outputDir: './test-results',

        projects: [

            {
                name: 'chromium'
            }

        ]

    };

    fs.writeFileSync(
        configPath,
        `module.exports = ${JSON.stringify(config, null, 4)};\n`
    );

    return configPath;

}


// ==================================================
// 3. Execute controlled tests
// ==================================================

function runPlaywrightScenario(
    workspace,
    scenario
) {

    const testDirectory = path.join(

        workspace,

        'tests/sauce-demo/integration'

    );

    fs.mkdirSync(

        testDirectory,

        { recursive: true }

    );

    fs.writeFileSync(

        path.join(
            testDirectory,
            'reporting.spec.js'
        ),

        createTestSource(scenario)

    );

    const configPath =
        createPlaywrightConfig(workspace);

    const cliPath = path.join(

        path.dirname(
            require.resolve(
                '@playwright/test/package.json'
            )
        ),

        'cli.js'

    );

    const result = spawnSync(

        process.execPath,

        [
            cliPath,

            'test',

            '--config',

            configPath
        ],

        {

            cwd: workspace,

            encoding: 'utf8',

            timeout: 120000

        }

    );

    if (result.error) {

        throw result.error;

    }

    assert.equal(

        result.status,

        scenario.expectedExitCode,

        `Unexpected Playwright exit code.\n${result.stdout}\n${result.stderr}`

    );

    const resultsPath = path.join(

        workspace,

        'playwright-report/results.json'

    );

    assert.ok(

        fs.existsSync(resultsPath),

        'Playwright JSON results were not generated.'

    );

    const report = JSON.parse(

        fs.readFileSync(
            resultsPath,
            'utf8'
        )

    );

    // Verify that Playwright actually produced
    // the intended execution outcomes.

    assert.equal(
        report.stats.expected,
        scenario.passed
    );

    assert.equal(
        report.stats.unexpected,
        scenario.failed
    );

    assert.equal(
        report.stats.flaky,
        scenario.flaky
    );

    assert.equal(
        report.stats.skipped,
        scenario.skipped
    );

    return report;

}


module.exports = {

    runPlaywrightScenario

};