// Centralized Local Unit Test Runner

// ---------- Imports ----------

const fs = require('node:fs');
const path = require('node:path');

const {
    spawnSync
} = require('node:child_process');

const UNIT_TEST_CONFIG = require(
    './unit-test-config'
);

// ---------- Repository Root ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

// ---------- Normalize Relative Path ----------

function normalizeRelativePath(filePath) {
    return filePath.replace(/\\/g, '/');
}

// ---------- Validate Unit Test Path ----------

function validateUnitTestPath(
    rootDir,
    relativePath,
    config = UNIT_TEST_CONFIG
) {
    if (
        typeof relativePath !== 'string' ||
        relativePath.trim() === '' ||
        path.isAbsolute(relativePath) ||
        path.win32.isAbsolute(relativePath)
    ) {
        throw new Error(
            `Invalid unit test path: ${relativePath}`
        );
    }

    const normalizedPath =
        normalizeRelativePath(relativePath);

    const parts = normalizedPath.split('/');

    // Reject traversal and ambiguous path segments.

    if (
        parts.some(part =>
            part === '..' ||
            part === '.' ||
            part === ''
        )
    ) {
        throw new Error(
            `Unsafe unit test path: ${relativePath}`
        );
    }

    // Unit tests must be inside framework scripts.

    if (
        !normalizedPath.startsWith(
            '.github/scripts/'
        )
    ) {
        throw new Error(
            `Unit test is outside the approved framework directory: ${relativePath}`
        );
    }

    // Reject excluded test directories.

    const excludedDirectories = new Set(
        config.EXCLUDED_TEST_DIRECTORIES.map(
            directory =>
                directory.toLowerCase()
        )
    );

    // Skip the approved .github/scripts prefix.
    // .github/scripts/tests is allowed.

    const nestedDirectories = parts.slice(
        2,
        -1
    );

    const excludedDirectory =
        nestedDirectories.find(
            directory =>
                directory !== 'tests' &&
                excludedDirectories.has(
                    directory.toLowerCase()
                )
        );

    if (excludedDirectory) {
        throw new Error(
            `Excluded test directory: ${relativePath}`
        );
    }

    
    // Reject integration and browser test files.

    if (
        nestedDirectories.some(directory =>
            /(^|[-_.])integration([-_.]|$)/i.test(directory)
        ) ||

        /\.integration(?:\.test)?\.[cm]?js$/i
            .test(normalizedPath) ||

        /\.spec\.[cm]?js$/i
            .test(normalizedPath)
    ) {
        throw new Error(
            `Integration or browser test is not allowed: ${relativePath}`
        );
    }

    // Allow only supported unit test filenames.

    if (
        !/\.test\.(js|cjs|mjs)$/.test(
            normalizedPath
        )
    ) {
        throw new Error(
            `Unsupported unit test filename: ${relativePath}`
        );
    }

    const absolutePath = path.resolve(
        rootDir,
        normalizedPath
    );

    const relative = path.relative(
        rootDir,
        absolutePath
    );

    if (
        relative === '' ||
        relative === '..' ||
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative)
    ) {
        throw new Error(
            `Unit test is outside the repository: ${relativePath}`
        );
    }

    // Confirm the test file and its parent paths
    // exist without traversing symbolic links.

    let currentPath = rootDir;

    for (const part of parts) {

        currentPath = path.join(
            currentPath,
            part
        );

        let stats;

        try {
            stats = fs.lstatSync(currentPath);
        } catch (error) {
            if (error.code === 'ENOENT') {
                throw new Error(
                    `Approved unit test file is missing: ${relativePath}`
                );
            }

            throw error;
        }

        if (stats.isSymbolicLink()) {
            throw new Error(
                `Symbolic links are not allowed in unit test paths: ${relativePath}`
            );
        }
    }

    if (!fs.statSync(absolutePath).isFile()) {
        throw new Error(
            `Approved unit test path is not a file: ${relativePath}`
        );
    }

    return {
        relativePath: normalizedPath,
        absolutePath
    };
}

