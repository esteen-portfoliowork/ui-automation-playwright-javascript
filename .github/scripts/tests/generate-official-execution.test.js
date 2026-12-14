// Official Execution Generator Regression Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    generateOfficialExecution,
    validateOfficialConfig,
    writeGitHubOutputs
} = require(
    '../reporting/generate-official-execution'
);

const CONFIG = require(
    '../../config/official-reporting.json'
);

// ---------- Test Helpers ----------

function createWorkspace(t) {

    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'official-execution-'
        )
    );

    t.after(() => {

        fs.rmSync(workspace, {
            recursive: true,
            force: true
        });
    });

    const configPath = path.join(
        workspace,
        'official-reporting.json'
    );

    const eventPath = path.join(
        workspace,
        'event.json'
    );

    const outputPath = path.join(
        workspace,
        'execution-context.json'
    );

    fs.writeFileSync(
        configPath,
        JSON.stringify(CONFIG)
    );

    fs.writeFileSync(
        eventPath,
        JSON.stringify({})
    );

    return {
        workspace,
        configPath,
        eventPath,
        outputPath
    };
}

function createEnvironment(workspace) {

    return {

        GITHUB_EVENT_NAME: 'schedule',

        GITHUB_REF: 'refs/heads/main',

        GITHUB_SHA: 'a'.repeat(40),

        GITHUB_REPOSITORY: 'example/repository',

        GITHUB_WORKFLOW:
            'Official Reporting Execution',

        GITHUB_RUN_ID: '123456',

        GITHUB_RUN_NUMBER: '10',

        GITHUB_RUN_ATTEMPT: '1',

        GITHUB_EVENT_PATH:
            workspace.eventPath
    };
}

// ---------- Scheduled Execution ----------

test('OEG-001: generates scheduled execution metadata', t => {

    const workspace =
        createWorkspace(t);

    const report =
        generateOfficialExecution({

            env: createEnvironment(workspace),

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        });

    assert.equal(
        report.executionType,
        'SCHEDULED'
    );

    assert.equal(
        report.officialReportingEligible,
        true
    );

    assert.equal(
        fs.existsSync(workspace.outputPath),
        true
    );
});

// ---------- Release Tag Execution ----------

test('OEG-002: generates release-tag metadata', t => {

    const workspace =
        createWorkspace(t);

    fs.writeFileSync(
        workspace.eventPath,
        JSON.stringify({
            created: true,
            deleted: false,
            forced: false
        })
    );

    const env =
        createEnvironment(workspace);

    env.GITHUB_EVENT_NAME = 'push';

    env.GITHUB_REF =
        'refs/tags/v0.8.0';

    const report =
        generateOfficialExecution({

            env,

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        });

    assert.equal(
        report.executionType,
        'RELEASE_TAG'
    );

    assert.equal(
        report.releaseTag,
        'v0.8.0'
    );

    assert.equal(
        report.officialReportingEligible,
        true
    );
});

// ---------- Invalid Release Tag ----------

test('OEG-003: marks invalid release tags as ineligible', t => {

    const workspace =
        createWorkspace(t);

    const env =
        createEnvironment(workspace);

    env.GITHUB_EVENT_NAME = 'push';

    env.GITHUB_REF =
        'refs/tags/v0.8.0-test';

    const report =
        generateOfficialExecution({

            env,

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        });

    assert.equal(
        report.officialReportingEligible,
        false
    );
});

// ---------- Missing Configuration ----------

test('OEG-004: rejects missing configuration', t => {

    const workspace =
        createWorkspace(t);

    assert.throws(
        () => generateOfficialExecution({

            env: createEnvironment(workspace),

            configPath: path.join(
                workspace.workspace,
                'missing.json'
            ),

            outputPath: workspace.outputPath
        }),
        /ENOENT/
    );
});

// ---------- Malformed Configuration ----------

test('OEG-005: rejects malformed configuration JSON', t => {

    const workspace =
        createWorkspace(t);

    fs.writeFileSync(
        workspace.configPath,
        '{"enabled":}'
    );

    assert.throws(
        () => generateOfficialExecution({

            env: createEnvironment(workspace),

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        }),
        SyntaxError
    );
});

// ---------- Invalid Execution Settings ----------

