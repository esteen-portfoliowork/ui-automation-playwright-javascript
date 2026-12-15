// Tests the validation utility
// Repository Syntax and Configuration Regression Tests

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
    discoverJavaScriptFiles,
    detectModuleType,
    validateJavaScriptFile,
    validateJsonFile,
    validateRepository
} = require('../validation/validate-repository');

const VALIDATION_CONFIG = require(
    '../validation/validation-config'
);

// ---------- Test Configuration ----------

const TEST_CONFIG = {
    ...VALIDATION_CONFIG,

    SOURCE_DIRECTORIES: [
        '.github/scripts',
        'tests',
        'site/assets/js'
    ],

    REQUIRED_JSON_FILES: [
        'package.json',
        '.github/config/quality-gates.json'
    ],

    JSON_CONFIG_DIRECTORIES: [
        '.github/config'
    ]
};

// ---------- Test Helpers ----------

function createWorkspace(t) {
    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'repository-validation-'
        )
    );

    t.after(() => {
        fs.rmSync(workspace, {
            recursive: true,
            force: true
        });
    });

    return workspace;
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

function createValidConfiguration(workspace) {
    createFile(
        workspace,
        'package.json',
        JSON.stringify({
            name: 'validation-test',
            type: 'commonjs'
        })
    );

    createFile(
        workspace,
        '.github/config/quality-gates.json',
        JSON.stringify({
            enabled: true
        })
    );
}

// ---------- CommonJS Validation ----------

test('VAL-001: validates CommonJS JavaScript', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/valid.js',
        'const fs = require("node:fs");'
    );

    const result = validateJavaScriptFile(
        workspace,
        '.github/scripts/valid.js',
        TEST_CONFIG
    );

    assert.equal(result.status, 'PASSED');
    assert.equal(result.moduleType, 'commonjs');
});

test('VAL-002: rejects invalid CommonJS syntax', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/invalid.js',
        'const = ;'
    );

    const result = validateJavaScriptFile(
        workspace,
        '.github/scripts/invalid.js',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
    assert.match(result.error, /SyntaxError/);
    assert.match(result.error, /invalid\.js/);
});

// ---------- ES Module Validation ----------

test('VAL-003: validates frontend ES modules', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'site/assets/js/app.js',
        'import fs from "node:fs"; export const value = 1;'
    );

    const result = validateJavaScriptFile(
        workspace,
        'site/assets/js/app.js',
        TEST_CONFIG
    );

    assert.equal(result.status, 'PASSED');
    assert.equal(result.moduleType, 'module');
});

test('VAL-004: rejects invalid ES module syntax', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'site/assets/js/invalid.js',
        'export const = ;'
    );

    const result = validateJavaScriptFile(
        workspace,
        'site/assets/js/invalid.js',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
    assert.match(result.error, /SyntaxError/);
});

// ---------- Module Type Detection ----------

test('VAL-005: detects mjs as ES module', t => {
    const workspace = createWorkspace(t);

    assert.equal(
        detectModuleType(
            workspace,
            'example.mjs',
            TEST_CONFIG
        ),
        'module'
    );
});

test('VAL-006: detects cjs as CommonJS', t => {
    const workspace = createWorkspace(t);

    assert.equal(
        detectModuleType(
            workspace,
            'example.cjs',
            TEST_CONFIG
        ),
        'commonjs'
    );
});

test('VAL-007: respects package module type', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '{"type":"module"}'
    );

    assert.equal(
        detectModuleType(
            workspace,
            'example.js',
            TEST_CONFIG
        ),
        'module'
    );
});

test('VAL-008: respects nested package module type', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '{"type":"module"}'
    );

    createFile(
        workspace,
        '.github/scripts/package.json',
        '{"type":"commonjs"}'
    );

    assert.equal(
        detectModuleType(
            workspace,
            '.github/scripts/example.js',
            TEST_CONFIG
        ),
        'commonjs'
    );
});

