// QA Reporting Publication Security Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const YAML = require('yaml');

const {

    validateSecurityConfig,
    validateTrustedExecution,
    detectSensitiveContent,
    inspectPublicationFiles,
    hashFile,
    createFileInventory,
    validateArchiveIntegrity

} = require('../reporting/publication-security');

const {

    validateArchiveIdentifier,
    validateArchiveCatalogConsistency,
    assertIdenticalArchiveInventories,
    determineAuthorizedArchiveRemovals

} = require('../reporting/retain-allure-reports');

// ---------- Test Constants ----------

const REPOSITORY = 'example/qa-framework';

const SHA = 'a'.repeat(40);

// ---------- Mandatory Publication Conditions ----------

const REQUIRED_PUBLICATION_GUARDS = Object.freeze([

    'success()',

    "steps.multi_suite_dashboard.outcome == 'success'",

    "steps.generate_suite_result_views.outcome == 'success'",

    "steps.generate_historical_execution_views.outcome == 'success'",

    "steps.publication_evidence_validation.outcome == 'success'",

    "steps.archive_integrity_validation.outcome == 'success'",

    "steps.verify_multi_suite_dashboard.outcome == 'success'",

    "steps.verify_suite_result_views.outcome == 'success'",

    "steps.verify_historical_execution_views.outcome == 'success'",

    "steps.publication_security.outcome == 'success'"

]);

function getExpectedPublicationCondition(stepId) {

    const conditions = [
        ...REQUIRED_PUBLICATION_GUARDS
    ];

    switch (stepId) {

        case 'upload_pages_artifact':

        case 'upload_publication_recovery':

            break;

        case 'deployment':

            conditions.push(

                "steps.superseded_execution_check.outcome == 'success'",

                "steps.upload_pages_artifact.outcome == 'success'"
            );

            break;

        case 'persist_allure_history':

            conditions.push(

                "steps.deployment.outcome == 'success'"
            );

            break;

        default:

            throw new Error(
                `Unsupported publication step: ${stepId}`
            );
    }

    return '${{ ' +
        conditions.join(' && ') +
        ' }}';
}

// ---------- Security Configuration Fixture ----------

function createConfig() {

    return {

        schemaVersion: '1.0.0',

        enabled: true,

        trustedRepository: REPOSITORY,

        trustedWorkflow:
            '.github/workflows/official-reporting.yml',

        trustedBranch: 'main',

        releaseSource: {

            requireTrustedBranchAncestry: true,

            allowUnmergedCommits: false
        },

        allowedEvents: [
            'schedule',
            'push'
        ],

        allowedExecutionTypes: [
            'SCHEDULED',
            'RELEASE_TAG'
        ],

        releaseTagPattern:
            '^v(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)$',

        attachments: {
            allow: false,
            allowedExtensions: []
        },

        archiveProtection: {
            protectExistingArchives: true
        },

        pages: {
            visibilityPolicy: 'PUBLIC_SAFE_ONLY'
        }
    };
}

// ---------- Official Execution Fixture ----------

function createExecution() {

    return {

        config: createConfig(),

        context: {

            repository: REPOSITORY,

            runId: '123',

            runAttempt: '1',

            commitSha: SHA,

            executionType: 'SCHEDULED',

            releaseTag: null,

            officialReportingEligible: true,

            publicationEligible: true,

            historicalRetentionEligible: true,

            publicationPolicy: {
                status: 'ELIGIBLE'
            }
        },

        source: {

            repository: REPOSITORY,

            eventName: 'schedule',

            ref: 'refs/heads/main',

            workflowRef:
                `${REPOSITORY}/.github/workflows/official-reporting.yml@refs/heads/main`,

            workflowSha: SHA,

            commitSha: SHA,

            runId: '123',

            runAttempt: '1'
        }
    };
}

// ---------- Temporary Workspace ----------

function createWorkspace(t) {

    const root = fs.mkdtempSync(

        path.join(
            os.tmpdir(),
            'publication-security-'
        )
    );

    t.after(() => {

        fs.rmSync(root, {

            recursive: true,

            force: true
        });
    });

    return root;
}

// ---------- Test File Creation ----------

function writeFile(root, relativePath, content) {

    const target = path.join(

        root,

        relativePath
    );

    fs.mkdirSync(

        path.dirname(target),

        { recursive: true }
    );

    fs.writeFileSync(

        target,

        content
    );

    return target;
}

// ---------- Workflow Security Fixtures ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

// ---------- Official Reporting Workflow ----------

const OFFICIAL_WORKFLOW = path.join(

    ROOT_DIR,

    '.github',

    'workflows',

    'official-reporting.yml'
);

// ---------- Reusable Official QA Suite Workflow ----------

const REUSABLE_WORKFLOW = path.join(

    ROOT_DIR,

    '.github',

    'workflows',

    'reusable-official-suite.yml'
);

// ---------- Publication Security Configuration ----------

const PUBLICATION_SECURITY_CONFIG = path.join(

    ROOT_DIR,

    '.github',

    'config',

    'publication-security.json'
);

// ---------- Load Workflow Configuration ----------

function loadWorkflowConfiguration(workflowPath) {

    assert.ok(

        fs.existsSync(workflowPath),

        `Workflow file is missing: ${workflowPath}`
    );

    const content = fs.readFileSync(

        workflowPath,

        'utf8'
    );

    const workflow = YAML.parse(content);

    assert.ok(

        workflow &&

        typeof workflow === 'object' &&

        !Array.isArray(workflow),

        `Invalid workflow configuration: ${workflowPath}`
    );

    assert.ok(

        workflow.jobs &&

        typeof workflow.jobs === 'object' &&

        !Array.isArray(workflow.jobs),

        `Workflow jobs are unavailable: ${workflowPath}`
    );

    return workflow;
}

// ---------- Resolve Required Workflow Job ----------

function getRequiredWorkflowJob(workflow, jobId) {

    assert.ok(

        Object.hasOwn(workflow.jobs, jobId),

        `Required workflow job is missing: ${jobId}`
    );

    const job = workflow.jobs[jobId];

    assert.ok(

        job &&

        typeof job === 'object' &&

        !Array.isArray(job),

        `Invalid workflow job: ${jobId}`
    );

    return job;
}

// ---------- Validate Exact Workflow Permissions ----------

function assertExactPermissions(
    actual,
    expected,
    scope
) {

    assert.ok(

        actual &&

        typeof actual === 'object' &&

        !Array.isArray(actual),

        `${scope} must explicitly define permissions.`
    );

    assert.deepEqual(

        actual,

        expected,

        `${scope} contains missing or unauthorized permissions.`
    );
}

// ---------- Validate Official Job Permissions ----------

function assertOfficialJobPermissions(
    jobId,
    expected
) {

    const workflow =
        loadWorkflowConfiguration(
            OFFICIAL_WORKFLOW
        );

    const job =
        getRequiredWorkflowJob(
            workflow,
            jobId
        );

    assertExactPermissions(

        job.permissions,

        expected,

        `Official workflow job: ${jobId}`
    );
}

// ---------- Validate Restricted Permission Scope ----------

function assertNoUnrestrictedPermissions(
    permissions,
    scope
) {

    // Undefined job permissions inherit workflow permissions.

    if (permissions === undefined) {
        return;
    }

    assert.notEqual(

        permissions,

        'write-all',

        `${scope} must not grant write-all permissions.`
    );

    assert.notEqual(

        permissions,

        'read-all',

        `${scope} must not grant read-all permissions.`
    );

    assert.ok(

        permissions &&

        typeof permissions === 'object' &&

        !Array.isArray(permissions),

        `${scope} must use an explicit permission mapping.`
    );

    for (
        const [permission, access]
        of Object.entries(permissions)
    ) {

        assert.ok(

            ['read', 'write', 'none'].includes(access),

            `${scope} contains an invalid permission: ${permission}`
        );
    }
}

// ---------- Extract Actual Workflow Scanner ----------

function getWorkflowScanner(stepId, command) {

    const workflow = fs.readFileSync(

        REUSABLE_WORKFLOW,

        'utf8'
    );

    // ---------- Identify Workflow Steps ----------

    const steps = workflow.split(
        /(?=^ {12}- name:)/m
    );

    // ---------- Locate Authorized Workflow Step ----------

    const matchingSteps = steps.filter(content =>

        content.split(/\r?\n/).some(line =>

            line.trim() === `id: ${stepId}`
        )
    );

    assert.equal(

        matchingSteps.length,

        1,

        `Expected exactly one workflow step: ${stepId}`
    );

    const step = matchingSteps[0];

    // ---------- Extract Scanner Command ----------

    const lines = step.split(/\r?\n/);

    const start = lines.findIndex(

        line => line.trim() === command
    );

    assert.ok(

        start >= 0,

        `Scanner command is missing in step ${stepId}: ${command}`
    );

    // ---------- Locate Scanner Terminator ----------

    const end = lines.findIndex(

        (line, index) =>

            index > start &&

            line.trim() === 'NODE'
    );

    assert.ok(

        end > start,

        `Scanner terminator is missing in step ${stepId}.`
    );

    // ---------- Return Actual Scanner Implementation ----------

    return lines.slice(

        start + 1,

        end

    ).join('\n');
}