test('OEG-006: rejects invalid worker configuration', () => {

    const config =
        structuredClone(CONFIG);

    config.execution.workers = 0;

    assert.throws(
        () => validateOfficialConfig(config),
        /Invalid official execution settings/
    );
});

// ---------- Missing Execution Identity ----------

test('OEG-007: rejects missing official commit SHA', t => {

    const workspace =
        createWorkspace(t);

    const env =
        createEnvironment(workspace);

    delete env.GITHUB_SHA;

    assert.throws(
        () => generateOfficialExecution({

            env,

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        }),
        /execution identity/
    );
});

// ---------- GitHub Actions Outputs ----------

test('OEG-008: writes GitHub Actions outputs', t => {

    const workspace =
        createWorkspace(t);

    const report =
        generateOfficialExecution({

            env: createEnvironment(workspace),

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        });

    const githubOutput = path.join(
        workspace.workspace,
        'github-output.txt'
    );

    writeGitHubOutputs(
        report,
        githubOutput
    );

    const content = fs.readFileSync(
        githubOutput,
        'utf8'
    );

    assert.match(
        content,
        /execution_type=SCHEDULED/
    );

    assert.match(
        content,
        /official_eligible=true/
    );

    assert.match(
        content,
        /browser=chromium/
    );
});

// ---------- Output Safety ----------

test('OEG-009: rejects multiline GitHub Actions output values', t => {

    const workspace =
        createWorkspace(t);

    const report =
        generateOfficialExecution({

            env: createEnvironment(workspace),

            configPath: workspace.configPath,

            outputPath: workspace.outputPath
        });

    report.releaseTag =
        'v0.8.0\nunexpected_output=true';

    assert.throws(
        () => writeGitHubOutputs(
            report,
            path.join(
                workspace.workspace,
                'github-output.txt'
            )
        ),
        /Invalid multiline workflow output/
    );
});


// ---------- Publication Metadata Integration ----------

test('OEG-010: generates publication policy metadata', t => {

    const workspace = createWorkspace(t);

    const report = generateOfficialExecution({

        env: createEnvironment(workspace),

        configPath: workspace.configPath,

        outputPath: workspace.outputPath
    });

    assert.equal(
        report.publicationEligible,
        true
    );

    assert.equal(
        report.historicalRetentionEligible,
        true
    );

    assert.equal(
        report.publicationPolicy.status,
        'ELIGIBLE'
    );

    const saved = JSON.parse(
        fs.readFileSync(
            workspace.outputPath,
            'utf8'
        )
    );

    assert.deepEqual(
        saved.publicationPolicy,
        report.publicationPolicy
    );
});

test('OEG-011: exports publication policy workflow outputs', t => {

    const workspace = createWorkspace(t);

    const report = generateOfficialExecution({

        env: createEnvironment(workspace),

        configPath: workspace.configPath,

        outputPath: workspace.outputPath
    });

    const outputFile = path.join(
        workspace.workspace,
        'github-output.txt'
    );

    writeGitHubOutputs(
        report,
        outputFile
    );

    const content = fs.readFileSync(
        outputFile,
        'utf8'
    );

    assert.match(
        content,
        /^publication_eligible=true$/m
    );

    assert.match(
        content,
        /^historical_retention_eligible=true$/m
    );

    assert.match(
        content,
        /^publication_policy_status=ELIGIBLE$/m
    );

    assert.match(
        content,
        /^publication_reason_code=SCHEDULED_EXECUTION_ALLOWED$/m
    );
});

test('OEG-012: regular executions export false eligibility', t => {

    const workspace = createWorkspace(t);

    const env = createEnvironment(workspace);

    env.GITHUB_EVENT_NAME = 'push';

    env.GITHUB_REF = 'refs/heads/main';

    const report = generateOfficialExecution({

        env,

        configPath: workspace.configPath,

        outputPath: workspace.outputPath
    });

    assert.equal(
        report.publicationEligible,
        false
    );

    assert.equal(
        report.historicalRetentionEligible,
        false
    );

    const outputFile = path.join(
        workspace.workspace,
        'github-output.txt'
    );

    writeGitHubOutputs(
        report,
        outputFile
    );

    const content = fs.readFileSync(
        outputFile,
        'utf8'
    );

    assert.match(
        content,
        /^publication_eligible=false$/m
    );

    assert.match(
        content,
        /^historical_retention_eligible=false$/m
    );
});