test('VAL-009: applies frontend ES module override', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '{"type":"commonjs"}'
    );

    assert.equal(
        detectModuleType(
            workspace,
            'site/assets/js/app.js',
            TEST_CONFIG
        ),
        'module'
    );
});

// ---------- JSON Configuration Validation ----------

test('VAL-010: validates valid JSON configuration', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '{"name":"test-project"}'
    );

    const result = validateJsonFile(
        workspace,
        'package.json',
        TEST_CONFIG
    );

    assert.equal(result.status, 'PASSED');
});

test('VAL-011: rejects malformed JSON', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '{"name":}'
    );

    const result = validateJsonFile(
        workspace,
        'package.json',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
    assert.ok(result.error);
});

test('VAL-012: rejects missing required configuration', t => {
    const workspace = createWorkspace(t);

    const result = validateJsonFile(
        workspace,
        'package.json',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
    assert.equal(result.required, true);
    assert.match(result.error, /does not exist/);
});

test('VAL-013: rejects null JSON configuration', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        'null'
    );

    const result = validateJsonFile(
        workspace,
        'package.json',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
    assert.match(result.error, /JSON object/);
});

test('VAL-014: rejects array JSON configuration', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'package.json',
        '[]'
    );

    const result = validateJsonFile(
        workspace,
        'package.json',
        TEST_CONFIG
    );

    assert.equal(result.status, 'FAILED');
});

// ---------- File Discovery ----------

test('VAL-015: excludes dependency directories', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/valid.js',
        'const value = 1;'
    );

    createFile(
        workspace,
        '.github/scripts/node_modules/invalid.js',
        'invalid syntax !!!'
    );

    const files = discoverJavaScriptFiles(
        workspace,
        TEST_CONFIG
    );

    assert.deepEqual(files, [
        '.github/scripts/valid.js'
    ]);
});

test('VAL-016: excludes generated report directories', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'tests/valid.test.js',
        'const value = 1;'
    );

    createFile(
        workspace,
        'tests/playwright-report/generated.js',
        'invalid syntax !!!'
    );

    createFile(
        workspace,
        'allure-report/generated.js',
        'invalid syntax !!!'
    );

    const files = discoverJavaScriptFiles(
        workspace,
        TEST_CONFIG
    );

    assert.deepEqual(files, [
        'tests/valid.test.js'
    ]);
});

test('VAL-017: discovers nested JavaScript files', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/core/metrics.js',
        'const value = 1;'
    );

    createFile(
        workspace,
        'tests/reporting-integration/example.test.js',
        'const value = 2;'
    );

    const files = discoverJavaScriptFiles(
        workspace,
        TEST_CONFIG
    );

    assert.ok(
        files.includes(
            '.github/scripts/core/metrics.js'
        )
    );

    assert.ok(
        files.includes(
            'tests/reporting-integration/example.test.js'
        )
    );
});

test('VAL-018: discovers root JavaScript configuration', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'playwright.config.js',
        'module.exports = {};'
    );

    const files = discoverJavaScriptFiles(
        workspace,
        TEST_CONFIG
    );

    assert.ok(
        files.includes('playwright.config.js')
    );
});

test('VAL-019: prevents duplicate file discovery', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/core/metrics.js',
        'const value = 1;'
    );

    const config = {
        ...TEST_CONFIG,

        SOURCE_DIRECTORIES: [
            '.github/scripts',
            '.github/scripts/core'
        ]
    };

    const files = discoverJavaScriptFiles(
        workspace,
        config
    );

    assert.equal(files.length, 1);
});

// ---------- Repository Validation ----------

test('VAL-020: passes valid repository validation', t => {
    const workspace = createWorkspace(t);

    createValidConfiguration(workspace);

    createFile(
        workspace,
        '.github/scripts/valid.js',
        'const value = 1;'
    );

    const report = validateRepository({
        rootDir: workspace,
        config: TEST_CONFIG
    });

    assert.equal(report.success, true);
    assert.equal(report.status, 'PASSED');
    assert.equal(report.summary.failed, 0);
});