// ---------- Prepare Approved Unit Tests ----------

function prepareUnitTests(
    rootDir,
    config = UNIT_TEST_CONFIG
) {
    const tests = [];
    const registeredFiles = new Set();

    for (const suite of config.UNIT_TEST_SUITES) {

        if (
            typeof suite.name !== 'string' ||
            !suite.name.trim() ||
            !Array.isArray(suite.files) ||
            suite.files.length === 0
        ) {
            throw new Error(
                'Invalid unit test suite configuration.'
            );
        }

        for (const file of suite.files) {

            const validatedPath =
                validateUnitTestPath(
                    rootDir,
                    file,
                    config
                );

            const uniquePath =
                process.platform === 'win32'
                    ? validatedPath.relativePath.toLowerCase()
                    : validatedPath.relativePath;

            if (registeredFiles.has(uniquePath)) {
                throw new Error(
                    `Duplicate approved unit test: ${file}`
                );
            }

            registeredFiles.add(uniquePath);

            tests.push({
                suite: suite.name,
                file: validatedPath.relativePath,
                absolutePath: validatedPath.absolutePath
            });
        }
    }

    if (tests.length === 0) {
        throw new Error(
            'No approved unit test files are configured.'
        );
    }

    return tests;
}

// ---------- Test File Timeout Overrides ----------

const TEST_FILE_TIMEOUTS = {

    '.github/scripts/tests/cleanup-generated-reports.test.js':
        300_000
};

// ---------- Execute Individual Unit Test File ----------

function executeUnitTest({
    rootDir,
    testFile,
    timeoutMs
}) {

    // ---------- Resolve Test File Timeout ----------

    const normalizedTestFile =
        testFile.file.replace(/\\/g, '/');

    const effectiveTimeoutMs =
        TEST_FILE_TIMEOUTS[normalizedTestFile] ??
        timeoutMs;

    const startedAt = Date.now();

    console.log(
        '\n------------------------------------------'
    );

    console.log(
        `[SUITE] ${testFile.suite}`
    );

    console.log(
        `[RUNNING] ${testFile.file}`
    );

    console.log(
        `[TIMEOUT] ${effectiveTimeoutMs / 1000}s`
    );

    console.log(
        '------------------------------------------'
    );

    const env = { ...process.env };

    delete env.NODE_TEST_CONTEXT;

    const result = spawnSync(
        process.execPath,
        [
            '--test',
            '--test-reporter=spec',
            '--test-concurrency=1',
            testFile.absolutePath
        ],
        {
            cwd: rootDir,
            stdio: 'inherit',
            env,
            windowsHide: true,
            timeout: effectiveTimeoutMs
        }
    );

    const durationMs = Date.now() - startedAt;

    let error = null;

    if (result.error) {

        error = result.error.code === 'ETIMEDOUT'
            ? 'Unit test execution timed out.'
            : result.error.message;

    } else if (result.signal) {

        error =
            `Unit test terminated by signal: ${result.signal}`;

    } else if (result.status !== 0) {

        error =
            `Unit test returned exit code ${result.status}.`;

    }

    const success =
        !result.error &&
        !result.signal &&
        result.status === 0;

    const report = {
        suite: testFile.suite,
        file: testFile.file,
        status: success ? 'PASSED' : 'FAILED',
        exitCode: result.status ?? 1,
        durationMs,
        error
    };

    console.log(
        `[${report.status}] ${report.file}`
    );

    console.log(
        `Duration: ${(durationMs / 1000).toFixed(2)}s`
    );

    if (error) {
        console.error(error);
    }

    return report;
}

// ---------- Create Unit Test Summary ----------

function createUnitTestSummary(results) {

    const passed = results.filter(
        result => result.status === 'PASSED'
    ).length;

    const failed = results.filter(
        result => result.status === 'FAILED'
    ).length;

    return {
        totalFiles: results.length,
        passedFiles: passed,
        failedFiles: failed,

        durationMs: results.reduce(
            (total, result) =>
                total + result.durationMs,
            0
        ),

        passRate: results.length > 0
            ? Number(
                (
                    passed /
                    results.length *
                    100
                ).toFixed(2)
            )
            : 0
    };
}

