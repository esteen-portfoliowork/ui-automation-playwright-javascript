// Centralized Unit Test Runner Regression Tests

// ---------- Imports ----------

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    spawnSync
} = require('node:child_process');

const {
    validateUnitTestPath,
    prepareUnitTests,
    executeUnitTest,
    createUnitTestSummary,
    runUnitTests
} = require('../testing/run-unit-tests');

const UNIT_TEST_CONFIG = require(
    '../testing/unit-test-config'
);

// ---------- Test Helpers ----------

function createWorkspace(t) {

    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'unit-test-runner-'
        )
    );

    t.after(() => {
        fs.rmSync(workspace, {
            recursive: true,
            force: true
        });
    });

    return fs.realpathSync.native(workspace);
}

function createFile(
    workspace,
    relativePath,
    content
) {

    const filePath = path.join(
        workspace,
        relativePath
    );

    fs.mkdirSync(
        path.dirname(filePath),
        {
            recursive: true
        }
    );

    fs.writeFileSync(
        filePath,
        content,
        'utf8'
    );

    return filePath;
}

function createTestConfig(files) {

    return {
        ...UNIT_TEST_CONFIG,

        UNIT_TEST_TIMEOUT_MS: 15000,

        UNIT_TEST_SUITES: [
            {
                name: 'Fixture Unit Tests',
                files
            }
        ]
    };
}

const PASSING_TEST = `
    const test = require('node:test');
    const assert = require('node:assert/strict');

    test('passing fixture', () => {
        assert.equal(1, 1);
    });
`;

const FAILING_TEST = `
    const test = require('node:test');
    const assert = require('node:assert/strict');

    test('failing fixture', () => {
        assert.equal(1, 2);
    });
`;

// ---------- CLI Fixture ----------

function createCliFixture(workspace, source) {

    const runnerSource = path.resolve(
        __dirname,
        '../testing/run-unit-tests.js'
    );

    const runnerTarget = path.join(
        workspace,
        '.github/scripts/testing/run-unit-tests.js'
    );

    fs.mkdirSync(
        path.dirname(runnerTarget),
        {
            recursive: true
        }
    );

    fs.copyFileSync(
        runnerSource,
        runnerTarget
    );

    const fixtureFile =
        '.github/scripts/core/fixture.test.js';

    const config = createTestConfig([
        fixtureFile
    ]);

    createFile(
        workspace,
        '.github/scripts/testing/unit-test-config.js',
        `module.exports = ${JSON.stringify(config)};`
    );

    createFile(
        workspace,
        fixtureFile,
        source
    );

    return runnerTarget;
}

function executeCli(workspace, runnerPath) {

    const env = { ...process.env };

    // Prevent the child CLI from inheriting
    // the parent Node.js test runner context.

    delete env.NODE_TEST_CONTEXT;

    return spawnSync(
        process.execPath,
        [runnerPath],
        {
            cwd: workspace,
            encoding: 'utf8',
            env,
            windowsHide: true,
            timeout: 30000
        }
    );
}

// ---------- Valid Approved Test ----------

test('UTR-001: accepts valid approved unit test paths', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/example.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const result = validateUnitTestPath(
        workspace,
        file
    );

    assert.equal(
        result.relativePath,
        file
    );

    assert.equal(
        fs.existsSync(result.absolutePath),
        true
    );
});

// ---------- Missing Approved Test ----------

test('UTR-002: rejects missing approved unit tests', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            '.github/scripts/core/missing.test.js'
        ),
        /missing/
    );
});

// ---------- Duplicate Unit Test ----------

test('UTR-003: rejects duplicate approved test files', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/example.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const config = createTestConfig([
        file,
        file
    ]);

    assert.throws(
        () => prepareUnitTests(
            workspace,
            config
        ),
        /Duplicate approved unit test/
    );
});

// ---------- Reporting Integration Exclusion ----------

test('UTR-004: excludes reporting integration tests', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            'tests/reporting-integration/example.test.js'
        ),
        /outside the approved framework directory/
    );
});

// ---------- Browser Regression Exclusion ----------

test('UTR-005: excludes browser regression tests', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            'tests/reporting-portal/dashboard.spec.js'
        ),
        /outside the approved framework directory/
    );
});

// ---------- Integration Test Filename ----------

test('UTR-006: rejects integration test filenames', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            '.github/scripts/reporting/example.integration.test.js'
        ),
        /Integration or browser test/
    );
});

// ---------- Path Traversal ----------

test('UTR-007: rejects path traversal attempts', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            '../outside.test.js'
        ),
        /Unsafe unit test path/
    );
});

// ---------- Absolute Paths ----------

test('UTR-008: rejects absolute paths', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            path.join(
                workspace,
                'example.test.js'
            )
        ),
        /Invalid unit test path/
    );
});