test('VAL-021: fails invalid repository validation', t => {
    const workspace = createWorkspace(t);

    createValidConfiguration(workspace);

    createFile(
        workspace,
        '.github/scripts/invalid.js',
        'const = ;'
    );

    const report = validateRepository({
        rootDir: workspace,
        config: TEST_CONFIG
    });

    assert.equal(report.success, false);
    assert.equal(report.status, 'FAILED');
    assert.equal(report.summary.failed, 1);
});

test('VAL-022: generates accurate validation summary', t => {
    const workspace = createWorkspace(t);

    createValidConfiguration(workspace);

    createFile(
        workspace,
        '.github/scripts/valid.js',
        'const value = 1;'
    );

    createFile(
        workspace,
        'site/assets/js/app.js',
        'export const value = 1;'
    );

    createFile(
        workspace,
        '.github/scripts/invalid.js',
        'const = ;'
    );

    const report = validateRepository({
        rootDir: workspace,
        config: TEST_CONFIG
    });

    assert.equal(report.summary.total, 5);
    assert.equal(report.summary.passed, 4);
    assert.equal(report.summary.failed, 1);

    assert.equal(
        report.summary.javascript.total,
        3
    );

    assert.equal(
        report.summary.javascript.commonjs,
        2
    );

    assert.equal(
        report.summary.javascript.modules,
        1
    );

    assert.equal(
        report.summary.json.total,
        2
    );
});

// ---------- Side Effect Protection ----------

test('VAL-023: validates syntax without executing source', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        '.github/scripts/side-effect.js',
        `
        const fs = require('node:fs');

        fs.writeFileSync(
            'unexpected-output.txt',
            'Unexpected execution'
        );
        `
    );

    const result = validateJavaScriptFile(
        workspace,
        '.github/scripts/side-effect.js',
        TEST_CONFIG
    );

    assert.equal(result.status, 'PASSED');

    assert.equal(
        fs.existsSync(
            path.join(
                workspace,
                'unexpected-output.txt'
            )
        ),
        false
    );
});

// ---------- CLI Exit Code ----------

test('VAL-024: CLI returns non-zero for invalid repository', t => {
    const workspace = createWorkspace(t);

    const sourceDirectory = path.resolve(
        __dirname,
        '../validation'
    );

    const targetDirectory = path.join(
        workspace,
        '.github/scripts/validation'
    );

    fs.mkdirSync(targetDirectory, {
        recursive: true
    });

    // Copy the actual CLI into an isolated workspace.

    for (const file of [
        'validation-config.js',
        'validate-repository.js'
    ]) {
        fs.copyFileSync(
            path.join(sourceDirectory, file),
            path.join(targetDirectory, file)
        );
    }

    createValidConfiguration(workspace);

    createFile(
        workspace,
        'site/assets/js/package.json',
        JSON.stringify({
            private: true,
            type: 'module'
        })
    );

    createFile(
        workspace,
        'package-lock.json',
        '{}'
    );

    createFile(
        workspace,
        '.github/scripts/invalid.js',
        'const = ;'
    );

    createFile(
        workspace,
        '.github/config/official-reporting.json',
        JSON.stringify({
            enabled: true
        })
    );

    createFile(
        workspace,
        '.github/config/reporting-suites.json',
        JSON.stringify({
            suites: []
        })
    );

    const result = spawnSync(
        process.execPath,
        [
            path.join(
                targetDirectory,
                'validate-repository.js'
            )
        ],
        {
            cwd: workspace,
            encoding: 'utf8',
            windowsHide: true,
            timeout: 30000
        }
    );

    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);

    assert.match(
        result.stdout,
        /Final status\s*:\s*FAILED/
    );

    assert.match(
        result.stderr,
        /SyntaxError/
    );
});