// ---------- Execute Allure Attachment Scanner ----------

function runAllureScanner(root) {

    const scanner = getWorkflowScanner(

        'detailed_report',

        `node - "$ALLURE_RESULTS" <<'NODE'`
    );

    const result = spawnSync(

        process.execPath,

        [
            '--input-type=commonjs',
            '-',
            root
        ],

        {

            input: scanner,

            encoding: 'utf8',

            cwd: ROOT_DIR,

            timeout: 10000
        }
    );

    assert.ifError(result.error);

    assert.equal(
        result.signal,
        null
    );

    return result;
}

// ---------- Execute Suite Artifact Scanner ----------

function runSuiteArtifactScanner(t, files) {

    const root = createWorkspace(t);

    const suiteDirectory = path.join(

        root,

        'official-reporting-results',

        'suites',

        'end-to-end'
    );

    fs.mkdirSync(

        suiteDirectory,

        { recursive: true }
    );

    // ---------- Create Synthetic Artifact Fixtures ----------

    for (const [name, content] of Object.entries(files)) {

        writeFile(

            suiteDirectory,

            name,

            content
        );
    }

    // ---------- Prepare Publication Security Utility ----------

    const utility = path.join(

        ROOT_DIR,

        '.github',

        'scripts',

        'reporting',

        'publication-security.js'
    );

    writeFile(

        root,

        '.github/scripts/reporting/publication-security.js',

        fs.readFileSync(utility)
    );

    // ---------- Extract Correct Security Scanner ----------

    const scanner = getWorkflowScanner(

        'suite_artifact_security',

        `node --input-type=commonjs <<'NODE'`
    );

    // ---------- Execute Security Scanner ----------

    const result = spawnSync(

        process.execPath,

        [
            '--input-type=commonjs',
            '-'
        ],

        {

            input: scanner,

            encoding: 'utf8',

            cwd: root,

            env: {

                ...process.env,

                SUITE_ID: 'end-to-end',

                QA_PUBLIC_REPORTING: 'true'
            },

            timeout: 10000
        }
    );

    assert.ifError(result.error);

    assert.equal(
        result.signal,
        null
    );

    return result;
}

// ---------- Execute Git Command ----------

function runGit(root, args) {

    const result = spawnSync(

        'git',

        args,

        {

            cwd: root,

            encoding: 'utf8',

            timeout: 10000,

            env: {

                ...process.env,

                GIT_TERMINAL_PROMPT: '0',

                GIT_CONFIG_NOSYSTEM: '1',

                GIT_CONFIG_GLOBAL: path.join(
                    root,
                    'nonexistent-gitconfig'
                )
            }
        }
    );

    assert.ifError(result.error);

    assert.equal(
        result.signal,
        null
    );

    return result;
}

// ---------- Execute Successful Git Command ----------

function requireGitSuccess(root, args) {

    const result = runGit(root, args);

    assert.equal(

        result.status,

        0,

        result.stderr
    );

    return result.stdout.trim();
}

// ---------- Create Synthetic Git History ----------

function createGitHistory(t) {

    const root = createWorkspace(t);

    // ---------- Initialize Temporary Repository ----------

    requireGitSuccess(root, [

        'init',

        '-b',

        'main'
    ]);

    requireGitSuccess(root, [

        'config',

        'user.name',

        'QA Security Test'
    ]);

    requireGitSuccess(root, [

        'config',

        'user.email',

        'qa-security@example.invalid'
    ]);

    requireGitSuccess(root, [

        'config',

        'commit.gpgsign',

        'false'
    ]);

    // ---------- Create Initial Main Commit ----------

    writeFile(

        root,

        'report.txt',

        'Initial reporting content'
    );

    requireGitSuccess(root, [

        'add',

        'report.txt'
    ]);

    requireGitSuccess(root, [

        'commit',

        '-m',

        'Initial main commit'
    ]);

    const initialMainSha = requireGitSuccess(

        root,

        ['rev-parse', 'HEAD']
    );

    // ---------- Create Unmerged Feature Branch ----------

    requireGitSuccess(root, [

        'checkout',

        '-b',

        'feature/untrusted-release'
    ]);

    writeFile(

        root,

        'feature.txt',

        'Unmerged feature content'
    );

    requireGitSuccess(root, [

        'add',

        'feature.txt'
    ]);

    requireGitSuccess(root, [

        'commit',

        '-m',

        'Unmerged feature commit'
    ]);

    const untrustedSha = requireGitSuccess(

        root,

        ['rev-parse', 'HEAD']
    );

    // ---------- Advance Trusted Main ----------

    requireGitSuccess(root, [

        'checkout',

        'main'
    ]);

    writeFile(

        root,

        'report.txt',

        'Updated trusted reporting content'
    );

    requireGitSuccess(root, [

        'add',

        'report.txt'
    ]);

    requireGitSuccess(root, [

        'commit',

        '-m',

        'Trusted main update'
    ]);

    const trustedMainSha = requireGitSuccess(

        root,

        ['rev-parse', 'HEAD']
    );

    return {

        root,

        initialMainSha,

        untrustedSha,

        trustedMainSha
    };
}

// ---------- Historical Archive Security Fixtures ----------

function createArchiveEntry(
    runId = '100',
    runAttempt = '1'
) {

    return {

        repository: 'example/qa-framework',

        runId: String(runId),

        runAttempt: String(runAttempt),

        executionType: 'SCHEDULED',

        releaseTag: null,

        generatedAt: '2026-12-28T00:00:00Z',

        status: 'PASSED'
    };
}

function createProtectedArchive(
    archiveRoot,
    runId = '100',
    runAttempt = '1'
) {

    const entry = createArchiveEntry(

        runId,

        runAttempt
    );

    const id =
        `run-${runId}-attempt-${runAttempt}`;

    for (const suiteId of [

        'end-to-end',

        'reporting-integration',

        'reporting-portal'
    ]) {

        writeFile(

            archiveRoot,

            `${id}/${suiteId}/index.html`,

            '<html>Historical report</html>'
        );
    }

    return entry;
}

// ==========================================
// SECURITY CONFIGURATION
// ==========================================

test(

    'PSC-001: accepts valid security configuration',

    () => {

        const config =
            validateSecurityConfig(
                createConfig()
            );

        assert.equal(
            config.enabled,
            true
        );
    }
);

test(

    'PSC-002: rejects disabled security configuration',

    () => {

        const config = createConfig();

        config.enabled = false;

        assert.throws(

            () => validateSecurityConfig(config),

            /security must be enabled/i
        );
    }
);

// ==========================================
// TRUSTED EXECUTION VALIDATION
// ==========================================

test(

    'PSC-003: accepts trusted scheduled execution',

    () => {

        const result =
            validateTrustedExecution(
                createExecution()
            );

        assert.equal(
            result.trusted,
            true
        );

        assert.equal(
            result.commitSha,
            SHA
        );

        assert.equal(
            result.runId,
            '123'
        );
    }
);

test(

    'PSC-004: accepts trusted stable release execution',

    () => {

        const fixture = createExecution();

        fixture.context.executionType =
            'RELEASE_TAG';

        fixture.context.releaseTag =
            'v0.8.0';

        fixture.source.eventName =
            'push';

        fixture.source.ref =
            'refs/tags/v0.8.0';

        fixture.source.workflowRef =
            `${REPOSITORY}/.github/workflows/official-reporting.yml@refs/tags/v0.8.0`;

        const result =
            validateTrustedExecution(fixture);

        assert.equal(
            result.trusted,
            true
        );
    }
);

test(

    'PSC-005: rejects untrusted repository',

    () => {

        const fixture = createExecution();

        fixture.source.repository =
            'fork/qa-framework';

        assert.throws(

            () => validateTrustedExecution(fixture),

            /Untrusted publication repository/
        );
    }
);

test(

    'PSC-006: rejects pull request publication',

    () => {

        const fixture = createExecution();

        fixture.source.eventName =
            'pull_request';

        assert.throws(

            () => validateTrustedExecution(fixture),

            /Unauthorized publication event/
        );
    }
);

test(

    'PSC-007: rejects manual publication',

    () => {

        const fixture = createExecution();

        fixture.source.eventName =
            'workflow_dispatch';

        assert.throws(

            () => validateTrustedExecution(fixture),

            /Unauthorized publication event/
        );
    }
);

test(

    'PSC-008: rejects untrusted workflow',

    () => {

        const fixture = createExecution();

        fixture.source.workflowRef =
            `${REPOSITORY}/.github/workflows/other.yml@refs/heads/main`;

        assert.throws(

            () => validateTrustedExecution(fixture),

            /Untrusted publication workflow/
        );
    }
);

test(

    'PSC-009: rejects source commit mismatch',

    () => {

        const fixture = createExecution();

        fixture.context.commitSha =
            'b'.repeat(40);

        assert.throws(

            () => validateTrustedExecution(fixture),

            /source commit mismatch/i
        );
    }
);

