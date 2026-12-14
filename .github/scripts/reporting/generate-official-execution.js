// Generate Official Reporting Execution Metadata

// ---------- Imports ----------

const fs = require('node:fs');
const path = require('node:path');

const {
    createExecutionContext
} = require('../core/execution-context');

const {
    validatePublicationPolicyConfig
} = require('../core/reporting-publication-policy');

// ---------- Repository Paths ----------

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const CONFIG_PATH = path.join(
    ROOT_DIR,
    '.github/config/official-reporting.json'
);

const OUTPUT_DIRECTORY = path.join(
    ROOT_DIR,
    'official-reporting-results'
);

const OUTPUT_PATH = path.join(
    OUTPUT_DIRECTORY,
    'execution-context.json'
);

// ---------- Read JSON Object ----------

function readJsonObject(filePath) {

    const data = JSON.parse(
        fs.readFileSync(filePath, 'utf8')
    );

    if (
        data === null ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {

        throw new Error(
            `Expected a JSON object: ${filePath}`
        );
    }

    return data;
}

// ---------- Read GitHub Event Payload ----------

function readEventPayload(env) {

    if (!env.GITHUB_EVENT_PATH) {

        return {};
    }

    return readJsonObject(
        env.GITHUB_EVENT_PATH
    );
}


// ---------- Validate Official Reporting Configuration ----------

function validateOfficialConfig(config) {

    // Validate the centralized publication policy.

    const policyValidation =
        validatePublicationPolicyConfig(config);

    if (!policyValidation.valid) {

        throw new Error(
            `Invalid official reporting configuration: ${
                policyValidation.reason
            }`
        );
    }

    // Validate application execution settings.

    const execution = config.execution;

    if (
        !execution ||

        !['chromium', 'firefox', 'webkit']
            .includes(execution.browser) ||

        !['dev', 'qa', 'uat', 'prod']
            .includes(execution.environment) ||

        execution.mode !== 'headless' ||

        !Number.isInteger(execution.workers) ||

        execution.workers < 1 ||

        execution.workers > 8 ||

        !Number.isInteger(execution.retries) ||

        execution.retries < 0 ||

        execution.retries > 4 ||

        execution.excludedTag !== '@skip'
    ) {

        throw new Error(
            'Invalid official execution settings.'
        );
    }

    return config;
}

// ---------- Generate Execution Metadata ----------

function generateOfficialExecution({
    env = process.env,
    configPath = CONFIG_PATH,
    outputPath = OUTPUT_PATH
} = {}) {

    const config = validateOfficialConfig(
        readJsonObject(configPath)
    );

    const eventPayload =
        readEventPayload(env);

    const context = createExecutionContext({

        eventName:
            env.GITHUB_EVENT_NAME,

        ref:
            env.GITHUB_REF,

        sha:
            env.GITHUB_SHA,

        repository:
            env.GITHUB_REPOSITORY,

        workflow:
            env.GITHUB_WORKFLOW,

        runId:
            env.GITHUB_RUN_ID,

        runNumber:
            env.GITHUB_RUN_NUMBER,

        runAttempt:
            env.GITHUB_RUN_ATTEMPT,

        eventPayload,

        config
    });

    if (
        context.officialReportingEligible &&
        (
            !context.repository ||
            !context.runId ||
            !context.ref ||
            !/^[a-f0-9]{40}$/i.test(
                context.commitSha || ''
            )
        )
    ) {

        throw new Error(
            'Required official execution identity is missing or invalid.'
        );
    }

    const report = {

        ...context,

        executionSettings: {

            browser:
                config.execution.browser,

            environment:
                config.execution.environment,

            mode:
                config.execution.mode,

            workers:
                config.execution.workers,

            retries:
                config.execution.retries,

            excludedTag:
                config.execution.excludedTag
        }
    };

    fs.mkdirSync(
        path.dirname(outputPath),
        {
            recursive: true
        }
    );

    fs.writeFileSync(
        outputPath,
        JSON.stringify(report, null, 2) + '\n',
        'utf8'
    );

    return report;
}

// ---------- Write GitHub Actions Outputs ----------

function writeGitHubOutputs(
    report,
    outputFile = process.env.GITHUB_OUTPUT
) {

    if (!outputFile) {

        return;
    }

    const outputs = {

        execution_type:
            report.executionType,

        official_eligible:
            String(
                report.officialReportingEligible === true
            ),

        publication_eligible:
            String(
                report.publicationEligible === true
            ),

        historical_retention_eligible:
            String(
                report.historicalRetentionEligible === true
            ),

        publication_policy_status:
            report.publicationPolicy.status,

        publication_policy_version:
            report.publicationPolicy.policyVersion,

        publication_reason_code:
            report.publicationPolicy.reasonCode,

        publication_reason:
            report.publicationPolicy.reason,

        release_tag:
            report.releaseTag || '',

        commit_sha:
            report.commitSha || '',

        browser:
            report.executionSettings.browser,

        environment:
            report.executionSettings.environment,

        execution_mode:
            report.executionSettings.mode,

        workers:
            String(
                report.executionSettings.workers
            ),

        retries:
            String(
                report.executionSettings.retries
            ),

        excluded_tag:
            report.executionSettings.excludedTag
    };

    const lines = Object.entries(outputs).map(
        ([key, value]) => {

            if (/[\r\n]/.test(value)) {

                throw new Error(
                    `Invalid multiline workflow output: ${key}`
                );
            }

            return `${key}=${value}`;
        }
    );

    fs.appendFileSync(
        outputFile,
        lines.join('\n') + '\n',
        'utf8'
    );
}

// ---------- Print Execution Context ----------

function printExecutionContext(report) {

    console.log(
        '\n=========================================='
    );

    console.log(
        ' OFFICIAL REPORTING EXECUTION'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Execution type : ${report.executionType}`
    );

    console.log(
        `Official       : ${report.officialReportingEligible}`
    );

    console.log(
        `Publication eligible : ${report.publicationEligible}`
    );

    console.log(
        `Historical retention : ${report.historicalRetentionEligible}`
    );

    console.log(
        `Policy status        : ${report.publicationPolicy.status}`
    );

    console.log(
        `Policy version       : ${report.publicationPolicy.policyVersion}`
    );

    console.log(
        `Reason code          : ${report.publicationPolicy.reasonCode}`
    );

    console.log(
        `Event          : ${report.eventName}`
    );

    console.log(
        `Repository     : ${report.repository}`
    );

    console.log(
        `Workflow run   : ${report.runId}`
    );

    console.log(
        `Run attempt    : ${report.runAttempt}`
    );

    console.log(
        `Git ref        : ${report.ref}`
    );

    console.log(
        `Commit SHA     : ${report.commitSha}`
    );

    console.log(
        `Release tag    : ${report.releaseTag || 'N/A'}`
    );

    console.log(
        `Browser        : ${report.executionSettings.browser}`
    );

    console.log(
        `Environment    : ${report.executionSettings.environment}`
    );

    console.log(
        `Reason         : ${report.eligibilityReason}`
    );

    console.log(
        '=========================================='
    );
}

// ---------- CLI Execution ----------

if (require.main === module) {

    try {

        const report =
            generateOfficialExecution();

        writeGitHubOutputs(report);

        printExecutionContext(report);

        process.exitCode = 0;

    } catch (error) {

        console.error(
            `Official execution generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {
    readJsonObject,
    readEventPayload,
    validateOfficialConfig,
    generateOfficialExecution,
    writeGitHubOutputs,
    printExecutionContext
};