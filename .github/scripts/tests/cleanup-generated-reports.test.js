// Validates cleanup behavior and protects against regressions

// ---------- Imports ----------

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    execFileSync
} = require('node:child_process');

const {
    cleanupGeneratedReports,
    resolveSafePath,
    isProtectedPath,
    inspectGeneratedDirectory
} = require(
    '../maintenance/cleanup-generated-reports'
);

// ---------- Test Helpers ----------

function createWorkspace(t) {
    const temporaryDirectory = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'report-cleanup-'
        )
    );

    // Register cleanup before initializing Git.

    t.after(() => {
        fs.rmSync(temporaryDirectory, {
            recursive: true,
            force: true
        });
    });

    // Resolve the canonical workspace path.

    const workspace = fs.realpathSync.native(
        temporaryDirectory
    );

    // Initialize an isolated Git repository.

    execFileSync(
        'git',
        ['init', '-q'],
        {
            cwd: workspace,
            env: getTestGitEnvironment(),
            windowsHide: true
        }
    );

    // Confirm Git initialization.

    assert.equal(
        fs.existsSync(
            path.join(workspace, '.git')
        ),
        true,
        'Temporary Git repository was not initialized.'
    );

    // Confirm the Git repository root.

    const gitRoot = execFileSync(
        'git',
        [
            'rev-parse',
            '--show-toplevel'
        ],
        {
            cwd: workspace,
            encoding: 'utf8',
            env: getTestGitEnvironment(),
            windowsHide: true
        }
    ).trim();

    const canonicalGitRoot =
        fs.realpathSync.native(gitRoot);

    assert.equal(
        path.relative(
            canonicalGitRoot,
            workspace
        ),
        '',
        'Temporary workspace does not match Git root.\n' +
        `Workspace: ${workspace}\n` +
        `Git root: ${canonicalGitRoot}`
    );

    return workspace;
}

function createFile(
    workspace,
    relativePath,
    content = 'test data'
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
        content
    );

    return filePath;
}

function exists(workspace, relativePath) {
    return fs.existsSync(
        path.join(workspace, relativePath)
    );
}

function trackFile(workspace, relativePath) {
    execFileSync(
        'git',
        [
            'add',
            '-f',
            '--',
            relativePath
        ],
        {
            cwd: workspace,
            env: getTestGitEnvironment(),
            windowsHide: true
        }
    );
}

function executeCleanup(workspace) {
    return cleanupGeneratedReports({
        rootDir: workspace,
        dryRun: false
    });
}

function getArtifactResult(report, artifactPath) {
    return report.results.find(
        result => result.path === artifactPath
    );
}

function getTestGitEnvironment() {
    const env = { ...process.env };

    const repositoryVariables = [
        'GIT_DIR',
        'GIT_WORK_TREE',
        'GIT_COMMON_DIR',
        'GIT_INDEX_FILE',
        'GIT_PREFIX',
        'GIT_OBJECT_DIRECTORY',
        'GIT_ALTERNATE_OBJECT_DIRECTORIES',
        'GIT_CEILING_DIRECTORIES'
    ];

    for (const variable of repositoryVariables) {
        delete env[variable];
    }

    return env;
}

// ---------- Generated Markdown Files ----------

test('CLN-001: removes generated Markdown files', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'failed-tests.md');
    createFile(workspace, 'flaky-tests.md');

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    assert.equal(
        exists(workspace, 'failed-tests.md'),
        false
    );

    assert.equal(
        exists(workspace, 'flaky-tests.md'),
        false
    );

    assert.equal(report.summary.deleted, 2);
});

// ---------- Generated JSON Files ----------

test('CLN-002: removes generated JSON files', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'analytics.json');
    createFile(workspace, 'risk-analysis.json');

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    assert.equal(
        exists(workspace, 'analytics.json'),
        false
    );

    assert.equal(
        exists(workspace, 'risk-analysis.json'),
        false
    );
});

// ---------- Generated Report Directories ----------