// ---------- Unsupported Test Filename ----------

test('UTR-009: rejects unsupported filenames', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            '.github/scripts/core/example.js'
        ),
        /Unsupported unit test filename/
    );
});

// ---------- Empty Configuration ----------

test('UTR-010: rejects empty unit test configuration', t => {

    const workspace = createWorkspace(t);

    const config = {
        ...UNIT_TEST_CONFIG,
        UNIT_TEST_SUITES: []
    };

    assert.throws(
        () => prepareUnitTests(
            workspace,
            config
        ),
        /No approved unit test files/
    );
});

// ---------- Successful Test Execution ----------

test('UTR-011: executes a successful unit test file', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/passing.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const config = createTestConfig([
        file
    ]);

    const [testFile] = prepareUnitTests(
        workspace,
        config
    );

    const result = executeUnitTest({
        rootDir: workspace,
        testFile,
        timeoutMs: 15000
    });

    assert.equal(result.status, 'PASSED');
    assert.equal(result.exitCode, 0);
});

// ---------- Failed Test Execution ----------

test('UTR-012: detects a failed unit test file', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/failing.test.js';

    createFile(
        workspace,
        file,
        FAILING_TEST
    );

    const config = createTestConfig([
        file
    ]);

    const [testFile] = prepareUnitTests(
        workspace,
        config
    );

    const result = executeUnitTest({
        rootDir: workspace,
        testFile,
        timeoutMs: 15000
    });

    assert.equal(result.status, 'FAILED');
    assert.notEqual(result.exitCode, 0);
    assert.ok(result.error);
});

// ---------- Continue After Failure ----------

test('UTR-013: continues executing tests after a failure', t => {

    const workspace = createWorkspace(t);

    const failingFile =
        '.github/scripts/core/failing.test.js';

    const passingFile =
        '.github/scripts/core/passing.test.js';

    createFile(
        workspace,
        failingFile,
        FAILING_TEST
    );

    createFile(
        workspace,
        passingFile,
        PASSING_TEST
    );

    const report = runUnitTests({
        rootDir: workspace,
        config: createTestConfig([
            failingFile,
            passingFile
        ])
    });

    assert.equal(report.success, false);
    assert.equal(report.status, 'FAILED');

    assert.equal(
        report.summary.totalFiles,
        2
    );

    assert.equal(
        report.summary.passedFiles,
        1
    );

    assert.equal(
        report.summary.failedFiles,
        1
    );

    assert.equal(
        report.results[1].status,
        'PASSED'
    );
});

// ---------- Summary Accuracy ----------

test('UTR-014: generates accurate execution summary', () => {

    const summary = createUnitTestSummary([
        {
            status: 'PASSED',
            durationMs: 100
        },
        {
            status: 'PASSED',
            durationMs: 200
        },
        {
            status: 'FAILED',
            durationMs: 300
        }
    ]);

    assert.equal(summary.totalFiles, 3);
    assert.equal(summary.passedFiles, 2);
    assert.equal(summary.failedFiles, 1);
    assert.equal(summary.durationMs, 600);
    assert.equal(summary.passRate, 66.67);
});

// ---------- Timeout Handling ----------

test('UTR-015: handles unit test execution timeout', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/timeout.test.js';

    createFile(
        workspace,
        file,
        `
        const test = require('node:test');

        test('timeout fixture', async () => {
            await new Promise(resolve => {
                setTimeout(resolve, 5000);
            });
        });
        `
    );

    const config = createTestConfig([
        file
    ]);

    const [testFile] = prepareUnitTests(
        workspace,
        config
    );

    const result = executeUnitTest({
        rootDir: workspace,
        testFile,
        timeoutMs: 500
    });

    assert.equal(result.status, 'FAILED');

    assert.match(
        result.error,
        /timed out/
    );
});

// ---------- CLI Failure ----------

test('UTR-016: CLI returns non-zero when a unit test fails', t => {

    const workspace = createWorkspace(t);

    const runner = createCliFixture(
        workspace,
        FAILING_TEST
    );

    const result = executeCli(
        workspace,
        runner
    );

    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);

    assert.match(
        result.stdout,
        /Final status\s*:\s*FAILED/
    );
});

// ---------- Generated Directory Exclusion ----------

test('UTR-017: rejects generated directory test paths', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            '.github/scripts/node_modules/example.test.js'
        ),
        /Excluded test directory/
    );
});

// ---------- CLI Success ----------

test('UTR-018: CLI returns zero when unit tests pass', t => {

    const workspace = createWorkspace(t);

    const runner = createCliFixture(
        workspace,
        PASSING_TEST
    );

    const result = executeCli(
        workspace,
        runner
    );

    assert.equal(result.error, undefined);
    assert.equal(result.status, 0);

    assert.match(
        result.stdout,
        /Final status\s*:\s*PASSED/
    );
});

