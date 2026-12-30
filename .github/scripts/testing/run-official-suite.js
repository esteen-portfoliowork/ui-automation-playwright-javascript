// Execute an Individual Official Reporting Suite

const fs = require('node:fs');
const path = require('node:path');

const {
    pathToFileURL
} = require('node:url');

const {
    spawn
} = require('node:child_process');

const {

    SUITE_STATUS,

    validatePublicationContext,

    createPublicationIdentity,

    resolveSuite,

    resolveSuiteOutputDirectory,

    readSuiteMetrics,

    determineSuiteStatus,

    createSuiteResult

} = require('../core/suite-execution');

const {

    readStructuredResults,

    determineIntegrationStatus

} = require(
    '../core/reporting-integration-results'
);

// ---------- Individual Test Result Utilities ----------

const {

    writeIndividualTestResults

} = require(
    '../reporting/individual-test-results'
);

const {

    readPlaywrightIndividualResults

} = require(
    '../reporting/playwright-individual-results'
);

const {

    extractNodeTests

} = require(
    '../reporting/node-individual-results'
);

// ---------- Repository Paths ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const CONFIG_PATH = path.join(
    ROOT_DIR,
    '.github/config/reporting-suites.json'
);

const CONTEXT_PATH = path.join(
    ROOT_DIR,
    'official-reporting-results/execution-context.json'
);

// ---------- Read JSON ----------