test('CLN-003: removes generated report directories', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'playwright-report/index.html'
    );

    createFile(
        workspace,
        'test-results/result.txt'
    );

    createFile(
        workspace,
        'allure-results/result.json'
    );

    createFile(
        workspace,
        'allure-report/index.html'
    );

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    for (const directory of [
        'playwright-report',
        'test-results',
        'allure-results',
        'allure-report'
    ]) {
        assert.equal(
            exists(workspace, directory),
            false
        );
    }
});

// ---------- Configuration Protection ----------

test('CLN-004: preserves configuration files', t => {
    const workspace = createWorkspace(t);

    const files = [
        'package.json',
        'playwright.config.js',
        'quality-gates.json',
        'release-exceptions.json',
        'config/environment.json'
    ];

    for (const file of files) {
        createFile(workspace, file);
    }

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    for (const file of files) {
        assert.equal(
            exists(workspace, file),
            true
        );
    }
});

// ---------- Documentation Protection ----------

test('CLN-005: preserves documentation', t => {
    const workspace = createWorkspace(t);

    const files = [
        'README.md',
        'architecture.md',
        'release-summary.md',
        'docs/testing-guide.md'
    ];

    for (const file of files) {
        createFile(workspace, file);
    }

    executeCleanup(workspace);

    for (const file of files) {
        assert.equal(
            exists(workspace, file),
            true
        );
    }
});

// ---------- Historical Record Protection ----------

test('CLN-006: preserves official historical records', t => {
    const workspace = createWorkspace(t);

    const files = [
        'historical-data.json',
        'history/runs.json',
        'historical-records/releases.json',
        'site/data/history.json',
        'site/data/scheduled/latest.json',
        'site/data/releases/v0.8.0.json'
    ];

    for (const file of files) {
        createFile(workspace, file);
    }

    executeCleanup(workspace);

    for (const file of files) {
        assert.equal(
            exists(workspace, file),
            true
        );
    }
});

// ---------- Missing Artifacts ----------

test('CLN-007: missing artifacts do not cause errors', t => {
    const workspace = createWorkspace(t);

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);
    assert.equal(report.summary.errors, 0);
    assert.equal(report.summary.deleted, 0);

    assert.equal(
        report.summary.missing,
        report.summary.total
    );
});

// ---------- Dry Run ----------

test('CLN-008: dry run does not delete artifacts', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'analytics.json');

    createFile(
        workspace,
        'playwright-report/index.html'
    );

    const report = cleanupGeneratedReports({
        rootDir: workspace,
        dryRun: true
    });

    assert.equal(report.success, true);
    assert.equal(report.summary.deleted, 0);
    assert.equal(report.summary.wouldDelete, 2);

    assert.equal(
        exists(workspace, 'analytics.json'),
        true
    );

    assert.equal(
        exists(workspace, 'playwright-report'),
        true
    );
});

// ---------- Non-Allowlisted Files ----------

test('CLN-009: preserves non-allowlisted files', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'custom-report.json');
    createFile(workspace, 'custom-notes.md');

    executeCleanup(workspace);

    assert.equal(
        exists(workspace, 'custom-report.json'),
        true
    );

    assert.equal(
        exists(workspace, 'custom-notes.md'),
        true
    );
});

// ---------- Path Traversal ----------

test('CLN-010: rejects unsafe cleanup paths', t => {
    const workspace = createWorkspace(t);

    assert.throws(
        () => resolveSafePath(
            workspace,
            '../outside.json'
        ),
        /Unsafe cleanup path/
    );

    assert.throws(
        () => resolveSafePath(
            workspace,
            workspace
        ),
        /Unsafe cleanup path/
    );

    assert.throws(
        () => resolveSafePath(
            workspace,
            '.'
        ),
        /outside the allowed cleanup area/
    );
});

// ---------- Git-Tracked Files ----------

test('CLN-011: preserves Git-tracked generated files', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'analytics.json');

    trackFile(workspace, 'analytics.json');

    const report = executeCleanup(workspace);

    assert.equal(
        exists(workspace, 'analytics.json'),
        true
    );

    assert.equal(
        getArtifactResult(
            report,
            'analytics.json'
        ).status,
        'PROTECTED'
    );
});