test(

    'PSC-010: rejects execution attempt mismatch',

    () => {

        const fixture = createExecution();

        fixture.context.runAttempt = '2';

        assert.throws(

            () => validateTrustedExecution(fixture),

            /execution identity mismatch/i
        );
    }
);

test(

    'PSC-011: rejects ineligible publication',

    () => {

        const fixture = createExecution();

        fixture.context.publicationEligible =
            false;

        assert.throws(

            () => validateTrustedExecution(fixture),

            /not eligible/i
        );
    }
);

// ==========================================
// SENSITIVE CONTENT DETECTION
// ==========================================

test(

    'PSC-012: detects private key content',

    () => {

        const content =
            '-----BEGIN PRIVATE KEY-----';

        const findings =
            detectSensitiveContent(content);

        assert.ok(

            findings.includes(
                'PRIVATE_KEY'
            )
        );
    }
);

test(

    'PSC-013: detects synthetic GitHub token',

    () => {

        const content =
            'ghp_' + 'A'.repeat(36);

        const findings =
            detectSensitiveContent(content);

        assert.ok(

            findings.includes(
                'GITHUB_TOKEN'
            )
        );
    }
);

test(

    'PSC-014: detects bearer token',

    () => {

        const content =
            'Bearer ' + 'A'.repeat(32);

        const findings =
            detectSensitiveContent(content);

        assert.ok(

            findings.includes(
                'BEARER_TOKEN'
            )
        );
    }
);

test(

    'PSC-015: accepts ordinary reporting content',

    () => {

        const content = JSON.stringify({

            total: 14,

            passed: 13,

            failed: 1,

            flaky: 0
        });

        assert.deepEqual(

            detectSensitiveContent(content),

            []
        );
    }
);

// ==========================================
// PUBLICATION FILE SECURITY
// ==========================================

test(

    'PSC-016: accepts safe publication files',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'index.html',

            '<html>QA Reporting Portal</html>'
        );

        writeFile(

            stage,

            'data/dashboard.json',

            JSON.stringify({

                total: 14,

                failed: 1
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.scannedFiles,
            2
        );

        assert.equal(
            result.findingCount,
            0
        );
    }
);

test(

    'PSC-017: rejects environment files',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            '.env',

            'TEST_VALUE=synthetic'
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'FORBIDDEN_FILE'
            )
        );
    }
);

test(

    'PSC-018: rejects Allure attachment directory',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'reports/end-to-end/data/attachments/example.txt',

            'Synthetic attachment'
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'FORBIDDEN_DIRECTORY'
            )
        );
    }
);

test(

    'PSC-019: rejects unapproved screenshot',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'reports/end-to-end/failure.png',

            'Synthetic image fixture'
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'UNAPPROVED_BINARY_ASSET'
            )
        );
    }
);

test(

    'PSC-020: accepts reviewed static asset by hash',

    t => {

        const stage = createWorkspace(t);

        const relativePath =
            'assets/images/profile.png';

        const file = writeFile(

            stage,

            relativePath,

            'Synthetic reviewed asset'
        );

        const result =
            inspectPublicationFiles({

                stage,

                approvedAssetHashes: {

                    [relativePath]: hashFile(file)
                }
            });

        assert.equal(
            result.valid,
            true
        );
    }
);

test(

    'PSC-021: rejects modified approved asset',

    t => {

        const stage = createWorkspace(t);

        const relativePath =
            'assets/images/profile.png';

        const file = writeFile(

            stage,

            relativePath,

            'Original reviewed asset'
        );

        const originalHash =
            hashFile(file);

        fs.writeFileSync(

            file,

            'Modified asset'
        );

        const result =
            inspectPublicationFiles({

                stage,

                approvedAssetHashes: {

                    [relativePath]: originalHash
                }
            });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'UNAPPROVED_BINARY_ASSET'
            )
        );
    }
);

test(

    'PSC-022: rejects sensitive content in archived report',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'reports/history/run-123-attempt-1/end-to-end/index.html',

            'ghp_' + 'A'.repeat(36)
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'GITHUB_TOKEN'
            )
        );
    }
);

// ==========================================
// HISTORICAL ARCHIVE INTEGRITY
// ==========================================

test(

    'PSC-023: preserves unchanged historical archives',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'run-123-attempt-1/index.html',

            'Original report'
        );

        const before =
            createFileInventory(stage);

        const after =
            createFileInventory(stage);

        const result =
            validateArchiveIntegrity({

                before,

                after
            });

        assert.equal(
            result.valid,
            true
        );
    }
);

test(

    'PSC-024: rejects unauthorized archive modification',

    t => {

        const stage = createWorkspace(t);

        const file = writeFile(

            stage,

            'run-123-attempt-1/index.html',

            'Original report'
        );

        const before =
            createFileInventory(stage);

        fs.writeFileSync(

            file,

            'Modified report'
        );

        const after =
            createFileInventory(stage);

        assert.throws(

            () => validateArchiveIntegrity({

                before,

                after
            }),

            /Unauthorized archive modification/
        );
    }
);

test(

    'PSC-025: rejects unauthorized archive deletion',

    () => {

        assert.throws(

            () => validateArchiveIntegrity({

                before: {

                    'run-123-attempt-1/index.html':
                        'original-hash'
                },

                after: {}
            }),

            /Unauthorized archive removal/
        );
    }
);

test(

    'PSC-026: permits authorized retention pruning',

    () => {

        const result =
            validateArchiveIntegrity({

                before: {

                    'run-123-attempt-1/index.html':
                        'original-hash'
                },

                after: {},

                authorizedRemovedArchives: [

                    'run-123-attempt-1'
                ]
            });

        assert.equal(
            result.valid,
            true
        );
    }
);

test(

    'PSC-027: permits new archive without modifying old archives',

    () => {

        const result =
            validateArchiveIntegrity({

                before: {

                    'run-123-attempt-1/index.html':
                        'original-hash'
                },

                after: {

                    'run-123-attempt-1/index.html':
                        'original-hash',

                    'run-124-attempt-1/index.html':
                        'new-hash'
                }
            });

        assert.equal(
            result.valid,
            true
        );
    }
);

// ==========================================
// FAILED TEST PUBLICATION GOVERNANCE
// ==========================================

test(

    'PSC-028: failed test results remain publishable',

    t => {

        const fixture = createExecution();

        fixture.context.status = 'FAILED';

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/dashboard.json',

            JSON.stringify({

                status: 'FAILED',

                total: 14,

                passed: 13,

                failed: 1
            })
        );

        const identity =
            validateTrustedExecution(fixture);

        const inspection =
            inspectPublicationFiles({ stage });

        assert.equal(
            identity.trusted,
            true
        );

        assert.equal(
            inspection.valid,
            true
        );
    }
);

// ==========================================
// ALLURE ATTACHMENT SECURITY
// ==========================================

test(

    'PSC-029: accepts Allure result without attachments',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-result.json',

            JSON.stringify({

                name: 'Synthetic test',

                status: 'passed'
            })
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            0,
            result.stderr
        );
    }
);

test(

    'PSC-030: accepts empty Allure attachment array',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-result.json',

            JSON.stringify({

                name: 'Synthetic test',

                status: 'passed',

                attachments: []
            })
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            0,
            result.stderr
        );
    }
);