// ---------- Configuration Validation ----------

test('UTR-019: invalid allowlist prevents test execution', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/side-effect.test.js';

    createFile(
        workspace,
        file,
        `
        const fs = require('node:fs');

        fs.writeFileSync(
            'unexpected-execution.txt',
            'Test was executed'
        );
        `
    );

    const config = createTestConfig([
        file,
        '.github/scripts/core/missing.test.js'
    ]);

    assert.throws(
        () => runUnitTests({
            rootDir: workspace,
            config
        }),
        /missing/
    );

    assert.equal(
        fs.existsSync(
            path.join(
                workspace,
                'unexpected-execution.txt'
            )
        ),
        false
    );
});

// ---------- Symbolic Link Protection ----------

test('UTR-020: rejects linked unit test files', t => {

    const workspace = createWorkspace(t);

    const source = createFile(
        workspace,
        '.github/scripts/core/source.test.js',
        PASSING_TEST
    );

    const relativeLink =
        '.github/scripts/core/link.test.js';

    const link = path.join(
        workspace,
        relativeLink
    );

    try {

        fs.symlinkSync(
            source,
            link,
            'file'
        );

    } catch (error) {

        if (
            ['EPERM', 'EACCES', 'ENOSYS'].includes(
                error.code
            )
        ) {
            t.skip(
                'Symbolic links are unavailable.'
            );

            return;
        }

        throw error;
    }

    assert.throws(
        () => validateUnitTestPath(
            workspace,
            relativeLink
        ),
        /Symbolic links are not allowed/
    );
});


// ---------- Structured Reporting Integration Unit Tests ----------

test('UTR-021: accepts structured reporting integration result unit tests', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/tests/reporting-integration-results.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const result = validateUnitTestPath(
        workspace,
        file
    );

    assert.equal(
        result.relativePath,
        file
    );

    assert.equal(
        fs.existsSync(result.absolutePath),
        true
    );
});

test('UTR-022: accepts standardized reporting integration generator unit tests', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/tests/generate-reporting-integration-report.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const result = validateUnitTestPath(
        workspace,
        file
    );

    assert.equal(
        result.relativePath,
        file
    );
});

test('UTR-023: accepts custom Node.js reporter regression tests', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/tests/node-test-json-reporter.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const result = validateUnitTestPath(
        workspace,
        file
    );

    assert.equal(
        result.relativePath,
        file
    );
});

// ---------- Structured Reporting Suite Registration ----------

test('UTR-024: prepares all structured reporting integration unit tests', t => {

    const workspace = createWorkspace(t);

    const files = [

        '.github/scripts/tests/reporting-integration-results.test.js',

        '.github/scripts/tests/node-test-json-reporter.test.js',

        '.github/scripts/tests/generate-reporting-integration-report.test.js'
    ];

    for (const file of files) {

        createFile(
            workspace,
            file,
            PASSING_TEST
        );
    }

    const config = createTestConfig(
        files
    );

    const prepared = prepareUnitTests(
        workspace,
        config
    );

    assert.equal(
        prepared.length,
        3
    );

    assert.deepEqual(

        prepared.map(
            result => result.file
        ),

        files
    );
});

// ---------- Integration Execution Protection ----------

test('UTR-025: rejects actual integration scripts', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/core/example.integration.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    assert.throws(

        () => validateUnitTestPath(
            workspace,
            file
        ),

        /Integration or browser test|Unsupported unit test filename/
    );
});

test('UTR-026: rejects browser specification files inside framework directory', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/tests/example.spec.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    assert.throws(

        () => validateUnitTestPath(
            workspace,
            file
        ),

        /Integration or browser test|Unsupported unit test filename/
    );
});


// ---------- Integration Directory Protection ----------

test('UTR-027: rejects integration directories inside framework scripts', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/reporting-integration/example.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    assert.throws(

        () => validateUnitTestPath(
            workspace,
            file
        ),

        /Integration or browser test/
    );
});

// ---------- Windows Path Normalization ----------

test('UTR-028: accepts structured reporting unit tests with Windows separators', t => {

    const workspace = createWorkspace(t);

    const file =
        '.github/scripts/tests/reporting-integration-results.test.js';

    createFile(
        workspace,
        file,
        PASSING_TEST
    );

    const windowsPath =
        file.replace(/\//g, '\\');

    const result = validateUnitTestPath(
        workspace,
        windowsPath
    );

    assert.equal(
        result.relativePath,
        file
    );

    assert.equal(
        fs.existsSync(result.absolutePath),
        true
    );
});