// ---------- Git-Tracked Directory Contents ----------

test('CLN-012: preserves directories containing tracked files', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'allure-report/index.html'
    );

    trackFile(
        workspace,
        'allure-report/index.html'
    );

    const report = executeCleanup(workspace);

    assert.equal(
        exists(workspace, 'allure-report'),
        true
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'PROTECTED'
    );
});

// ---------- Historical Allure Directory ----------

test('CLN-013: preserves historical Allure records', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'allure-report/history/history.json'
    );

    createFile(
        workspace,
        'allure-report/index.html'
    );

    const report = executeCleanup(workspace);

    assert.equal(
        exists(
            workspace,
            'allure-report/history/history.json'
        ),
        true
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'PROTECTED'
    );
});

// ---------- Repeated Cleanup ----------

test('CLN-014: repeated cleanup remains successful', t => {
    const workspace = createWorkspace(t);

    createFile(workspace, 'analytics.json');

    const first = executeCleanup(workspace);
    const second = executeCleanup(workspace);

    assert.equal(first.success, true);
    assert.equal(first.summary.deleted, 1);

    assert.equal(second.success, true);
    assert.equal(second.summary.deleted, 0);
    assert.equal(second.summary.errors, 0);
});

// ---------- Unexpected Artifact Type ----------

test('CLN-015: preserves unexpected artifact types', t => {
    const workspace = createWorkspace(t);

    fs.mkdirSync(
        path.join(workspace, 'analytics.json')
    );

    createFile(workspace, 'allure-report');

    const report = executeCleanup(workspace);

    assert.equal(
        getArtifactResult(
            report,
            'analytics.json'
        ).status,
        'PROTECTED'
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'PROTECTED'
    );
});

// ---------- Symbolic Link Protection ----------

test('CLN-016: preserves symbolic links', t => {
    const workspace = createWorkspace(t);

    const target = createFile(
        workspace,
        'important.json'
    );

    const link = path.join(
        workspace,
        'analytics.json'
    );

    try {
        fs.symlinkSync(target, link, 'file');
    } catch (error) {
        if (
            ['EPERM', 'EACCES', 'ENOSYS'].includes(
                error.code
            )
        ) {
            t.skip(
                'Symbolic links are unavailable on this system.'
            );

            return;
        }

        throw error;
    }

    const report = executeCleanup(workspace);

    assert.equal(
        getArtifactResult(
            report,
            'analytics.json'
        ).status,
        'PROTECTED'
    );

    assert.equal(
        fs.lstatSync(link).isSymbolicLink(),
        true
    );

    assert.equal(
        fs.existsSync(target),
        true
    );
});

// ---------- Invalid Repository Root ----------

test('CLN-017: rejects invalid repository roots', t => {
    const workspace = createWorkspace(t);

    const nestedDirectory = path.join(
        workspace,
        'nested'
    );

    fs.mkdirSync(nestedDirectory);

    assert.throws(
        () => cleanupGeneratedReports({
            rootDir: nestedDirectory,
            dryRun: false
        }),
        /repository root/
    );
});

// ---------- Nested Protected Configuration ----------

test('CLN-018: preserves directories containing protected configuration', t => {
    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'allure-report/quality-gates.json'
    );

    const report = executeCleanup(workspace);

    assert.equal(
        exists(
            workspace,
            'allure-report/quality-gates.json'
        ),
        true
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'PROTECTED'
    );
});

// ---------- Valid Repository Root ----------

test('CLN-019: accepts a valid Git repository root', t => {
    const workspace = createWorkspace(t);

    const report = cleanupGeneratedReports({
        rootDir: workspace,
        dryRun: true
    });

    assert.equal(report.success, true);
    assert.equal(report.summary.errors, 0);
    assert.equal(report.summary.deleted, 0);
});

// ---------- Equivalent Repository Paths ----------