test(

    'PSC-031: rejects explicit Allure attachment',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-result.json',

            JSON.stringify({

                attachments: [

                    {

                        name: 'Screenshot',

                        source: 'example-attachment.png',

                        type: 'image/png'
                    }
                ]
            })
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

test(

    'PSC-032: rejects nested Allure step attachment',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-result.json',

            JSON.stringify({

                steps: [

                    {

                        name: 'Synthetic nested step',

                        steps: [

                            {

                                attachments: [

                                    {

                                        name: 'Nested evidence',

                                        source: 'nested.txt',

                                        type: 'text/plain'
                                    }
                                ]
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

test(

    'PSC-033: rejects Allure fixture attachment',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-container.json',

            JSON.stringify({

                befores: [

                    {

                        name: 'Setup fixture',

                        attachments: [

                            {

                                name: 'Fixture evidence',

                                source: 'fixture.txt',

                                type: 'text/plain'
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

test(

    'PSC-034: rejects malformed attachment metadata',

    t => {

        const root = createWorkspace(t);

        for (const value of [

            null,

            'invalid attachment',

            123,

            {}
        ]) {

            writeFile(

                root,

                'example-result.json',

                JSON.stringify({

                    attachments: value
                })
            );

            const result =
                runAllureScanner(root);

            assert.equal(
                result.status,
                1
            );

            assert.match(

                result.stderr,

                /Allure attachment validation FAILED/
            );
        }
    }
);

test(

    'PSC-035: rejects physical Allure attachment file',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-attachment.png',

            'Synthetic screenshot'
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

test(

    'PSC-036: rejects malformed Allure JSON',

    t => {

        const root = createWorkspace(t);

        writeFile(

            root,

            'example-result.json',

            '{ invalid JSON'
        );

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

test(

    'PSC-037: rejects symbolic link in Allure results',

    t => {

        const root = createWorkspace(t);

        const target = writeFile(

            root,

            'original.json',

            '{}'
        );

        const link = path.join(

            root,

            'linked-result.json'
        );

        try {

            fs.symlinkSync(

                target,

                link,

                'file'
            );

        } catch (error) {

            if (

                process.platform === 'win32' &&

                ['EPERM', 'EACCES'].includes(error.code)

            ) {

                t.skip(

                    'Windows symbolic link permission is unavailable.'
                );

                return;
            }

            throw error;
        }

        const result =
            runAllureScanner(root);

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Allure attachment validation FAILED/
        );
    }
);

// ==========================================
// OFFICIAL SUITE ARTIFACT SECURITY
// ==========================================

test(

    'PSC-038: rejects sensitive content in suite artifact',

    t => {

        const result =
            runSuiteArtifactScanner(t, {

                'report.json': JSON.stringify({

                    token: 'ghp_' + 'A'.repeat(36)
                })
            });

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Official suite artifact security validation FAILED/
        );
    }
);

test(

    'PSC-039: rejects prohibited execution screenshot',

    t => {

        const result =
            runSuiteArtifactScanner(t, {

                'test-results/failure.png':
                    'Synthetic screenshot'
            });

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Official suite artifact security validation FAILED/
        );
    }
);

test(

    'PSC-040: accepts safe failed-test evidence',

    t => {

        const result =
            runSuiteArtifactScanner(t, {

                'report.json': JSON.stringify({

                    status: 'FAILED',

                    total: 14,

                    passed: 13,

                    failed: 1
                }),

                'allure-report/index.html':
                    '<html>Safe failed-test report</html>'
            });

        assert.equal(
            result.status,
            0,
            result.stderr
        );

        assert.match(

            result.stdout,

            /Official suite artifact security validation passed/
        );
    }
);

// ==========================================
// WORKFLOW PERMISSION SECURITY
// ==========================================

test(

    'PSC-041: official workflow defaults to read-only permissions',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        assertExactPermissions(

            workflow.permissions,

            {
                contents: 'read'
            },

            'Official reporting workflow'
        );
    }
);

test(

    'PSC-042: execution validation uses read-only permissions',

    () => {

        assertOfficialJobPermissions(

            'validate-execution',

            {
                contents: 'read'
            }
        );
    }
);

test(

    'PSC-043: official End-to-End job uses read-only permissions',

    () => {

        assertOfficialJobPermissions(

            'official-end-to-end',

            {
                contents: 'read'
            }
        );
    }
);

test(

    'PSC-044: official Reporting Integration job uses read-only permissions',

    () => {

        assertOfficialJobPermissions(

            'official-reporting-integration',

            {
                contents: 'read'
            }
        );
    }
);

test(

    'PSC-045: official Reporting Portal job uses read-only permissions',

    () => {

        assertOfficialJobPermissions(

            'official-reporting-portal',

            {
                contents: 'read'
            }
        );
    }
);

test(

    'PSC-046: aggregation job uses read-only permissions',

    () => {

        assertOfficialJobPermissions(

            'aggregate-official-results',

            {
                contents: 'read'
            }
        );
    }
);

test(

    'PSC-047: historical retention uses only authorized permissions',

    () => {

        assertOfficialJobPermissions(

            'retain-official-history',

            {
                contents: 'write'
            }
        );
    }
);

test(

    'PSC-048: publication job uses only authorized permissions',

    () => {

        assertOfficialJobPermissions(

            'publish-official-reports',

            {
                contents: 'write',

                actions: 'read',

                pages: 'write',

                'id-token': 'write'
            }
        );
    }
);

test(

    'PSC-049: reusable official suite uses read-only permissions',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                REUSABLE_WORKFLOW
            );

        // ---------- Workflow Permission Boundary ----------

        assertExactPermissions(

            workflow.permissions,

            {
                contents: 'read'
            },

            'Reusable official QA suite workflow'
        );

        // ---------- Required Execution Job ----------

        getRequiredWorkflowJob(

            workflow,

            'execute-suite'
        );

        // ---------- Prevent Job-Level Escalation ----------

        for (
            const [jobId, job]
            of Object.entries(workflow.jobs)
        ) {

            if (job.permissions === undefined) {

                // Inherits workflow-level contents: read.

                continue;
            }

            assertExactPermissions(

                job.permissions,

                {
                    contents: 'read'
                },

                `Reusable workflow job: ${jobId}`
            );
        }
    }
);

test(

    'PSC-050: reporting workflows prohibit unrestricted and unauthorized permissions',

    () => {

        const official =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const reusable =
            loadWorkflowConfiguration(
                REUSABLE_WORKFLOW
            );

        // ---------- Authorized Official Write Jobs ----------

        const authorizedWritePermissions = {

            'retain-official-history': {

                contents: 'write'
            },

            'publish-official-reports': {

                contents: 'write',

                actions: 'read',

                pages: 'write',

                'id-token': 'write'
            }
        };

        // ---------- Validate Both Workflows ----------

        for (const [name, workflow] of [

            ['Official reporting', official],

            ['Reusable official suite', reusable]
        ]) {

            assertNoUnrestrictedPermissions(

                workflow.permissions,

                `${name} workflow`
            );

            assertExactPermissions(

                workflow.permissions,

                {
                    contents: 'read'
                },

                `${name} workflow`
            );

            // ---------- Validate Every Job ----------

            for (
                const [jobId, job]
                of Object.entries(workflow.jobs)
            ) {

                const scope =
                    `${name} job: ${jobId}`;

                assertNoUnrestrictedPermissions(

                    job.permissions,

                    scope
                );

                const effectivePermissions =
                    job.permissions === undefined

                        ? workflow.permissions

                        : job.permissions;

                const isAuthorizedWriteJob =

                    name === 'Official reporting' &&

                    Object.hasOwn(
                        authorizedWritePermissions,
                        jobId
                    );

                const expectedPermissions =

                    isAuthorizedWriteJob

                        ? authorizedWritePermissions[jobId]

                        : {
                            contents: 'read'
                        };

                assertExactPermissions(

                    effectivePermissions,

                    expectedPermissions,

                    scope
                );
            }
        }
    }
);

// ==========================================
// TRUSTED EXECUTION AND ARTIFACT ISOLATION
// ==========================================

test(

    'PSC-051: official workflow permits only schedule and push triggers',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        assert.deepEqual(

            Object.keys(workflow.on).sort(),

            ['push', 'schedule']
        );
    }
);

test(

    'PSC-052: official push trigger is restricted to release tags',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        assert.deepEqual(

            workflow.on.push,

            {
                tags: ['v*']
            }
        );
    }
);

test(

    'PSC-053: execution validation requires trusted repository and workflow identity',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'validate-execution'
            );

        const condition = job.if;

        assert.match(

            condition,

            /github\.repository\s*==\s*'esteen-portfoliowork\/ui-automation-playwright-javascript'/
        );

        assert.match(

            condition,

            /github\.workflow_ref\s*==/
        );

        assert.match(

            condition,

            /github\.ref\s*==\s*'refs\/heads\/main'/
        );

        assert.match(

            condition,

            /github\.event\.deleted\s*!=\s*true/
        );
    }
);

test(

    'PSC-054: runtime authorization runs before source checkout',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'validate-execution'
            );

        const authorizationIndex =
            job.steps.findIndex(

                step =>
                    step.id === 'trusted_execution'
            );

        const checkoutIndex =
            job.steps.findIndex(

                step =>
                    step.uses?.startsWith(
                        'actions/checkout@'
                    )
            );

        assert.ok(

            authorizationIndex >= 0,

            'Trusted execution authorization is missing.'
        );

        assert.ok(

            checkoutIndex >= 0,

            'Source checkout is missing.'
        );

        assert.ok(

            authorizationIndex < checkoutIndex,

            'Authorization must run before checkout.'
        );

        const authorization =
            job.steps[authorizationIndex];

        assert.notEqual(

            authorization['continue-on-error'],

            true
        );

        assert.equal(

            authorization.if,

            undefined,

            'Authorization must not be conditionally bypassed.'
        );
    }
);

test(

    'PSC-055: trusted execution authorization output is exposed',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'validate-execution'
            );

        assert.equal(

            job.outputs.trusted_execution,

            '${{ steps.trusted_execution.outputs.authorized }}'
        );
    }
);

test(

    'PSC-056: all official suite jobs require trusted execution',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const suiteJobs = [

            'official-end-to-end',

            'official-reporting-integration',

            'official-reporting-portal'
        ];

        for (const jobId of suiteJobs) {

            const job =
                getRequiredWorkflowJob(
                    workflow,
                    jobId
                );

            assert.match(

                job.if,

                /needs\.validate-execution\.outputs\.trusted_execution\s*==\s*'true'/,

                `${jobId} must require trusted execution.`
            );
        }
    }
);

test(

    'PSC-057: aggregation requires trusted execution',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'aggregate-official-results'
            );

        assert.match(

            job.if,

            /needs\.validate-execution\.outputs\.trusted_execution\s*==\s*'true'/
        );
    }
);

test(

    'PSC-058: historical retention requires trusted execution',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'retain-official-history'
            );

        assert.match(

            job.if,

            /needs\.validate-execution\.outputs\.trusted_execution\s*==\s*'true'/
        );
    }
);

