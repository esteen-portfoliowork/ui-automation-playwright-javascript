// QA Reporting Publication Security Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const {

    validateSecurityConfig,
    validateTrustedExecution,
    detectSensitiveContent,
    inspectPublicationFiles,
    hashFile,
    createFileInventory,
    validateArchiveIntegrity

} = require('../reporting/publication-security');

// ---------- Test Constants ----------

const REPOSITORY = 'example/qa-framework';

const SHA = 'a'.repeat(40);

// ---------- Security Configuration Fixture ----------

function createConfig() {

    return {

        schemaVersion: '1.0.0',

        enabled: true,

        trustedRepository: REPOSITORY,

        trustedWorkflow:
            '.github/workflows/official-reporting.yml',

        trustedBranch: 'main',

        allowedEvents: [
            'schedule',
            'push'
        ],

        allowedExecutionTypes: [
            'SCHEDULED',
            'RELEASE_TAG'
        ],

        releaseTagPattern:
            '^v[0-9]+\\.[0-9]+\\.[0-9]+$',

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

// ---------- Reusable Workflow Security Fixtures ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const REUSABLE_WORKFLOW = path.join(

    ROOT_DIR,

    '.github',

    'workflows',

    'reusable-official-suite.yml'
);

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