test('CLN-020: accepts equivalent repository root paths', t => {
    const workspace = createWorkspace(t);

    const equivalentPath =
        workspace + path.sep + '.';

    const report = cleanupGeneratedReports({
        rootDir: equivalentPath,
        dryRun: true
    });

    assert.equal(report.success, true);
    assert.equal(report.summary.errors, 0);
});

// ---------- Non-Git Repository Protection ----------

test('CLN-021: rejects a non-Git repository directory', t => {
    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'non-git-cleanup-'
        )
    );

    t.after(() => {
        fs.rmSync(workspace, {
            recursive: true,
            force: true
        });
    });

    const filePath = createFile(
        workspace,
        'analytics.json'
    );

    assert.throws(
        () => cleanupGeneratedReports({
            rootDir: workspace,
            dryRun: false
        }),
        /repository root/
    );

    // Failed validation must not delete anything.

    assert.equal(
        fs.existsSync(filePath),
        true
    );
});

// ---------- Linked Directory Protection ----------

test('CLN-022: preserves linked report directories', t => {
    const workspace = createWorkspace(t);

    const protectedDirectory = path.join(
        workspace,
        'protected-data'
    );

    fs.mkdirSync(protectedDirectory);

    const protectedFile = createFile(
        workspace,
        'protected-data/important.json'
    );

    const linkedDirectory = path.join(
        workspace,
        'allure-report'
    );

    try {
        fs.symlinkSync(
            protectedDirectory,
            linkedDirectory,
            process.platform === 'win32'
                ? 'junction'
                : 'dir'
        );
    } catch (error) {
        if (
            ['EPERM', 'EACCES', 'ENOSYS'].includes(
                error.code
            )
        ) {
            t.skip(
                'Directory links are unavailable.'
            );

            return;
        }

        throw error;
    }

    const report = executeCleanup(workspace);

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'PROTECTED'
    );

    assert.equal(
        fs.lstatSync(
            linkedDirectory
        ).isSymbolicLink(),
        true
    );

    assert.equal(
        fs.existsSync(protectedFile),
        true
    );
});

// ---------- Local Validation Results removal ----------

test('CLN-023: removes local validation result artifacts', t => {

    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'local-validation-results/unit-test-results.json',
        '{"status":"PASSED"}'
    );

    const report = executeCleanup(
        workspace
    );

    assert.equal(
        report.success,
        true
    );

    assert.equal(
        exists(
            workspace,
            'local-validation-results'
        ),
        false
    );

    assert.equal(
        getArtifactResult(
            report,
            'local-validation-results'
        ).status,
        'DELETED'
    );
});

// ---------- Temporary Official Execution Artifacts removal ----------

test('CLN-024: removes temporary official execution artifacts', t => {

    const workspace = createWorkspace(t);

    createFile(
        workspace,
        'official-reporting-results/execution-context.json',
        '{"executionType":"SCHEDULED"}'
    );

    const report =
        executeCleanup(workspace);

    assert.equal(
        report.success,
        true
    );

    assert.equal(
        exists(
            workspace,
            'official-reporting-results'
        ),
        false
    );
});

// ---------- Persistent Allure History Protection ----------

test(

    'CLN-025: protects persistent Allure history storage',

    () => {

        assert.equal(

            isProtectedPath('allure-history-store'),

            true
        );
    }
);

test(

    'CLN-026: protects persistent Allure archive catalog',

    () => {

        assert.equal(

            isProtectedPath(
                'allure-history-store/archive-catalog.json'
            ),

            true
        );
    }
);

test(

    'CLN-027: protects nested persistent Allure reports',

    () => {

        assert.equal(

            isProtectedPath(
                'allure-history-store/archives/run-100-attempt-1/end-to-end/index.html'
            ),

            true
        );
    }
);