test(

    'PSC-059: publication requires trusted execution',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'publish-official-reports'
            );

        assert.match(

            job.if,

            /needs\.validate-execution\.outputs\.trusted_execution\s*==\s*'true'/
        );
    }
);

test(

    'PSC-060: official downloads prohibit cross-run artifact retrieval',

    () => {

        const workflows = [

            OFFICIAL_WORKFLOW,

            REUSABLE_WORKFLOW
        ];

        for (const workflowPath of workflows) {

            const workflow =
                loadWorkflowConfiguration(workflowPath);

            let downloadCount = 0;

            for (
                const [jobId, job]
                of Object.entries(workflow.jobs)
            ) {

                for (const step of job.steps ?? []) {

                    if (
                        !step.uses?.startsWith(
                            'actions/download-artifact@'
                        )
                    ) {
                        continue;
                    }

                    downloadCount++;

                    const inputs = step.with ?? {};

                    for (const input of [

                        'github-token',

                        'repository',

                        'run-id',

                        'artifact-ids'
                    ]) {

                        assert.equal(

                            Object.hasOwn(inputs, input),

                            false,

                            `${workflowPath}: ${jobId}: unauthorized artifact download input ${input}`
                        );
                    }
                }
            }

            assert.ok(

                downloadCount > 0,

                `Official artifact download steps are missing: ${workflowPath}`
            );
        }
    }
);

test(

    'PSC-061: official artifact downloads require current-attempt names',

    () => {

        const workflows = [

            OFFICIAL_WORKFLOW,

            REUSABLE_WORKFLOW
        ];

        const attemptSuffix =
            '-attempt-${{ github.run_attempt }}';

        for (const workflowPath of workflows) {

            const workflow =
                loadWorkflowConfiguration(workflowPath);

            let downloadCount = 0;

            for (
                const [jobId, job]
                of Object.entries(workflow.jobs)
            ) {

                for (const step of job.steps ?? []) {

                    if (
                        !step.uses?.startsWith(
                            'actions/download-artifact@'
                        )
                    ) {
                        continue;
                    }

                    downloadCount++;

                    const inputs = step.with ?? {};

                    const selector =
                        inputs.name ?? inputs.pattern;

                    assert.equal(

                        typeof selector,

                        'string',

                        `${workflowPath}: ${jobId}: artifact selector is missing.`
                    );

                    assert.notEqual(

                        Object.hasOwn(inputs, 'name') &&
                        Object.hasOwn(inputs, 'pattern'),

                        true,

                        `${jobId}: conflicting artifact selectors.`
                    );

                    assert.ok(

                        selector.startsWith('official-'),

                        `${jobId}: unauthorized artifact prefix.`
                    );

                    assert.ok(

                        selector.endsWith(attemptSuffix),

                        `${jobId}: artifact selector must use the current run attempt.`
                    );

                    assert.equal(

                        Object.hasOwn(inputs, 'artifact-ids'),

                        false,

                        `${jobId}: direct artifact ID selection is not authorized.`
                    );
                }
            }

            assert.ok(

                downloadCount > 0,

                `Official artifact download steps are missing: ${workflowPath}`
            );
        }
    }
);

test(

    'PSC-062: manifest upload requires successful identity validation',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(
                workflow,
                'aggregate-official-results'
            );

        const validationIndex =
            job.steps.findIndex(

                step =>
                    step.id ===
                        'aggregation_identity_validation'
            );

        const uploadIndex =
            job.steps.findIndex(

                step =>
                    step.id === 'upload_manifest'
            );

        assert.ok(

            validationIndex >= 0,

            'Aggregation identity validation is missing.'
        );

        assert.ok(

            uploadIndex > validationIndex,

            'Identity validation must precede manifest upload.'
        );

        assert.notEqual(

            job.steps[validationIndex]['continue-on-error'],

            true
        );

        assert.match(

            job.steps[uploadIndex].if,

            /steps\.aggregation_identity_validation\.outcome\s*==\s*'success'/
        );
    }
);

// ==========================================
// TRUSTED RELEASE SOURCE AND COMMIT ANCESTRY
// ==========================================

test(

    'PSC-063: trusted release source policy is enabled',

    () => {

        const config = JSON.parse(

            fs.readFileSync(

                PUBLICATION_SECURITY_CONFIG,

                'utf8'
            )
        );

        assert.equal(

            config.enabled,

            true
        );

        assert.equal(

            config.trustedBranch,

            'main'
        );

        assert.equal(

            config.releaseSource
                .requireTrustedBranchAncestry,

            true
        );

        assert.equal(

            config.releaseSource
                .allowUnmergedCommits,

            false
        );
    }
);

test(

    'PSC-064: official source checkout retrieves complete Git history',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'validate-execution'
            );

        const checkout = job.steps.find(

            step =>

                step.uses?.startsWith(
                    'actions/checkout@'
                )
        );

        assert.ok(

            checkout,

            'Official source checkout is missing.'
        );

        assert.equal(

            checkout.with.ref,

            '${{ github.sha }}'
        );

        assert.equal(

            checkout.with['fetch-depth'],

            0
        );

        assert.equal(

            checkout.with['persist-credentials'],

            false
        );
    }
);

test(

    'PSC-065: ancestry validation runs before execution context generation',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'validate-execution'
            );

        const authorizationIndex =
            job.steps.findIndex(

                step =>

                    step.id ===
                        'trusted_execution'
            );

        const checkoutIndex =
            job.steps.findIndex(

                step =>

                    step.uses?.startsWith(
                        'actions/checkout@'
                    )
            );

        const ancestryIndex =
            job.steps.findIndex(

                step =>

                    step.id ===
                        'release_source_validation'
            );

        const contextIndex =
            job.steps.findIndex(

                step =>

                    step.id ===
                        'execution_context'
            );

        assert.ok(authorizationIndex >= 0);

        assert.ok(

            checkoutIndex > authorizationIndex,

            'Checkout must follow trusted execution authorization.'
        );

        assert.ok(

            ancestryIndex > checkoutIndex,

            'Ancestry validation must follow checkout.'
        );

        assert.ok(

            contextIndex > ancestryIndex,

            'Ancestry validation must precede context generation.'
        );
    }
);

test(

    'PSC-066: ancestry validation cannot be bypassed',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'validate-execution'
            );

        const validation = job.steps.find(

            step =>

                step.id ===
                    'release_source_validation'
        );

        assert.ok(

            validation,

            'Release source validation is missing.'
        );

        assert.ok(

            validation['continue-on-error'] === undefined ||

            validation['continue-on-error'] === false,

            'Release source validation must not ignore failures.'
        );

        assert.equal(

            validation.if,

            undefined
        );

        assert.match(

            validation.run,

            /set -euo pipefail/
        );

        assert.match(

            validation.run,

            /git merge-base --is-ancestor/
        );

        assert.match(

            validation.run,

            /git rev-parse --is-shallow-repository/
        );

        assert.match(

            validation.run,

            /requireTrustedBranchAncestry == true/
        );

        assert.match(

            validation.run,

            /allowUnmergedCommits == false/
        );

        assert.match(

            validation.run,

            /exit 1/
        );

        assert.doesNotMatch(

            validation.run,

            /git merge-base[^\n]*\|\|\s*true/
        );
    }
);

test(

    'PSC-067: trusted release source outputs are exposed',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'validate-execution'
            );

        assert.equal(

            job.outputs.trusted_release_source,

            '${{ steps.release_source_validation.outputs.authorized }}'
        );

        assert.equal(

            job.outputs.release_ancestry_status,

            '${{ steps.release_source_validation.outputs.ancestry_status }}'
        );

        assert.equal(

            job.outputs.trusted_main_sha,

            '${{ steps.release_source_validation.outputs.trusted_main_sha }}'
        );
    }
);

test(

    'PSC-068: all downstream jobs require release source authorization',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const requiredJobs = [

            'official-end-to-end',

            'official-reporting-integration',

            'official-reporting-portal',

            'aggregate-official-results',

            'retain-official-history',

            'publish-official-reports'
        ];

        for (const jobId of requiredJobs) {

            const job =
                getRequiredWorkflowJob(

                    workflow,

                    jobId
                );

            assert.match(

                job.if,

                /needs\.validate-execution\.outputs\.trusted_release_source\s*==\s*'true'/,

                `${jobId} must require trusted release source authorization.`
            );

            assert.match(

                job.if,

                /needs\.validate-execution\.result\s*==\s*'success'/,

                `${jobId} must require successful execution validation.`
            );
        }
    }
);