function readJson(file) {

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

// ---------- Discover Node.js Integration Tests ----------

function discoverIntegrationTests(directory) {

    const files = [];

    function walk(currentDirectory) {

        for (
            const entry of fs.readdirSync(
                currentDirectory,
                {
                    withFileTypes: true
                }
            )
        ) {

            const absolutePath = path.join(
                currentDirectory,
                entry.name
            );

            if (entry.isSymbolicLink()) {

                continue;
            }

            if (entry.isDirectory()) {

                if (
                    ['node_modules', 'fixtures', 'helpers']
                        .includes(entry.name)
                ) {

                    continue;
                }

                walk(absolutePath);

                continue;
            }

            if (
                entry.isFile() &&

                /\.test\.(js|cjs|mjs)$/
                    .test(entry.name)
            ) {

                files.push(absolutePath);
            }
        }
    }

    walk(directory);

    if (files.length === 0) {

        throw new Error(
            'No reporting integration test files were discovered.'
        );
    }

    return files.sort();
}

// ---------- Build Suite Command ----------

function buildSuiteCommand({
    rootDir,
    suite,
    context,
    outputDirectory
}) {

    const env = {
        ...process.env
    };

    delete env.NODE_TEST_CONTEXT;

    // ---------- Node.js Reporting Integration ----------

    if (suite.runner === 'node') {

        const files =
            discoverIntegrationTests(

                path.join(

                    rootDir,

                    suite.testDirectory
                )
            );

        const reporterPath = path.join(

            rootDir,

            '.github/scripts/reporters/node-test-json-reporter.cjs'
        );

        const reporterUrl =
            pathToFileURL(reporterPath).href;

        const rawReportPath = path.join(

            outputDirectory,

            suite.rawReportFile
        );

        const structuredReportPath = path.join(

            outputDirectory,

            suite.reportFile
        );

        return {

            command:
                process.execPath,

            args: [

                '--test',

                '--test-concurrency=1',

                '--test-reporter=tap',

                `--test-reporter-destination=${rawReportPath}`,

                `--test-reporter=${reporterUrl}`,

                `--test-reporter-destination=${structuredReportPath}`,

                '--test-reporter=spec',

                '--test-reporter-destination=stdout',

                ...files
            ],

            env
        };
    }

    // ---------- Playwright Suites ----------

    const cliPath = require.resolve(
        '@playwright/test/cli'
    );

    env.QA_TEST_OUTPUT_DIR = path.join(
        outputDirectory,
        'test-results'
    );

    env.QA_HTML_REPORT_DIR = path.join(
        outputDirectory,
        'playwright-report'
    );

    env.QA_JSON_REPORT_FILE = path.join(
        outputDirectory,
        suite.reportFile
    );

    env.QA_ALLURE_RESULTS_DIR = path.join(
        outputDirectory,
        'allure-results'
    );

    const settings =
        context.executionSettings;

    const args = [

        cliPath,

        'test',

        suite.testDirectory,

        `--config=${suite.configFile}`,

        `--workers=${settings.workers}`,

        `--retries=${settings.retries}`
    ];

    // Application and portal configurations
    // can use different project names.

    if (suite.id === 'end-to-end') {

        args.push(
            `--project=${settings.browser}`
        );

        args.push(
            '--grep-invert',
            settings.excludedTag
        );

        env.TEST_ENV =
            settings.environment;
    }

    // ---------- Reporting Portal Project ----------

    if (suite.id === 'reporting-portal') {

        args.push(
            `--project=${suite.project}`
        );
    }

    return {

        command:
            process.execPath,

        args,

        env
    };
}

// ---------- Execute Test Process ----------

function executeProcess({
    command,
    args,
    cwd,
    env,
    logFile,
    tapFile,
    timeoutMs
}) {

    return new Promise(resolve => {

        const logStream = fs.createWriteStream(
            logFile,
            {
                flags: 'w'
            }
        );

        const tapStream = tapFile
            ? fs.createWriteStream(
                tapFile,
                {
                    flags: 'w'
                }
            )
            : null;

        let executionError = null;

        const child = spawn(
            command,
            args,
            {
                cwd,
                env,
                windowsHide: true,
                stdio: [
                    'ignore',
                    'pipe',
                    'pipe'
                ]
            }
        );

        const timer = setTimeout(() => {

            executionError =
                'Suite execution timed out.';

            child.kill('SIGKILL');

        }, timeoutMs);

        child.stdout.on('data', chunk => {

            process.stdout.write(chunk);

            logStream.write(chunk);

            if (tapStream) {

                tapStream.write(chunk);
            }
        });

        child.stderr.on('data', chunk => {

            process.stderr.write(chunk);

            logStream.write(chunk);
        });

        child.on('error', error => {

            executionError = error.message;
        });

        logStream.on('error', error => {

            executionError =
                `Execution log error: ${error.message}`;

            child.kill();
        });

        if (tapStream) {

            tapStream.on('error', error => {

                executionError =
                    `TAP report error: ${error.message}`;

                child.kill();
            });
        }

        child.on('close', (exitCode, signal) => {

            clearTimeout(timer);

            if (
                signal &&
                !executionError
            ) {

                executionError =
                    `Suite terminated by ${signal}.`;
            }

            const finish = () => {

                resolve({

                    exitCode,

                    executionError
                });
            };

            logStream.end(() => {

                if (tapStream) {

                    tapStream.end(finish);

                } else {

                    finish();
                }
            });
        });
    });
}

// ---------- Verify Current Workflow Identity ----------

function verifyWorkflowIdentity(context) {

    if (
        process.env.GITHUB_ACTIONS !== 'true'
    ) {

        throw new Error(
            'Official suite execution must run inside GitHub Actions.'
        );
    }

    const expected = {

        repository:
            process.env.GITHUB_REPOSITORY,

        runId:
            process.env.GITHUB_RUN_ID,

        runAttempt:
            process.env.GITHUB_RUN_ATTEMPT
    };

    for (
        const [field, value]
        of Object.entries(expected)
    ) {

        if (
            !value ||

            String(context[field]) !== value
        ) {

            throw new Error(
                `Official execution identity mismatch: ${field}`
            );
        }
    }
}

// ---------- Individual Result Execution Identity ----------

function createIndividualResultIdentity(context) {

    return createPublicationIdentity(
        context
    );
}

// ---------- Individual Result Count Reconciliation ----------

function validateIndividualResultCounts({
    tests,
    metrics,
    runner
}) {

    if (

        !Array.isArray(tests) ||

        !metrics ||

        typeof metrics !== 'object' ||

        Array.isArray(metrics)
    ) {

        throw new Error(
            'Individual result reconciliation data is unavailable.'
        );
    }

    // ---------- Supported Runner Statuses ----------

    const runnerStatuses = {

        PLAYWRIGHT: [
            'PASSED',
            'FAILED',
            'FLAKY',
            'SKIPPED'
        ],

        NODE_TEST: [
            'PASSED',
            'FAILED',
            'SKIPPED',
            'CANCELLED',
            'TODO'
        ]
    };

    if (!Object.hasOwn(runnerStatuses, runner)) {

        throw new Error(
            `Unsupported individual result runner: ${runner}`
        );
    }

    // ---------- Initialize Counts ----------

    const counts = {

        total: tests.length,

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0
    };

    // ---------- Count Individual Results ----------

    for (const test of tests) {

        if (

            !test ||

            typeof test.status !== 'string' ||

            !runnerStatuses[runner].includes(
                test.status
            )
        ) {

            throw new Error(
                'Unsupported individual test status.'
            );
        }

        const key =
            test.status.toLowerCase();

        counts[key]++;
    }

    // ---------- Required Metrics ----------

    const requiredFields = [

        'total',

        'passed',

        'failed',

        'skipped'
    ];

    if (runner === 'PLAYWRIGHT') {

        requiredFields.push(
            'flaky'
        );

    } else {

        requiredFields.push(

            'cancelled',

            'todo'
        );
    }

    // ---------- Reconcile Official Counts ----------

    for (const field of requiredFields) {

        if (

            !Number.isSafeInteger(
                metrics[field]
            ) ||

            metrics[field] < 0 ||

            counts[field] !== metrics[field]
        ) {

            throw new Error(

                `Individual result count mismatch: ${field}. ` +

                `Expected ${metrics[field]}, ` +

                `received ${counts[field]}.`
            );
        }
    }

    return true;
}

// ---------- Run Individual Suite ----------

async function runOfficialSuite(suiteId) {

    const context = readJson(
        CONTEXT_PATH
    );

    validatePublicationContext(context);

    verifyWorkflowIdentity(context);

    const config = readJson(
        CONFIG_PATH
    );

    const suite = resolveSuite(
        config,
        suiteId
    );

    const outputDirectory =
        resolveSuiteOutputDirectory(
            ROOT_DIR,
            suiteId
        );

    // Reject reuse of existing suite execution output.
    // Each suite must execute once in a fresh workspace.

    if (fs.existsSync(outputDirectory)) {

        throw new Error(
            `Suite output already exists: ${suiteId}`
        );
    }

    fs.mkdirSync(
        outputDirectory,
        {
            recursive: true
        }
    );

    const resultFile = path.join(
        outputDirectory,
        'suite-result.json'
    );

    const reportFile = path.join(
        outputDirectory,
        suite.reportFile
    );

    const logFile = path.join(
        outputDirectory,
        'execution.log'
    );

    const startedAt =
        new Date().toISOString();

    const startedMs = Date.now();

    let exitCode = null;

    let metrics = null;

    let error = null;

    let status = SUITE_STATUS.ERROR;

    let reportAvailable = false;

    // ---------- Individual Test Result State ----------

    let individualTests = null;

    let individualRunner = null;

    try {

        const command = buildSuiteCommand({

            rootDir: ROOT_DIR,

            suite,

            context,

            outputDirectory
        });

        console.log(
            `\nExecuting official suite: ${suite.name}`
        );

        console.log(
            `Output directory: ${outputDirectory}\n`
        );

        const execution = await executeProcess({

            ...command,

            cwd: ROOT_DIR,

            logFile,

            tapFile: null,

            timeoutMs:
                suite.timeoutMs
        });

        exitCode =
            execution.exitCode;

        error =
            execution.executionError;

        if (fs.existsSync(reportFile)) {

            metrics = readSuiteMetrics(
                suite,
                reportFile
            );

            reportAvailable = true;

        } else {

            throw new Error(
                `Required suite report is missing: ${reportFile}`
            );
        }

        // ---------- Suite-Specific Status Classification ----------

        if (suite.runner === 'node') {

            const structuredReport =
                readStructuredResults(
                    reportFile
                );

            status =
                determineIntegrationStatus({

                    exitCode,

                    report: structuredReport,

                    executionError: error
                });

            if (

                status === SUITE_STATUS.ERROR &&

                !error
            ) {

                error =

                    structuredReport.executionErrors.length > 0

                        ? 'Reporting Integration execution errors were detected.'

                        : 'Reporting Integration execution and result status are inconsistent.';
            }

            // ---------- Individual Node.js Results ----------

            if (

                status === SUITE_STATUS.PASSED ||

                status === SUITE_STATUS.FAILED
            ) {

                individualRunner =
                    'NODE_TEST';

                individualTests =
                    extractNodeTests(
                        structuredReport.tests
                    );
            }

        } else {

            // ---------- Playwright Status Classification ----------

            status = determineSuiteStatus({

                exitCode,

                metrics,

                executionError: error
            });

            // ---------- Individual Playwright Results ----------

            if (

                status === SUITE_STATUS.PASSED ||

                status === SUITE_STATUS.FAILED
            ) {

                individualRunner =
                    'PLAYWRIGHT';

                individualTests =
                    readPlaywrightIndividualResults(
                        reportFile
                    );
            }
        }

        if (
            status === SUITE_STATUS.ERROR &&
            !error
        ) {

            error =
                'Suite process and reporting results are inconsistent.';
        }

        // ---------- Generate Individual Test Results ----------

        if (

            status === SUITE_STATUS.PASSED ||

            status === SUITE_STATUS.FAILED
        ) {

            if (

                !individualRunner ||

                !Array.isArray(individualTests)
            ) {

                throw new Error(
                    'Required individual test results are unavailable.'
                );
            }

            // ---------- Reconcile Official Suite Metrics ----------

            validateIndividualResultCounts({

                tests: individualTests,

                metrics,

                runner: individualRunner
            });

            // ---------- Generate Normalized Artifact ----------

            writeIndividualTestResults({

                suiteDirectory:
                    outputDirectory,

                suiteId:
                    suite.id,

                runner:
                    individualRunner,

                identity:
                    createIndividualResultIdentity(context),

                tests:
                    individualTests
            });
        }

    } catch (executionError) {

        status = SUITE_STATUS.ERROR;

        error = error
            ? `${error}; ${executionError.message}`
            : executionError.message;
    }

    const result = createSuiteResult({

        context,

        suite,

        status,

        exitCode,

        startedAt,

        completedAt:
            new Date().toISOString(),

        durationMs:
            Date.now() - startedMs,

        metrics,

        error,

        reportAvailable
    });

    fs.writeFileSync(

        resultFile,

        JSON.stringify(
            result,
            null,
            2
        ) + '\n',

        'utf8'
    );

    console.log(
        '\n=========================================='
    );

    console.log(
        `Suite: ${suite.name}`
    );

    console.log(
        `Status: ${result.status}`
    );

    console.log(
        `Publication ID: ${result.publicationId}`
    );

    console.log(
        `Results: ${resultFile}`
    );

    if (result.error) {

        console.error(
            result.error
        );
    }

    console.log(
        '=========================================='
    );

    return result;
}

// ---------- CLI Execution ----------

if (require.main === module) {

    runOfficialSuite(
        process.argv[2]
    ).then(result => {

        process.exitCode =
            result.status === SUITE_STATUS.PASSED
                ? 0
                : 1;

    }).catch(error => {

        console.error(
            `Official suite execution failed: ${error.message}`
        );

        process.exitCode = 1;
    });
}

// ---------- Exports ----------

module.exports = {

    discoverIntegrationTests,

    buildSuiteCommand,

    executeProcess,

    verifyWorkflowIdentity,

    createIndividualResultIdentity,

    validateIndividualResultCounts,

    runOfficialSuite
};