test(

    'CLN-028: detects nested persistent Allure history storage',

    t => {

        const directory = fs.mkdtempSync(

            path.join(
                os.tmpdir(),
                'cleanup-allure-history-'
            )
        );

        t.after(() => {

            fs.rmSync(directory, {

                recursive: true,
                force: true
            });
        });

        const historyDirectory = path.join(

            directory,
            'allure-history-store'
        );

        fs.mkdirSync(historyDirectory, {

            recursive: true
        });

        fs.writeFileSync(

            path.join(
                historyDirectory,
                'archive-catalog.json'
            ),

            JSON.stringify({
                schemaVersion: '1.0.0',
                entries: []
            })
        );

        const result =
            inspectGeneratedDirectory(directory);

        assert.equal(
            result.safe,
            false
        );

        assert.match(

            result.reason,

            /Historical directory found/
        );
    }
);

// ---------- Persistent Allure Storage Cleanup Protection ----------

test('CLN-029: preserves persistent Allure storage during cleanup', t => {

    const workspace = createWorkspace(t);

    const catalogPath =
        'allure-history-store/archive-catalog.json';

    const archivePath =
        'allure-history-store/archives/run-100-attempt-1/end-to-end/index.html';

    const catalogContent = JSON.stringify({
        schemaVersion: '1.0.0',
        entries: []
    });

    const archiveContent =
        '<html>Historical Allure Report</html>';

    const catalogFile = createFile(
        workspace,
        catalogPath,
        catalogContent
    );

    const archiveFile = createFile(
        workspace,
        archivePath,
        archiveContent
    );

    // Create temporary generated reports.

    createFile(
        workspace,
        'allure-report/index.html'
    );

    createFile(
        workspace,
        'allure-results/result.json'
    );

    // Execute actual cleanup.

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    assert.equal(report.summary.errors, 0);

    // Verify persistent storage remains available.

    assert.equal(
        exists(workspace, 'allure-history-store'),
        true
    );

    assert.equal(
        exists(workspace, catalogPath),
        true
    );

    assert.equal(
        exists(workspace, archivePath),
        true
    );

    // Verify historical content remains unchanged.

    assert.equal(
        fs.readFileSync(catalogFile, 'utf8'),
        catalogContent
    );

    assert.equal(
        fs.readFileSync(archiveFile, 'utf8'),
        archiveContent
    );

    // Verify temporary reports are removed.

    assert.equal(
        exists(workspace, 'allure-report'),
        false
    );

    assert.equal(
        exists(workspace, 'allure-results'),
        false
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-report'
        ).status,
        'DELETED'
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-results'
        ).status,
        'DELETED'
    );
});

// ---------- Nested Persistent Allure Storage Protection ----------

test('CLN-030: preserves generated directories containing persistent Allure storage', t => {

    const workspace = createWorkspace(t);

    const catalogPath =
        'allure-report/allure-history-store/archive-catalog.json';

    const catalogContent = JSON.stringify({
        schemaVersion: '1.0.0',
        entries: []
    });

    const catalogFile = createFile(
        workspace,
        catalogPath,
        catalogContent
    );

    createFile(
        workspace,
        'allure-report/index.html'
    );

    // Create an independent temporary report.

    createFile(
        workspace,
        'allure-results/result.json'
    );

    // Execute actual cleanup.

    const report = executeCleanup(workspace);

    assert.equal(report.success, true);

    assert.equal(report.summary.errors, 0);

    // Verify the protected directory is preserved.

    assert.equal(
        exists(workspace, 'allure-report'),
        true
    );

    assert.equal(
        exists(workspace, catalogPath),
        true
    );

    assert.equal(
        fs.readFileSync(catalogFile, 'utf8'),
        catalogContent
    );

    const protectedResult = getArtifactResult(
        report,
        'allure-report'
    );

    assert.equal(
        protectedResult.status,
        'PROTECTED'
    );

    assert.match(
        protectedResult.reason,
        /Historical directory found/
    );

    // Verify unrelated temporary reports are removed.

    assert.equal(
        exists(workspace, 'allure-results'),
        false
    );

    assert.equal(
        getArtifactResult(
            report,
            'allure-results'
        ).status,
        'DELETED'
    );
});