test(

    'PSC-069: Git accepts release commit in trusted main history',

    t => {

        const history =
            createGitHistory(t);

        const result = runGit(

            history.root,

            [

                'merge-base',

                '--is-ancestor',

                history.trustedMainSha,

                history.trustedMainSha
            ]
        );

        assert.equal(

            result.status,

            0,

            result.stderr
        );
    }
);

test(

    'PSC-070: Git rejects release commit outside trusted main history',

    t => {

        const history =
            createGitHistory(t);

        const result = runGit(

            history.root,

            [

                'merge-base',

                '--is-ancestor',

                history.untrustedSha,

                history.trustedMainSha
            ]
        );

        assert.equal(

            result.status,

            1
        );
    }
);

test(

    'PSC-071: Git accepts older release commit in trusted main history',

    t => {

        const history =
            createGitHistory(t);

        const result = runGit(

            history.root,

            [

                'merge-base',

                '--is-ancestor',

                history.initialMainSha,

                history.trustedMainSha
            ]
        );

        assert.equal(

            result.status,

            0,

            result.stderr
        );
    }
);

test(

    'PSC-072: Git rejects unavailable release commit',

    t => {

        const history =
            createGitHistory(t);

        const result = runGit(

            history.root,

            [

                'merge-base',

                '--is-ancestor',

                'f'.repeat(40),

                history.trustedMainSha
            ]
        );

        assert.ok(

            Number.isInteger(result.status) &&

            result.status > 1,

            'An unavailable commit must produce a Git validation error.'
        );
    }
);

// ==========================================
// RELEASE SOURCE SECURITY CONFIGURATION
// ==========================================

test(

    'PSC-073: rejects missing release source security policy',

    () => {

        const config = createConfig();

        delete config.releaseSource;

        assert.throws(

            () => validateSecurityConfig(config),

            /Unsafe release source security configuration/i
        );
    }
);

test(

    'PSC-074: rejects disabled trusted branch ancestry validation',

    () => {

        const config = createConfig();

        config.releaseSource
            .requireTrustedBranchAncestry = false;

        assert.throws(

            () => validateSecurityConfig(config),

            /Unsafe release source security configuration/i
        );
    }
);

test(

    'PSC-075: rejects authorization of unmerged release commits',

    () => {

        const config = createConfig();

        config.releaseSource
            .allowUnmergedCommits = true;

        assert.throws(

            () => validateSecurityConfig(config),

            /Unsafe release source security configuration/i
        );
    }
);

test(

    'PSC-076: rejects an unauthorized trusted branch',

    () => {

        const config = createConfig();

        config.trustedBranch = 'feature/untrusted-release';

        assert.throws(

            () => validateSecurityConfig(config),

            /Invalid trusted publication configuration/i
        );
    }
);

// ==========================================
// HISTORICAL ARCHIVE SECURITY
// ==========================================

test(

    'PSC-077: accepts valid historical archive identifiers',

    () => {

        assert.equal(

            validateArchiveIdentifier(
                'run-100-attempt-1'
            ),

            'run-100-attempt-1'
        );
    }
);

test(

    'PSC-078: rejects unsafe historical archive identifiers',

    () => {

        for (const id of [

            '../archive',

            '../../main',

            '/archive',

            'run-0-attempt-1',

            'run-100-attempt-0',

            'run-100-attempt-1/extra',

            'run-100-attempt-1\\extra',

            'unknown',

            null
        ]) {

            assert.throws(

                () => validateArchiveIdentifier(id),

                /Invalid historical archive identifier/i
            );
        }
    }
);

test(

    'PSC-079: accepts identical archive inventories',

    () => {

        const existing = {

            'end-to-end/index.html': 'hash-a',

            'reporting-portal/index.html': 'hash-b'
        };

        const incoming = {

            'reporting-portal/index.html': 'hash-b',

            'end-to-end/index.html': 'hash-a'
        };

        assert.equal(

            assertIdenticalArchiveInventories(

                existing,

                incoming
            ),

            true
        );
    }
);

test(

    'PSC-080: rejects modified existing archive content',

    () => {

        assert.throws(

            () => assertIdenticalArchiveInventories(

                {

                    'index.html': 'original-hash'
                },

                {

                    'index.html': 'modified-hash'
                }
            ),

            /Existing archive content mismatch/i
        );
    }
);

test(

    'PSC-081: rejects deleted existing archive files',

    () => {

        assert.throws(

            () => assertIdenticalArchiveInventories(

                {

                    'index.html': 'hash-a',

                    'data.json': 'hash-b'
                },

                {

                    'index.html': 'hash-a'
                }
            ),

            /Existing archive content mismatch/i
        );
    }
);

test(

    'PSC-082: rejects additional existing archive files',

    () => {

        assert.throws(

            () => assertIdenticalArchiveInventories(

                {

                    'index.html': 'hash-a'
                },

                {

                    'index.html': 'hash-a',

                    'extra.json': 'hash-b'
                }
            ),

            /Existing archive content mismatch/i
        );
    }
);

test(

    'PSC-083: accepts consistent historical archive catalog',

    t => {

        const root = createWorkspace(t);

        const archiveRoot = path.join(
            root,
            'archives'
        );

        const entry = createProtectedArchive(
            archiveRoot
        );

        assert.doesNotThrow(

            () => validateArchiveCatalogConsistency(

                archiveRoot,

                [entry]
            )
        );
    }
);

test(

    'PSC-084: rejects missing registered historical archive',

    t => {

        const root = createWorkspace(t);

        const archiveRoot = path.join(
            root,
            'archives'
        );

        fs.mkdirSync(archiveRoot);

        assert.throws(

            () => validateArchiveCatalogConsistency(

                archiveRoot,

                [createArchiveEntry()]
            ),

            /Registered historical archive is missing/i
        );
    }
);

test(

    'PSC-085: rejects unregistered historical archive',

    t => {

        const root = createWorkspace(t);

        const archiveRoot = path.join(
            root,
            'archives'
        );

        createProtectedArchive(archiveRoot);

        assert.throws(

            () => validateArchiveCatalogConsistency(

                archiveRoot,

                []
            ),

            /Unregistered historical archive detected/i
        );
    }
);

test(

    'PSC-086: rejects duplicate historical archive identifiers',

    t => {

        const root = createWorkspace(t);

        const archiveRoot = path.join(
            root,
            'archives'
        );

        const entry = createProtectedArchive(
            archiveRoot
        );

        assert.throws(

            () => validateArchiveCatalogConsistency(

                archiveRoot,

                [
                    entry,
                    { ...entry }
                ]
            ),

            /Duplicate historical archive identifier/i
        );
    }
);

test(

    'PSC-087: identifies only authorized retention removals',

    () => {

        const first = createArchiveEntry('100');

        const second = createArchiveEntry('101');

        const third = createArchiveEntry('102');

        const removed =
            determineAuthorizedArchiveRemovals(

                [
                    first,
                    second,
                    third
                ],

                [
                    second,
                    third
                ]
            );

        assert.deepEqual(

            removed,

            ['run-100-attempt-1']
        );
    }
);

test(

    'PSC-088: archive integrity validation precedes publication',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'publish-official-reports'
            );

        const prepareIndex =
            job.steps.findIndex(

                step =>
                    step.id ===
                        'prepare_historical_reports'
            );

        const integrityIndex =
            job.steps.findIndex(

                step =>
                    step.id ===
                        'archive_integrity_validation'
            );

        const evidenceIndex =
            job.steps.findIndex(

                step =>
                    step.id ===
                        'publication_evidence_validation'
            );

        const uploadIndex =
            job.steps.findIndex(

                step =>
                    step.id ===
                        'upload_pages_artifact'
            );

        const deployIndex =
            job.steps.findIndex(

                step =>
                    step.id === 'deployment'
            );

        assert.ok(prepareIndex >= 0);

        assert.ok(
            integrityIndex > prepareIndex
        );

        assert.ok(
            evidenceIndex > integrityIndex
        );

        assert.ok(
            uploadIndex > evidenceIndex
        );

        assert.ok(
            deployIndex > uploadIndex
        );

        const validation =
            job.steps[integrityIndex];

        assert.ok(

            validation['continue-on-error'] === undefined ||

            validation['continue-on-error'] === false
        );

        assert.equal(

            validation.if,

            undefined
        );

        assert.match(

            validation.run,

            /set -euo pipefail/
        );
    }
);

test(

    'PSC-089: Pages upload and deployment require archive integrity validation',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'publish-official-reports'
            );

        for (const id of [

            'upload_pages_artifact',

            'deployment'

        ]) {

            const step = job.steps.find(

                step => step.id === id
            );

            assert.ok(

                step,

                `Missing publication step: ${id}`
            );

            assert.equal(

                typeof step.if,

                'string'
            );

            const condition = step.if

                .replace(/\s+/g, ' ')

                .trim();

            assert.equal(

                condition,

                getExpectedPublicationCondition(id),

                `${id} must require all mandatory publication validations.`
            );
        }
    }
);