// ---------- Run Approved Unit Tests ----------

function runUnitTests({
    rootDir = ROOT_DIR,
    config = UNIT_TEST_CONFIG
} = {}) {

    const startedAt = Date.now();

    const resolvedRoot = fs.realpathSync.native(
        path.resolve(rootDir)
    );

    // Validate all configured tests before executing
    // any individual test file.

    const tests = prepareUnitTests(
        resolvedRoot,
        config
    );

    const timeoutMs =
        config.UNIT_TEST_TIMEOUT_MS;

    if (
        !Number.isInteger(timeoutMs) ||
        timeoutMs <= 0
    ) {
        throw new Error(
            'Invalid unit test timeout configuration.'
        );
    }

    console.log(
        '\n=========================================='
    );

    console.log(' LOCAL UNIT TEST EXECUTION');

    console.log(
        '=========================================='
    );

    console.log(
        `Repository: ${resolvedRoot}`
    );

    console.log(
        `Approved test files: ${tests.length}`
    );

    const results = [];

    // Execute sequentially.
    // A failing file does not prevent subsequent
    // approved test files from executing.

    for (const testFile of tests) {

        const result = executeUnitTest({
            rootDir: resolvedRoot,
            testFile,
            timeoutMs
        });

        results.push(result);
    }

    const summary = createUnitTestSummary(
        results
    );

    return {
        success: summary.failedFiles === 0,

        status:
            summary.failedFiles === 0
                ? 'PASSED'
                : 'FAILED',

        repositoryRoot: resolvedRoot,

        generatedAt: new Date().toISOString(),

        durationMs: Date.now() - startedAt,

        summary,

        results
    };
}

// ---------- Print Execution Summary ----------

function printUnitTestSummary(report) {

    console.log(
        '\n=========================================='
    );

    console.log(' UNIT TEST EXECUTION SUMMARY');

    console.log(
        '=========================================='
    );

    console.table(
        report.results.map(result => ({
            Suite: result.suite,
            File: result.file,
            Status: result.status,
            Duration:
                `${(result.durationMs / 1000).toFixed(2)}s`
        }))
    );

    console.log(
        `Total test files : ${report.summary.totalFiles}`
    );

    console.log(
        `Passed files     : ${report.summary.passedFiles}`
    );

    console.log(
        `Failed files     : ${report.summary.failedFiles}`
    );

    console.log(
        `File pass rate   : ${report.summary.passRate}%`
    );

    console.log(
        `Total duration   : ${(report.durationMs / 1000).toFixed(2)}s`
    );

    console.log(
        `Final status     : ${report.status}`
    );

    if (!report.success) {

        console.error(
            '\nFailed unit test files:'
        );

        for (const result of report.results) {

            if (result.status !== 'FAILED') {
                continue;
            }

            console.error(
                `- ${result.file}`
            );

            console.error(
                `  Reason: ${result.error}`
            );
        }

    } else {

        console.log(
            '\nAll approved unit test files completed successfully.'
        );
    }
}

// ---------- Save Local Unit Test Results ----------

function saveUnitTestResults(report) {

    const outputDirectory = path.join(
        report.repositoryRoot,
        'local-validation-results'
    );

    fs.mkdirSync(
        outputDirectory,
        {
            recursive: true
        }
    );

    const outputFile = path.join(
        outputDirectory,
        'unit-test-results.json'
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
        `\nUnit test results saved: ${outputFile}`
    );

    return outputFile;
}

// ---------- CLI Execution ----------

if (require.main === module) {

    try {

        const report = runUnitTests();

        printUnitTestSummary(report);

        saveUnitTestResults(report);

        process.exitCode =
            report.success ? 0 : 1;

    } catch (error) {

        console.error(
            `Unit test execution failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {
    normalizeRelativePath,
    validateUnitTestPath,
    prepareUnitTests,
    executeUnitTest,
    createUnitTestSummary,
    runUnitTests,
    printUnitTestSummary
};