test(

    'PSC-090: historical persistence requires successful archive integrity validation',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job =
            getRequiredWorkflowJob(

                workflow,

                'publish-official-reports'
            );

        const step = job.steps.find(

            step =>
                step.id === 'persist_allure_history'
        );

        assert.ok(

            step,

            'Historical persistence step is missing.'
        );

        const expectedCondition =
            getExpectedPublicationCondition(
                'persist_allure_history'
            );

        assert.equal(

            typeof step.if,

            'string'
        );

        assert.equal(

            step.if.replace(/\s+/g, ' ').trim(),

            expectedCondition,

            'Historical persistence must require successful evidence, archive integrity, publication security validation, and deployment.'
        );

        // ---------- Restricted Historical File Staging ----------

        assert.match(

            step.run,

            /git\s+-C\s+"\$STORE"\s+add\s+-A\s+--/,

            'Historical persistence must restrict staged files.'
        );

        assert.match(

            step.run,

            /archive-catalog\.json/
        );

        assert.match(

            step.run,

            /archives\//
        );

        // ---------- Prevent Unauthorized Force Pushes ----------

        const normalizedScript = step.run.replace(

            /\\\r?\n/g,

            ' '
        );

        assert.doesNotMatch(

            normalizedScript,

            /\bgit\b[^\r\n]*\bpush\b[^\r\n]*(?:--force(?:-with-lease|-if-includes)?|-f\b)/,

            'Historical persistence must not use force pushes.'
        );
    }
);

// ---------- Final Publication Security Validation ----------

test(
    'PSC-091: final publication security validation exists',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const steps = job.steps.filter(
            step => step.id === 'publication_security'
        );

        assert.equal(steps.length, 1);

        assert.match(
            steps[0].run,
            /node\s+\.github\/scripts\/reporting\/validate-publication-security\.js/
        );
    }
);

test(
    'PSC-092: final security validation precedes artifact inspection and deployment',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const orderedSteps = [
            'archive_integrity_validation',
            'publication_evidence_validation',
            'frontend_contract_validation',
            'unified_pages_validation',
            'publication_security',
            'inspect_pages_artifact',
            'configure_pages',
            'upload_pages_artifact',
            'superseded_execution_check',
            'upload_publication_recovery',
            'deployment',
            'persist_allure_history'
        ];

        let previousIndex = -1;

        for (const id of orderedSteps) {

            const index = job.steps.findIndex(
                step => step.id === id
            );

            assert.ok(
                index > previousIndex,
                `Missing or incorrectly ordered step: ${id}`
            );

            previousIndex = index;
        }
    }
);

test(
    'PSC-093: final security validation cannot be bypassed',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'publication_security'
        );

        assert.ok(step);

        assert.ok(
            step['continue-on-error'] === undefined ||
            step['continue-on-error'] === false
        );

        assert.equal(step.if, undefined);

        assert.match(
            step.run,
            /set -euo pipefail/
        );

        assert.doesNotMatch(
            step.run,
            /\|\|\s*true|\bexit\s+0\b/
        );
    }
);

// ---------- Security-Protected Publication Operations ----------

const SECURITY_PROTECTED_STEPS = [

    {
        testId: 'PSC-094',
        stepId: 'upload_pages_artifact',
        description:
            'Pages upload requires successful security validation'
    },

    {
        testId: 'PSC-095',
        stepId: 'deployment',
        description:
            'Pages deployment requires successful security validation'
    },

    {
        testId: 'PSC-096',
        stepId: 'upload_publication_recovery',
        description:
            'Recovery upload requires successful security validation'
    },

    {
        testId: 'PSC-097',
        stepId: 'persist_allure_history',
        description:
            'Historical persistence requires successful security validation'
    }
];

for (const entry of SECURITY_PROTECTED_STEPS) {

    test(

        `${entry.testId}: ${entry.description}`,

        () => {

            const workflow =
                loadWorkflowConfiguration(
                    OFFICIAL_WORKFLOW
                );

            const job =
                getRequiredWorkflowJob(

                    workflow,

                    'publish-official-reports'
                );

            const step = job.steps.find(

                item => item.id === entry.stepId
            );

            assert.ok(

                step,

                `Missing workflow step: ${entry.stepId}`
            );

            assert.equal(

                typeof step.if,

                'string',

                'Publication condition is missing.'
            );

            const actualCondition = step.if

                .replace(/\s+/g, ' ')

                .trim();

            assert.equal(

                actualCondition,

                getExpectedPublicationCondition(
                    entry.stepId
                ),

                `${entry.stepId} must require all mandatory publication validations.`
            );
        }
    );
}

test(
    'PSC-098: publication summary exposes security validation outcome',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry =>
                entry.name?.includes(
                    'Generate Unified Publication Summary'
                )
        );

        assert.ok(step);

        assert.equal(
            step.env.SECURITY_OUTCOME,
            "${{ steps.publication_security.outcome }}"
        );

        assert.match(
            step.run,
            /BLOCKED BY SECURITY VALIDATION/
        );

        assert.match(
            step.run,
            /Publication Security Validation/
        );

        assert.match(
            step.run,
            /\$\{SECURITY_OUTCOME:-skipped\}/
        );
    }
);

// ---------- Publication Security Diagnostics ----------

test(
    'PSC-099: publication security diagnostic upload exists',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const steps = job.steps.filter(
            step => step.id === 'upload_publication_security'
        );

        assert.equal(steps.length, 1);

        assert.equal(
            steps[0].uses,
            'actions/upload-artifact@v4'
        );
    }
);

test(
    'PSC-100: security diagnostics run immediately after security validation',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const securityIndex = job.steps.findIndex(
            step => step.id === 'publication_security'
        );

        const diagnosticsIndex = job.steps.findIndex(
            step => step.id === 'upload_publication_security'
        );

        const inspectionIndex = job.steps.findIndex(
            step => step.id === 'inspect_pages_artifact'
        );

        assert.ok(securityIndex >= 0);

        assert.equal(
            diagnosticsIndex,
            securityIndex + 1
        );

        assert.ok(
            inspectionIndex > diagnosticsIndex
        );
    }
);

test(
    'PSC-101: security diagnostics remain available after security failure',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'upload_publication_security'
        );

        assert.ok(step);

        const actualCondition = String(step.if)
            .replace(/^\s*\$\{\{\s*/, '')
            .replace(/\s*\}\}\s*$/, '')
            .replace(/\s+/g, ' ')
            .trim();

        assert.equal(
            actualCondition,
            "!cancelled() && " +
            "hashFiles('official-reporting-results/publication-security.json') != ''"
        );

        assert.equal(
            step['continue-on-error'],
            true
        );
    }
);

test(
    'PSC-102: security diagnostic upload uses restricted file scope',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'upload_publication_security'
        );

        assert.ok(step);

        assert.equal(
            step.with.path,
            'official-reporting-results/publication-security.json'
        );

        assert.equal(
            step.with.name,
            'publication-security-attempt-${{ github.run_attempt }}'
        );

        assert.equal(
            step.with['if-no-files-found'],
            'warn'
        );
    }
);

test(
    'PSC-103: security diagnostic retention is limited to seven days',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'upload_publication_security'
        );

        assert.ok(step);

        assert.equal(
            step.with['retention-days'],
            7
        );
    }
);

// ---------- Publication Security Summary ----------

test(
    'PSC-104: publication security summary runs after failure',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'publication_security_summary'
        );

        assert.ok(step);

        assert.equal(
            step.if,
            '${{ !cancelled() }}'
        );

        assert.match(
            step.run,
            /Security Status: PASSED/
        );

        assert.match(
            step.run,
            /Security Status: FAILED/
        );

        assert.match(
            step.run,
            /Security Status: NOT COMPLETED/
        );

        assert.match(
            step.run,
            /previously published website remains unchanged/
        );
    }
);

test(
    'PSC-105: publication security summary exposes diagnostic status and link',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.id === 'publication_security_summary'
        );

        assert.ok(step);

        assert.equal(
            step.env.SECURITY_OUTCOME,
            '${{ steps.publication_security.outcome }}'
        );

        assert.equal(
            step.env.DIAGNOSTICS_OUTCOME,
            '${{ steps.upload_publication_security.outcome }}'
        );

        assert.equal(
            step.env.DIAGNOSTICS_ARTIFACT_URL,
            '${{ steps.upload_publication_security.outputs.artifact-url }}'
        );

        assert.match(
            step.run,
            /Download Publication Security Diagnostics/
        );

        assert.match(
            step.run,
            /Artifact retention: 7 days/
        );

        assert.doesNotMatch(
            step.run,
            /\bcat\s+[^\n]*publication-security\.json/
        );
    }
);

test(
    'PSC-106: unified publication summary includes security diagnostics',
    () => {

        const workflow =
            loadWorkflowConfiguration(OFFICIAL_WORKFLOW);

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const step = job.steps.find(
            entry => entry.name?.includes(
                'Generate Unified Publication Summary'
            )
        );

        assert.ok(step);

        assert.equal(
            step.env.SECURITY_DIAGNOSTICS_OUTCOME,
            '${{ steps.upload_publication_security.outcome }}'
        );

        assert.equal(
            step.env.SECURITY_DIAGNOSTICS_ARTIFACT_URL,
            '${{ steps.upload_publication_security.outputs.artifact-url }}'
        );

        assert.match(
            step.run,
            /Security Diagnostics Upload/
        );

        assert.match(
            step.run,
            /Download Publication Security Diagnostics/
        );

        assert.match(
            step.run,
            /Security diagnostic artifact retention: 7 days/
        );
    }
);

// ==========================================
// REPOSITORY CODE OWNERSHIP
// ==========================================

test(
    'PSC-107: repository defines CODEOWNERS',

    () => {

        const file = path.join(
            ROOT_DIR,
            '.github',
            'CODEOWNERS'
        );

        assert.ok(
            fs.existsSync(file),
            'Repository CODEOWNERS file is missing.'
        );

        assert.ok(
            fs.statSync(file).isFile()
        );
    }
);

test(
    'PSC-108: security-sensitive files have designated owners',

    () => {

        const content = fs.readFileSync(
            path.join(ROOT_DIR, '.github', 'CODEOWNERS'),
            'utf8'
        );

        const requiredPaths = [
            '/.github/workflows/',
            '/.github/config/',
            '/.github/scripts/reporting/',
            '/.github/scripts/core/',
            '/.github/scripts/tests/publication-security.test.js'
        ];

        const entries = content
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line =>
                line && !line.startsWith('#')
            )
            .map(line => line.split(/\s+/));

        for (const requiredPath of requiredPaths) {

            assert.ok(
                entries.some(([pattern, ...owners]) =>
                    pattern === requiredPath &&
                    owners.some(owner => owner.startsWith('@'))
                ),
                `Missing code ownership: ${requiredPath}`
            );
        }
    }
);

test(
    'PSC-109: CODEOWNERS configuration has a designated owner',

    () => {

        const content = fs.readFileSync(
            path.join(ROOT_DIR, '.github', 'CODEOWNERS'),
            'utf8'
        );

        assert.match(
            content,
            /^\/\.github\/CODEOWNERS[ \t]+@\S+/m
        );
    }
);

test(
    'PSC-110: official publication uses the protected Pages environment',

    () => {

        const workflow =
            loadWorkflowConfiguration(
                OFFICIAL_WORKFLOW
            );

        const job = getRequiredWorkflowJob(
            workflow,
            'publish-official-reports'
        );

        const environment =
            typeof job.environment === 'string'
                ? job.environment
                : job.environment?.name;

        assert.equal(
            environment,
            'github-pages'
        );
    }
);

// ==========================================
// MULTI-SUITE DASHBOARD PUBLICATION SECURITY
// ==========================================

test(

    'PSC-111: safe multi-suite dashboard data is permitted',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/multi-suite-dashboard.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                overall: {

                    total: 35,

                    passed: 30,

                    failed: 1

                }
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(

            result.valid,

            true
        );

        assert.equal(

            result.scannedFiles,

            1
        );
    }
);

test(

    'PSC-112: sensitive information in multi-suite dashboard data blocks publication',

    t => {

        const stage = createWorkspace(t);

        const syntheticToken =
            'ghp_' + 'A'.repeat(36);

        writeFile(

            stage,

            'data/multi-suite-dashboard.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                accessToken: syntheticToken

            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(

            result.valid,

            false,

            'Sensitive dashboard data must block publication.'
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'GITHUB_TOKEN'
            ),

            'The security scanner must detect the synthetic GitHub token.'
        );
    }
);

// ==========================================
// DEDICATED SUITE RESULT PUBLICATION SECURITY
// ==========================================

test(

    'PSC-113: safe dedicated suite result data is permitted',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/suite-result-views.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                suites: [

                    {

                        suiteId: 'end-to-end',

                        tests: [

                            {

                                resultId: 'end-to-end-1',

                                testCaseId: 'SD-001',

                                testCaseIds: ['SD-001'],

                                title: 'Login with Valid Credentials',

                                module: 'Authentication',

                                status: 'PASSED',

                                durationMs: 1000,

                                failureClassification: null
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.scannedFiles,
            1
        );

        assert.equal(
            result.findingCount,
            0
        );
    }
);

test(

    'PSC-114: rejects sensitive content in dedicated suite result dataset',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/suite-result-views.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                suites: [

                    {

                        suiteId: 'end-to-end',

                        tests: [

                            {

                                testCaseId: 'SD-001',

                                title: 'ghp_' + 'A'.repeat(36),

                                module: 'Authentication',

                                status: 'FAILED'
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(

            result.valid,

            false,

            'Sensitive dedicated result data must block publication.'
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'GITHUB_TOKEN'
            ),

            'The synthetic GitHub token must be detected.'
        );
    }
);

test(

    'PSC-115: rejects bearer token in dedicated suite result metadata',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/suite-result-views.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                suites: [

                    {

                        suiteId: 'reporting-integration',

                        tests: [

                            {

                                testCaseId: 'SVI-001',

                                title: 'Synthetic validation',

                                module: 'Bearer ' + 'A'.repeat(32),

                                status: 'FAILED'
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'BEARER_TOKEN'
            ),

            'Bearer token content must be detected.'
        );
    }
);

test(

    'PSC-116: rejects private key content in dedicated suite result dataset',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/suite-result-views.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: true,

                suites: [

                    {

                        suiteId: 'reporting-portal',

                        tests: [

                            {

                                testCaseId: 'RPD-001',

                                title: '-----BEGIN PRIVATE KEY-----',

                                module: 'Portal Regression',

                                status: 'FAILED'
                            }
                        ]
                    }
                ]
            })
        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'PRIVATE_KEY'
            ),

            'Private key content must be detected.'
        );
    }
);

// ==========================================
// NORMALIZED INDIVIDUAL RESULT ARTIFACT SECURITY
// ==========================================

test(

    'PSC-117: rejects sensitive content in normalized individual result artifact',

    t => {

        const result = runSuiteArtifactScanner(t, {

            'individual-test-results.json':

                JSON.stringify({

                    schemaVersion: '1.0.0',

                    suiteId: 'end-to-end',

                    runner: 'PLAYWRIGHT',

                    tests: [

                        {

                            testCaseId: 'SD-001',

                            testCaseIds: ['SD-001'],

                            status: 'FAILED',

                            durationMs: 1000,

                            error: 'ghp_' + 'A'.repeat(36)
                        }
                    ]
                })
        });

        assert.equal(
            result.status,
            1
        );

        assert.match(

            result.stderr,

            /Official suite artifact security validation FAILED/
        );
    }
);

test(

    'PSC-118: accepts safe normalized individual result artifact',

    t => {

        const result = runSuiteArtifactScanner(t, {

            'individual-test-results.json':

                JSON.stringify({

                    schemaVersion: '1.0.0',

                    suiteId: 'end-to-end',

                    runner: 'PLAYWRIGHT',

                    identity: {

                        publicationId: 'qa-framework-123-1',

                        repository: REPOSITORY,

                        runId: '123',

                        runAttempt: '1',

                        commitSha: SHA,

                        executionType: 'SCHEDULED',

                        releaseTag: null
                    },

                    tests: [

                        {

                            testCaseId: 'SD-001',

                            testCaseIds: ['SD-001'],

                            status: 'PASSED',

                            durationMs: 1000
                        },

                        {

                            testCaseId: 'SD-002',

                            testCaseIds: ['SD-002'],

                            status: 'FAILED',

                            durationMs: 1500
                        }
                    ]
                })
        });

        assert.equal(

            result.status,

            0,

            result.stderr
        );

        assert.match(

            result.stdout,

            /Official suite artifact security validation passed/
        );
    }
);

// ==========================================
// HISTORICAL EXECUTION DATASET SECURITY
// ==========================================

test(

    'PSC-119: safe historical execution dataset is permitted',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/historical-executions.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                available: false,

                execution: null,

                historyUpdatedAt: null,

                executions: []

            })

        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.findingCount,
            0
        );
    }
);

test(

    'PSC-120: rejects sensitive token content in historical execution dataset',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/historical-executions.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                executions: [

                    {

                        diagnostic: 'ghp_' + 'A'.repeat(36)

                    }

                ]

            })

        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'GITHUB_TOKEN'

            )

        );
    }
);

test(

    'PSC-121: rejects private key content in historical execution dataset',

    t => {

        const stage = createWorkspace(t);

        writeFile(

            stage,

            'data/historical-executions.json',

            JSON.stringify({

                schemaVersion: '1.0.0',

                executions: [

                    {

                        diagnostic: '-----BEGIN PRIVATE KEY-----'

                    }

                ]

            })

        );

        const result =
            inspectPublicationFiles({ stage });

        assert.equal(
            result.valid,
            false
        );

        assert.ok(

            result.findings.some(

                finding =>
                    finding.rule === 'PRIVATE_KEY'

            )

        );
    }
);