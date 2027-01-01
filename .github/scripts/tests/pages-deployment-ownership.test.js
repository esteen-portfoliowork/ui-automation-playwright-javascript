// GitHub Pages Deployment Ownership Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const path = require('node:path');

const YAML = require('yaml');

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const WORKFLOW_DIRECTORY = path.join(

    ROOT_DIR,

    '.github/workflows'
);

const AUTHORITATIVE_WORKFLOW =
    'official-reporting.yml';

const REUSABLE_SUITE_WORKFLOW =
    'reusable-official-suite.yml';

// ---------- Mandatory Publication Security Conditions ----------

const REQUIRED_PUBLICATION_CONDITION = [

    "${{ success() &&",

    "steps.multi_suite_dashboard.outcome == 'success' &&",

    "steps.generate_suite_result_views.outcome == 'success' &&",

    "steps.generate_historical_execution_views.outcome == 'success' &&",

    "steps.publication_evidence_validation.outcome == 'success' &&",

    "steps.archive_integrity_validation.outcome == 'success' &&",

    "steps.verify_multi_suite_dashboard.outcome == 'success' &&",

    "steps.verify_suite_result_views.outcome == 'success' &&",

    "steps.verify_historical_execution_views.outcome == 'success' &&",

    "steps.publication_security.outcome == 'success' }}"

].join(' ');

const REQUIRED_DEPLOYMENT_CONDITION = [

    "${{ success() &&",

    "steps.multi_suite_dashboard.outcome == 'success' &&",

    "steps.generate_suite_result_views.outcome == 'success' &&",

    "steps.generate_historical_execution_views.outcome == 'success' &&",

    "steps.publication_evidence_validation.outcome == 'success' &&",

    "steps.archive_integrity_validation.outcome == 'success' &&",

    "steps.verify_multi_suite_dashboard.outcome == 'success' &&",

    "steps.verify_suite_result_views.outcome == 'success' &&",

    "steps.verify_historical_execution_views.outcome == 'success' &&",

    "steps.publication_security.outcome == 'success' &&",

    "steps.superseded_execution_check.outcome == 'success' &&",

    "steps.upload_pages_artifact.outcome == 'success' }}"

].join(' ');

const REQUIRED_HISTORY_PERSISTENCE_CONDITION = [

    "${{ success() &&",

    "steps.multi_suite_dashboard.outcome == 'success' &&",

    "steps.generate_suite_result_views.outcome == 'success' &&",

    "steps.generate_historical_execution_views.outcome == 'success' &&",

    "steps.publication_evidence_validation.outcome == 'success' &&",

    "steps.archive_integrity_validation.outcome == 'success' &&",

    "steps.verify_multi_suite_dashboard.outcome == 'success' &&",

    "steps.verify_suite_result_views.outcome == 'success' &&",

    "steps.verify_historical_execution_views.outcome == 'success' &&",

    "steps.publication_security.outcome == 'success' &&",

    "steps.deployment.outcome == 'success' }}"

].join(' ');

// ---------- Workflow Utilities ----------

function readWorkflows() {

    return fs.readdirSync(WORKFLOW_DIRECTORY)

        .filter(name =>
            /\.(yml|yaml)$/.test(name)
        )

        .map(name => ({

            name,

            content: fs.readFileSync(

                path.join(
                    WORKFLOW_DIRECTORY,
                    name
                ),

                'utf8'
            )
        }));
}

function countMatches(content, expression) {

    return [
        ...content.matchAll(expression)
    ].length;
}

function getOfficialWorkflow() {

    return fs.readFileSync(

        path.join(

            WORKFLOW_DIRECTORY,

            AUTHORITATIVE_WORKFLOW
        ),

        'utf8'
    );
}

function getPublicationJob() {

    const workflow =
        getOfficialWorkflow();

    const match = workflow.match(

        /^ {4}publish-official-reports:\s*$/m
    );

    assert.ok(

        match,

        'Authoritative publication job is missing.'
    );

    const remaining = workflow.slice(

        match.index + match[0].length
    );

    const nextJob = remaining.search(

        /^ {4}[A-Za-z0-9_-]+:\s*$/m
    );

    return nextJob === -1

        ? remaining

        : remaining.slice(0, nextJob);
}

function getPublicationStep(stepId) {

    const job = getPublicationJob();

    const steps = job.split(
        /(?=^ {12}- name:)/m
    );

    const step = steps.find(content =>

        content.split(/\r?\n/).some(line =>

            line.trim() === `id: ${stepId}`

        )

    );

    assert.ok(

        step,

        `Publication step is missing: ${stepId}`

    );

    return step;
}

// ---------- Structured Publication Workflow Utilities ----------

function getParsedPublicationJob() {

    const workflow = YAML.parse(
        getOfficialWorkflow()
    );

    assert.ok(

        workflow &&
        typeof workflow === 'object',

        'Official reporting workflow is invalid.'
    );

    const job =
        workflow.jobs?.['publish-official-reports'];

    assert.ok(

        job,

        'Authoritative publication job is missing.'
    );

    assert.ok(

        Array.isArray(job.steps),

        'Publication job steps are missing.'
    );

    return job;
}

function getParsedPublicationStep(stepId) {

    const job = getParsedPublicationJob();

    const matches = job.steps.filter(

        step => step.id === stepId
    );

    assert.equal(

        matches.length,

        1,

        `Expected exactly one publication step: ${stepId}`
    );

    return matches[0];
}

function normalizeWorkflowCondition(condition) {

    assert.equal(

        typeof condition,

        'string',

        'Workflow condition is missing or invalid.'
    );

    return condition
        .replace(/\s+/g, ' ')
        .trim();
}

function getPublicationStepCondition(stepId) {

    const step =
        getParsedPublicationStep(stepId);

    return normalizeWorkflowCondition(
        step.if
    );
}

function getPublicationStepIndex(stepId) {

    const job = getParsedPublicationJob();

    const matches = job.steps

        .map((step, index) => ({
            step,
            index
        }))

        .filter(entry =>
            entry.step.id === stepId
        );

    assert.equal(

        matches.length,

        1,

        `Expected exactly one publication step: ${stepId}`
    );

    return matches[0].index;
}

// ---------- Reusable Official Suite Utilities ----------

function getReusableSuiteWorkflow() {

    return fs.readFileSync(

        path.join(

            WORKFLOW_DIRECTORY,

            REUSABLE_SUITE_WORKFLOW
        ),

        'utf8'
    );
}

function getReusableSuiteSteps() {

    const workflow =
        getReusableSuiteWorkflow();

    return workflow.split(
        /(?=^ {12}- name:)/m
    ).filter(step =>
        /^ {12}- name:/m.test(step)
    );
}

function getReusableSuiteStep(stepId) {

    const step =
        getReusableSuiteSteps().find(content =>

            content.split(/\r?\n/).some(line =>

                line.trim() === `id: ${stepId}`
            )
        );

    assert.ok(

        step,

        `Reusable suite step is missing: ${stepId}`
    );

    return step;
}

function getReusableSuiteStepByName(name) {

    const step =
        getReusableSuiteSteps().find(content =>

            content.split(/\r?\n/).some(line =>

                line.trim() === `- name: ${name}`
            )
        );

    assert.ok(

        step,

        `Reusable suite step is missing: ${name}`
    );

    return step;
}

// ---------- Deployment Ownership ----------

test(

    'PDO-001: only one GitHub Pages deployment action exists',

    () => {

        const deployments = readWorkflows()

            .map(workflow => ({

                name: workflow.name,

                count: countMatches(

                    workflow.content,

                    /^\s*uses:\s*['"]?actions\/deploy-pages@/gm
                )
            }))

            .filter(workflow =>
                workflow.count > 0
            );

        assert.deepEqual(

            deployments,

            [
                {
                    name: AUTHORITATIVE_WORKFLOW,
                    count: 1
                }
            ]
        );
    }
);

test(

    'PDO-002: only one Pages artifact upload action exists',

    () => {

        const uploads = readWorkflows()

            .map(workflow => ({

                name: workflow.name,

                count: countMatches(

                    workflow.content,

                    /^\s*uses:\s*['"]?actions\/upload-pages-artifact@/gm
                )
            }))

            .filter(workflow =>
                workflow.count > 0
            );

        assert.deepEqual(

            uploads,

            [
                {
                    name: AUTHORITATIVE_WORKFLOW,
                    count: 1
                }
            ]
        );
    }
);

test(

    'PDO-003: legacy branch deployment actions are absent',

    () => {

        for (const workflow of readWorkflows()) {

            assert.doesNotMatch(

                workflow.content,

                /^\s*uses:\s*['"]?(?:peaceiris\/actions-gh-pages|JamesIves\/github-pages-deploy-action)@/gim,

                `Legacy deployment action in ${workflow.name}`
            );
        }
    }
);

test(

    'PDO-004: legacy dashboard deployment workflow is removed',

    () => {

        assert.equal(

            fs.existsSync(

                path.join(

                    WORKFLOW_DIRECTORY,

                    'deploy-pages.yml'
                )
            ),

            false
        );
    }
);

// ---------- Deployment Concurrency ----------

test(

    'PDO-005: Pages deployment uses shared concurrency group',

    () => {

        const job = getPublicationJob();

        assert.match(

            job,

            /^\s*group:\s*qa-reporting-pages\s*$/m
        );

        assert.match(

            job,

            /^\s*cancel-in-progress:\s*false\s*$/m
        );
    }
);

// ---------- Publication Eligibility ----------

test(

    'PDO-006: publication retains official eligibility and trusted execution guards',

    () => {

        const job =
            getParsedPublicationJob();

        const condition =
            normalizeWorkflowCondition(job.if);

        const requiredGuards = [

            "!cancelled()",

            "vars.QA_PUBLISH_DETAILED_REPORTS == 'true'",

            "needs.validate-execution.result == 'success'",

            "needs.validate-execution.outputs.trusted_execution == 'true'",

            "needs.validate-execution.outputs.trusted_release_source == 'true'",

            "needs.validate-execution.outputs.official_eligible == 'true'",

            "needs.validate-execution.outputs.publication_eligible == 'true'",

            "needs.validate-execution.outputs.historical_retention_eligible == 'true'",

            "needs.retain-official-history.result == 'success'"
        ];

        for (const guard of requiredGuards) {

            assert.ok(

                condition.includes(guard),

                `Missing publication guard: ${guard}`
            );
        }

        assert.doesNotMatch(

            condition,

            /\|\|/,

            'Publication eligibility must not contain alternative bypass conditions.'
        );
    }
);

// ---------- Unified Artifact ----------

test(

    'PDO-007: Pages artifact uses complete staging directory',

    () => {

        const job = getPublicationJob();

        assert.match(

            job,

            /^\s*path:\s*official-reporting-results\/pages\/?\s*$/m
        );
    }
);

// ---------- Validation Order ----------

test(

    'PDO-008: final publication validation precedes upload and deployment',

    () => {

        const job = getPublicationJob();

        const validation = job.indexOf(

            'validate-pages-publication.js'
        );

        const upload = job.indexOf(

            'actions/upload-pages-artifact@'
        );

        const deployment = job.indexOf(

            'actions/deploy-pages@'
        );

        assert.ok(
            validation >= 0
        );

        assert.ok(
            upload > validation
        );

        assert.ok(
            deployment > upload
        );
    }
);

// ---------- Unified Publication Evidence Validation ----------

test(

    'PDO-009: publication evidence validation precedes upload and deployment',

    () => {

        const job = getPublicationJob();

        const evidenceValidation = job.indexOf(

            'validate-publication-evidence.js'

        );

        const finalValidation = job.indexOf(

            'validate-pages-publication.js'

        );

        const upload = job.indexOf(

            'actions/upload-pages-artifact@'

        );

        const deployment = job.indexOf(

            'actions/deploy-pages@'

        );

        assert.ok(

            evidenceValidation >= 0,

            'Unified publication evidence validator is missing.'

        );

        assert.ok(

            finalValidation > evidenceValidation,

            'Evidence validation must precede final Pages validation.'

        );

        assert.ok(

            upload > finalValidation,

            'Pages artifact upload must follow publication validation.'

        );

        assert.ok(

            deployment > upload,

            'Pages deployment must follow artifact upload.'

        );
    }
);

// ---------- Publication Evidence Enforcement ----------

test(

    'PDO-010: Pages artifact upload requires all mandatory publication security validations',

    () => {

        const step =
            getParsedPublicationStep(
                'upload_pages_artifact'
            );

        assert.match(

            step.uses || '',

            /^actions\/upload-pages-artifact@/,

            'Pages artifact upload action is missing.'
        );

        assert.equal(

            getPublicationStepCondition(
                'upload_pages_artifact'
            ),

            REQUIRED_PUBLICATION_CONDITION,

            'Pages artifact upload must require successful dashboard generation, dedicated suite views generation, historical execution views generation, evidence validation, archive integrity validation, staged dataset verification, and publication security validation.'
        );
    }
);

// ---------- Protect GitHub Pages deployment ----------

test(

    'PDO-011: Pages deployment requires all mandatory publication security validations',

    () => {

        const step =
            getParsedPublicationStep(
                'deployment'
            );

        assert.match(

            step.uses || '',

            /^actions\/deploy-pages@/,

            'GitHub Pages deployment action is missing.'
        );

        assert.equal(

            getPublicationStepCondition(
                'deployment'
            ),

            REQUIRED_DEPLOYMENT_CONDITION,

            'Pages deployment must require successful dashboard, dedicated suite views, and historical execution views generation and verification, evidence validation, archive integrity validation, publication security, supersession validation, and artifact upload.'
        );
    }
);

// ---------- Prevent validation failure bypass ----------

test(

    'PDO-012: publication evidence validation cannot ignore failures',

    () => {

        const step = getPublicationStep(

            'publication_evidence_validation'

        );

        assert.match(

            step,

            /node\s+\.github\/scripts\/reporting\/validate-publication-evidence\.js/,

            'Publication evidence validation command is missing.'

        );

        assert.doesNotMatch(

            step,

            /^\s*continue-on-error:\s*(?!false\s*$).+/m,

            'Publication evidence validation must not ignore failures.'

        );

        assert.doesNotMatch(

            step,

            /^\s*if:\s*/m,

            'Publication evidence validation must not be conditionally skipped.'

        );

        assert.doesNotMatch(

            step,

            /\|\|\s*(?:true|exit\s+0)\b/,

            'Publication evidence validation must not suppress command failures.'

        );
    }
);

// ---------- Publication Validation Diagnostics ----------

test(

    'PDO-013: diagnostic artifact upload runs after validation failure',

    () => {

        const job = getPublicationJob();

        const step = getPublicationStep(

            'upload_publication_validation'

        );

        const validation = job.indexOf(

            'id: publication_evidence_validation'

        );

        const diagnostics = job.indexOf(

            'id: upload_publication_validation'

        );

        assert.ok(

            validation >= 0,

            'Publication evidence validation step is missing.'

        );

        assert.ok(

            diagnostics > validation,

            'Diagnostic upload must follow publication evidence validation.'

        );

        assert.match(

            step,

            /^\s*if:\s*\$\{\{\s*!cancelled\(\)\s*\}\}\s*$/m,

            'Diagnostic upload must execute even when validation fails.'

        );
    }
);

// ---------- Diagnostic upload must not block valid publication ----------

test(

    'PDO-014: diagnostic upload failure does not block valid publication',

    () => {

        const step = getPublicationStep(

            'upload_publication_validation'

        );

        assert.match(

            step,

            /^\s*continue-on-error:\s*true\s*$/m,

            'Diagnostic artifact upload must be non-blocking.'

        );

        assert.match(

            step,

            /^\s*if-no-files-found:\s*warn\s*$/m,

            'Missing diagnostic files must produce a warning.'

        );
    }
);

// ---------- Verify diagnostic artifact configuration ----------

test(

    'PDO-015: diagnostic artifact uses the correct path and retention',

    () => {

        const step = getPublicationStep(

            'upload_publication_validation'

        );

        assert.match(

            step,

            /^\s*uses:\s*actions\/upload-artifact@/m,

            'Diagnostic artifact upload action is missing.'

        );

        assert.match(

            step,

            /^\s*name:\s*publication-validation-attempt-\$\{\{\s*github\.run_attempt\s*\}\}\s*$/m,

            'Diagnostic artifact must identify the workflow run attempt.'

        );

        assert.match(

            step,

            /^\s*path:\s*official-reporting-results\/publication-validation\.json\s*$/m,

            'Diagnostic artifact path is incorrect.'

        );

        assert.match(

            step,

            /^\s*retention-days:\s*14\s*$/m,

            'Diagnostic artifact retention must be 14 days.'

        );
    }
);

// ---------- Publication Summary Failure Handling ----------

test(

    'PDO-016: publication summary executes after evidence or security validation failure',

    () => {

        const job =
            getParsedPublicationJob();

        const summaryIndex =
            job.steps.findIndex(

                step => step.name?.includes(
                    'Generate Unified Publication Summary'
                )
            );

        const deploymentIndex =
            getPublicationStepIndex(
                'deployment'
            );

        assert.ok(

            summaryIndex > deploymentIndex,

            'Unified publication summary must follow deployment.'
        );

        const summary =
            job.steps[summaryIndex];

        assert.equal(

            normalizeWorkflowCondition(
                summary.if
            ),

            '${{ !cancelled() }}',

            'Publication summary must execute even after failure.'
        );

        assert.match(

            summary.run,

            /BLOCKED BY EVIDENCE VALIDATION/,

            'Publication summary must identify evidence validation failures.'
        );

        assert.match(

            summary.run,

            /BLOCKED BY (?:PUBLICATION )?SECURITY VALIDATION/,

            'Publication summary must identify security validation failures.'
        );

        assert.equal(

            summary.env.SECURITY_OUTCOME,

            '${{ steps.publication_security.outcome }}'
        );

        assert.equal(

            summary.env.DIAGNOSTICS_ARTIFACT_URL,

            '${{ steps.upload_publication_validation.outputs.artifact-url }}'
        );

        assert.equal(

            summary.env.SECURITY_DIAGNOSTICS_ARTIFACT_URL,

            '${{ steps.upload_publication_security.outputs.artifact-url }}'
        );

        assert.match(

            summary.run,

            /Test Execution and Publication Status/
        );
    }
);

// ---------- Reusable Suite Publication Security ----------

test(

    'PDO-017: Allure attachment validation precedes report generation',

    () => {

        const step =
            getReusableSuiteStep(
                'detailed_report'
            );

        const validation = step.indexOf(
            'Public Attachment Validation'
        );

        const validationCommand = step.indexOf(
            'node - "$ALLURE_RESULTS"'
        );

        const generation = step.indexOf(
            'npx --no-install allure generate'
        );

        assert.ok(

            validation >= 0,

            'Allure attachment validation section is missing.'
        );

        assert.ok(

            validationCommand > validation,

            'Allure attachment validation command is missing.'
        );

        assert.ok(

            generation > validationCommand,

            'Allure report generation must follow attachment validation.'
        );

        assert.match(

            step,

            /set -euo pipefail/,

            'Detailed report generation must stop on command failure.'
        );

        assert.ok(

            step.includes(
                'Unapproved Allure attachment metadata detected.'
            ),

            'Allure attachment metadata protection is missing.'
        );
    }
);

test(

    'PDO-018: suite artifact security validation precedes artifact upload',

    () => {

        const workflow =
            getReusableSuiteWorkflow();

        const securityStep =
            getReusableSuiteStep(
                'suite_artifact_security'
            );

        const uploadStep =
            getReusableSuiteStep(
                'upload_suite_results'
            );

        const securityIndex =
            workflow.indexOf(securityStep);

        const uploadIndex =
            workflow.indexOf(uploadStep);

        assert.ok(

            securityIndex >= 0,

            'Suite artifact security validation is missing.'
        );

        assert.ok(

            uploadIndex > securityIndex,

            'Suite artifact upload must follow security validation.'
        );

        assert.match(

            securityStep,

            /detectSensitiveContent/,

            'Suite artifact security must inspect sensitive content.'
        );

        assert.match(

            uploadStep,

            /^\s*uses:\s*actions\/upload-artifact@/m,

            'Official suite artifact upload action is missing.'
        );
    }
);

test(

    'PDO-019: artifact upload requires validated individual results and security validation',

    () => {

        const step =
            getReusableSuiteStep(
                'upload_suite_results'
            );

        const conditionMatch = step.match(
            /^ {14}if:\s*>-\s*\r?\n([\s\S]*?)(?=^ {14}\w[\w-]*:)/m
        );

        assert.ok(

            conditionMatch,

            'Official suite artifact upload condition is missing.'
        );

        const condition =
            conditionMatch[1]
                .replace(/\s+/g, ' ')
                .trim();

        const expectedCondition = [

            "${{ !cancelled() &&",

            "steps.individual_results_validation.outcome == 'success' &&",

            "steps.suite_artifact_security.outcome == 'success' &&",

            "steps.detailed_report.outcome == 'success' &&",

            "(",

            "steps.suite_execution.outcome == 'success' ||",

            "steps.suite_execution.outcome == 'failure'",

            ") }}"

        ].join(' ');

        assert.equal(

            condition,

            expectedCondition,

            'Artifact upload must require valid individual results and secure reporting evidence.'
        );
    }
);

test(

    'PDO-020: artifact security validation cannot ignore failures',

    () => {

        const step =
            getReusableSuiteStep(
                'suite_artifact_security'
            );

        assert.doesNotMatch(

            step,

            /^\s*continue-on-error:\s*(?!false\s*$).+/m,

            'Suite artifact security validation must not ignore failures.'
        );

        assert.match(

            step,

            /set -euo pipefail/,

            'Security validation must stop on command failure.'
        );

        assert.match(

            step,

            /process\.exitCode\s*=\s*1\s*;/,

            'Security validation must return a failing exit code.'
        );

        assert.doesNotMatch(

            step,

            /\|\|\s*(?:true|exit\s+0)\b/,

            'Security validation must not suppress command failures.'
        );

        assert.match(

            step,

            /steps\.detailed_report\.outcome\s*==\s*'success'/,

            'Artifact security validation requires a successfully generated report.'
        );
    }
);

test(

    'PDO-021: official source and history checkouts do not persist credentials',

    () => {

        const sourceCheckout =
            getReusableSuiteStepByName(
                '📥 Checkout Official Source'
            );

        const historyCheckout =
            getReusableSuiteStepByName(
                '📥 Checkout Persistent Allure History'
            );

        for (const step of [

            sourceCheckout,

            historyCheckout

        ]) {

            assert.match(

                step,

                /^\s*uses:\s*actions\/checkout@/m,

                'Official checkout action is missing.'
            );

            assert.match(

                step,

                /^\s*persist-credentials:\s*false\s*$/m,

                'Official checkout must not persist repository credentials.'
            );
        }

        assert.match(

            sourceCheckout,

            /^\s*ref:\s*\$\{\{\s*inputs\.commit-sha\s*\}\}\s*$/m,

            'Official source checkout must use the authorized commit.'
        );

        assert.match(

            historyCheckout,

            /^\s*ref:\s*qa-allure-history\s*$/m,

            'Allure history checkout must use the authorized history branch.'
        );
    }
);

test(

    'PDO-022: final suite enforcement checks security outcome',

    () => {

        const step =
            getReusableSuiteStepByName(
                '🔒 Enforce Official Suite Status'
            );

        assert.match(

            step,

            /^\s*SECURITY_OUTCOME:\s*\$\{\{\s*steps\.suite_artifact_security\.outcome\s*\}\}\s*$/m,

            'Final enforcement must receive the security validation outcome.'
        );

        const securityCheck = step.indexOf(
            'if [[ "$SECURITY_OUTCOME" != "success" ]]; then'
        );

        const uploadCheck = step.indexOf(
            'if [[ "$UPLOAD_OUTCOME" != "success" ]]; then'
        );

        const executionCheck = step.indexOf(
            'if [[ "$TEST_OUTCOME" != "success" ]]; then'
        );

        assert.ok(

            securityCheck >= 0,

            'Final suite enforcement must reject unsuccessful security validation.'
        );

        assert.ok(

            uploadCheck > securityCheck,

            'Security enforcement must precede artifact availability enforcement.'
        );

        assert.ok(

            executionCheck > uploadCheck,

            'Artifact availability enforcement must precede test outcome enforcement.'
        );

        const securityBlock = step.slice(

            securityCheck,

            uploadCheck
        );

        assert.match(

            securityBlock,

            /\bexit\s+1\b/,

            'Unsuccessful security validation must fail the official suite.'
        );
    }
);

// ==========================================
// FINAL PUBLICATION SECURITY
// ==========================================

test(

    'PDO-023: final publication security validator exists',

    () => {

        const step =
            getParsedPublicationStep(
                'publication_security'
            );

        assert.equal(

            step.shell,

            'bash'
        );

        assert.match(

            step.run,

            /node\s+\.github\/scripts\/reporting\/validate-publication-security\.js/,

            'Final publication security validator is missing.'
        );
    }
);

test(

    'PDO-024: archive integrity validation precedes publication security',

    () => {

        const archiveIndex =
            getPublicationStepIndex(
                'archive_integrity_validation'
            );

        const evidenceIndex =
            getPublicationStepIndex(
                'publication_evidence_validation'
            );

        const securityIndex =
            getPublicationStepIndex(
                'publication_security'
            );

        assert.ok(

            archiveIndex < evidenceIndex,

            'Archive integrity validation must precede evidence validation.'
        );

        assert.ok(

            evidenceIndex < securityIndex,

            'Evidence validation must precede publication security.'
        );
    }
);

test(

    'PDO-025: final publication security precedes Pages upload and deployment',

    () => {

        const pagesValidationIndex =
            getPublicationStepIndex(
                'unified_pages_validation'
            );

        const securityIndex =
            getPublicationStepIndex(
                'publication_security'
            );

        const inspectionIndex =
            getPublicationStepIndex(
                'inspect_pages_artifact'
            );

        const uploadIndex =
            getPublicationStepIndex(
                'upload_pages_artifact'
            );

        const deploymentIndex =
            getPublicationStepIndex(
                'deployment'
            );

        assert.ok(

            pagesValidationIndex < securityIndex
        );

        assert.ok(

            securityIndex < inspectionIndex
        );

        assert.ok(

            inspectionIndex < uploadIndex
        );

        assert.ok(

            uploadIndex < deploymentIndex
        );
    }
);

test(

    'PDO-026: final publication security validation cannot ignore failures',

    () => {

        const step =
            getParsedPublicationStep(
                'publication_security'
            );

        assert.ok(

            step['continue-on-error'] === undefined ||
            step['continue-on-error'] === false,

            'Publication security must not ignore failures.'
        );

        assert.equal(

            step.if,

            undefined,

            'Publication security must not have a conditional bypass.'
        );

        assert.match(

            step.run,

            /set -euo pipefail/,

            'Publication security must stop on command failure.'
        );

        assert.doesNotMatch(

            step.run,

            /\|\|\s*(?:true|exit\s+0)\b/,

            'Publication security must not suppress command failures.'
        );
    }
);

// ==========================================
// SECURE PUBLICATION AND PERSISTENCE
// ==========================================

test(

    'PDO-027: recovery artifact upload requires successful publication security',

    () => {

        const step =
            getParsedPublicationStep(
                'upload_publication_recovery'
            );

        assert.match(

            step.uses || '',

            /^actions\/upload-artifact@/
        );

        assert.equal(

            getPublicationStepCondition(
                'upload_publication_recovery'
            ),

            REQUIRED_PUBLICATION_CONDITION,

            'Recovery artifacts must require all mandatory publication security validations.'
        );

        const securityIndex =
            getPublicationStepIndex(
                'publication_security'
            );

        const recoveryIndex =
            getPublicationStepIndex(
                'upload_publication_recovery'
            );

        const deploymentIndex =
            getPublicationStepIndex(
                'deployment'
            );

        assert.ok(

            recoveryIndex > securityIndex
        );

        assert.ok(

            recoveryIndex < deploymentIndex
        );
    }
);

test(

    'PDO-028: historical Allure persistence requires successful security and deployment',

    () => {

        assert.equal(

            getPublicationStepCondition(
                'persist_allure_history'
            ),

            REQUIRED_HISTORY_PERSISTENCE_CONDITION,

            'Historical Allure persistence must require all mandatory reporting generation and verification outcomes, publication security validation, and successful Pages deployment.'
        );

        const deploymentIndex =
            getPublicationStepIndex(
                'deployment'
            );

        const persistenceIndex =
            getPublicationStepIndex(
                'persist_allure_history'
            );

        assert.ok(

            persistenceIndex > deploymentIndex,

            'Historical Allure persistence must follow successful deployment.'
        );
    }
);

test(

    'PDO-029: publication uses the protected GitHub Pages environment',

    () => {

        const job =
            getParsedPublicationJob();

        const environment =

            typeof job.environment === 'string'

                ? job.environment

                : job.environment?.name;

        assert.equal(

            environment,

            'github-pages',

            'Publication must use the designated GitHub Pages environment.'
        );
    }
);

// ==========================================
// SECURITY FAILURE AND ARCHIVE PROTECTION
// ==========================================

test(

    'PDO-030: security diagnostics cannot bypass mandatory security enforcement',

    () => {

        const diagnostics =
            getParsedPublicationStep(
                'upload_publication_security'
            );

        assert.equal(

            diagnostics['continue-on-error'],

            true,

            'Security diagnostics must remain non-blocking.'
        );

        const security =
            getParsedPublicationStep(
                'publication_security'
            );

        assert.ok(

            security['continue-on-error'] === undefined ||
            security['continue-on-error'] === false,

            'Security validation must remain mandatory.'
        );

        for (const stepId of [

            'upload_pages_artifact',

            'upload_publication_recovery'

        ]) {

            assert.equal(

                getPublicationStepCondition(stepId),

                REQUIRED_PUBLICATION_CONDITION,

                `${stepId} must not bypass mandatory publication validation.`
            );
        }

        // ---------- Deployment Protection ----------

        assert.equal(

            getPublicationStepCondition(
                'deployment'
            ),

            REQUIRED_DEPLOYMENT_CONDITION,

            'Deployment must not bypass mandatory publication validation.'
        );

        // ---------- Historical Persistence Protection ----------

        assert.equal(

            getPublicationStepCondition(
                'persist_allure_history'
            ),

            REQUIRED_HISTORY_PERSISTENCE_CONDITION,

            'Historical persistence must not bypass mandatory publication validation.'
        );
    }
);

test(

    'PDO-031: official publication uses public reporting mode',

    () => {

        const job =
            getParsedPublicationJob();

        assert.equal(

            job.env?.QA_PUBLIC_REPORTING,

            'true',

            'Official publication must enable public-safe reporting mode.'
        );
    }
);

test(

    'PDO-032: historical persistence restricts Git staging and prohibits force pushes',

    () => {

        const step =
            getParsedPublicationStep(
                'persist_allure_history'
            );

        assert.equal(

            typeof step.run,

            'string'
        );

        const script =
            step.run.replace(

                /\\\r?\n/g,

                ' '
            );

        assert.match(

            script,

            /git\s+-C\s+"\$STORE"\s+add\s+-A\s+--\s+archive-catalog\.json\s+archives\//,

            'Historical persistence must stage only approved archive paths.'
        );

        assert.doesNotMatch(

            script,

            /\bgit\b[^\r\n]*\bpush\b[^\r\n]*(?:--force(?:-with-lease|-if-includes)?|-f\b)/,

            'Historical persistence must not use force pushes.'
        );
    }
);

// ==========================================
// CENTRALIZED MULTI-SUITE DASHBOARD
// ==========================================

test(

    'PDO-033: official multi-suite generation and verification precede security and Pages upload',

    () => {

        const archiveIndex =
            getPublicationStepIndex(
                'archive_integrity_validation'
            );

        const generationIndex =
            getPublicationStepIndex(
                'multi_suite_dashboard'
            );

        const evidenceIndex =
            getPublicationStepIndex(
                'publication_evidence_validation'
            );

        const pagesValidationIndex =
            getPublicationStepIndex(
                'unified_pages_validation'
            );

        const verificationIndex =
            getPublicationStepIndex(
                'verify_multi_suite_dashboard'
            );

        const securityIndex =
            getPublicationStepIndex(
                'publication_security'
            );

        const uploadIndex =
            getPublicationStepIndex(
                'upload_pages_artifact'
            );

        const deploymentIndex =
            getPublicationStepIndex(
                'deployment'
            );

        assert.ok(

            archiveIndex < generationIndex,

            'Dashboard generation must follow archive integrity validation.'
        );

        assert.ok(

            generationIndex < evidenceIndex,

            'Dashboard generation must precede publication evidence validation.'
        );

        assert.ok(

            evidenceIndex < pagesValidationIndex,

            'Publication evidence validation must precede Pages validation.'
        );

        assert.ok(

            pagesValidationIndex < verificationIndex,

            'Dashboard verification must follow unified Pages validation.'
        );

        assert.ok(

            verificationIndex < securityIndex,

            'Dashboard verification must precede publication security validation.'
        );

        assert.ok(

            securityIndex < uploadIndex,

            'Publication security must precede Pages artifact upload.'
        );

        assert.ok(

            uploadIndex < deploymentIndex,

            'Pages artifact upload must precede deployment.'
        );
    }
);

test(

    'PDO-034: official multi-suite dashboard generation uses the required command',

    () => {

        const step =
            getParsedPublicationStep(
                'multi_suite_dashboard'
            );

        assert.equal(

            step.run.trim(),

            'node .github/scripts/reporting/generate-multi-suite-dashboard.mjs',

            'Official multi-suite dashboard generation command is incorrect.'
        );

        assert.ok(

            step['continue-on-error'] === undefined ||
            step['continue-on-error'] === false,

            'Dashboard generation must not ignore failures.'
        );

        assert.equal(

            step.if,

            undefined,

            'Dashboard generation must not have a conditional bypass.'
        );
    }
);

test(

    'PDO-035: official multi-suite dashboard verification cannot ignore failures',

    () => {

        const step =
            getParsedPublicationStep(
                'verify_multi_suite_dashboard'
            );

        assert.equal(

            step.run.trim(),

            'node .github/scripts/reporting/generate-multi-suite-dashboard.mjs --check',

            'Dashboard verification must execute in check mode.'
        );

        assert.ok(

            step['continue-on-error'] === undefined ||
            step['continue-on-error'] === false,

            'Dashboard verification must not ignore failures.'
        );

        assert.equal(

            step.if,

            undefined,

            'Dashboard verification must not have a conditional bypass.'
        );
    }
);

test(

    'PDO-036: publication summary identifies multi-suite dashboard failures',

    () => {

        const job =
            getParsedPublicationJob();

        const summary = job.steps.find(

            step => step.name?.includes(
                'Generate Unified Publication Summary'
            )
        );

        assert.ok(

            summary,

            'Unified publication summary is missing.'
        );

        assert.equal(

            normalizeWorkflowCondition(summary.if),

            '${{ !cancelled() }}',

            'Publication summary must execute even after dashboard validation failure.'
        );

        assert.equal(

            summary.env?.MULTI_SUITE_GENERATION_OUTCOME,

            '${{ steps.multi_suite_dashboard.outcome }}',

            'Dashboard generation outcome must be available in the publication summary.'
        );

        assert.equal(

            summary.env?.MULTI_SUITE_VERIFICATION_OUTCOME,

            '${{ steps.verify_multi_suite_dashboard.outcome }}',

            'Dashboard verification outcome must be available in the publication summary.'
        );

        assert.match(

            summary.run,

            /BLOCKED BY MULTI-SUITE DASHBOARD GENERATION/,

            'Publication summary must identify dashboard generation failures.'
        );

        assert.match(

            summary.run,

            /BLOCKED BY MULTI-SUITE DASHBOARD VERIFICATION/,

            'Publication summary must identify dashboard verification failures.'
        );
    }
);

// ==========================================
// DEDICATED SUITE RESULT VIEWS PUBLICATION
// ==========================================

// ---------- Publication Ordering Utility ----------

function assertSuiteViewsPublicationOrder(first, second) {

    assert.ok(

        getPublicationStepIndex(first) <
            getPublicationStepIndex(second),

        `${first} must execute before ${second}.`
    );
}

// ---------- Mandatory Validation Utility ----------

function assertMandatorySuiteViewsStep(stepId) {

    const step =
        getParsedPublicationStep(stepId);

    assert.ok(

        step['continue-on-error'] === undefined ||

        step['continue-on-error'] === false,

        `${stepId} must not ignore failures.`
    );

    assert.equal(

        step.if,

        undefined,

        `${stepId} must not have a conditional bypass.`
    );

    assert.equal(

        step.shell,

        'bash'
    );

    assert.match(

        step.run,

        /set -euo pipefail/,

        `${stepId} must stop on command failure.`
    );

    assert.doesNotMatch(

        step.run,

        /\|\|\s*(?:true|exit\s+0)\b/,

        `${stepId} must not suppress command failures.`
    );

    return step;
}

// ---------- Dataset Generation ----------

test(

    'DSV-001: dedicated suite result views generation exists',

    () => {

        const step = getParsedPublicationStep(

            'generate_suite_result_views'
        );

        assert.equal(

            typeof step.run,

            'string',

            'Dedicated suite views generation script is missing.'
        );

        assert.match(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-suite-result-views\.js[ \t]*\r?$/m,

            'Dedicated suite views generation command is incorrect.'
        );

        assert.match(

            step.run,

            /official-reporting-results\/pages\/data\/suite-result-views\.json/,

            'Dedicated suite views must be generated inside the Pages staging directory.'
        );

        assert.doesNotMatch(

            step.run,

            /generate-suite-result-views\.js\s+--check/,

            'Generation must not execute in verification mode.'
        );
    }
);

test(

    'DSV-002: dedicated suite views generation cannot ignore errors',

    () => {

        assertMandatorySuiteViewsStep(

            'generate_suite_result_views'

        );
    }
);

test(

    'DSV-003: suite views generation follows multi-suite dashboard generation',

    () => {

        assertSuiteViewsPublicationOrder(

            'multi_suite_dashboard',

            'generate_suite_result_views'

        );
    }
);

test(

    'DSV-004: suite views generation precedes evidence validation',

    () => {

        assertSuiteViewsPublicationOrder(

            'generate_suite_result_views',

            'publication_evidence_validation'

        );
    }
);

// ---------- Dataset Verification ----------

test(

    'DSV-005: staged suite result views use check mode',

    () => {

        const step = getParsedPublicationStep(

            'verify_suite_result_views'
        );

        assert.equal(

            typeof step.run,

            'string',

            'Dedicated suite views verification script is missing.'
        );

        assert.match(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-suite-result-views\.js[ \t]+--check[ \t]*\r?$/m,

            'Staged suite result views must be verified in check mode.'
        );

        assert.doesNotMatch(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-suite-result-views\.js[ \t]*\r?$/m,

            'Verification must not regenerate the staged dataset.'
        );
    }
);

test(

    'DSV-006: staged suite views verification cannot ignore errors',

    () => {

        assertMandatorySuiteViewsStep(

            'verify_suite_result_views'

        );
    }
);

test(

    'DSV-007: suite views verification precedes publication security',

    () => {

        assertSuiteViewsPublicationOrder(

            'verify_multi_suite_dashboard',

            'verify_suite_result_views'

        );

        assertSuiteViewsPublicationOrder(

            'verify_suite_result_views',

            'publication_security'

        );
    }
);

test(

    'DSV-008: suite views verification precedes Pages artifact upload',

    () => {

        assertSuiteViewsPublicationOrder(

            'verify_suite_result_views',

            'upload_pages_artifact'

        );
    }
);

// ---------- Mandatory Publication Guards ----------

const SUITE_VIEWS_PROTECTED_STEPS = [

    {

        id: 'upload_pages_artifact',

        testId: 'DSV-009',

        condition: REQUIRED_PUBLICATION_CONDITION

    },

    {

        id: 'upload_publication_recovery',

        testId: 'DSV-010',

        condition: REQUIRED_PUBLICATION_CONDITION

    },

    {

        id: 'deployment',

        testId: 'DSV-011',

        condition: REQUIRED_DEPLOYMENT_CONDITION

    },

    {

        id: 'persist_allure_history',

        testId: 'DSV-012',

        condition: REQUIRED_HISTORY_PERSISTENCE_CONDITION

    }

];

for (const definition of SUITE_VIEWS_PROTECTED_STEPS) {

    test(

        `${definition.testId}: ${definition.id} requires validated suite result views`,

        () => {

            const condition =
                getPublicationStepCondition(
                    definition.id
                );

            assert.equal(

                condition,

                definition.condition,

                'Publication must retain every mandatory validation condition.'

            );

            assert.doesNotMatch(

                condition,

                /\|\|/,

                'Publication conditions must not contain alternative bypasses.'

            );
        }
    );
}

// ---------- Deployment Protection ----------

test(

    'DSV-013: deployment retains superseded execution protection',

    () => {

        const condition =
            getPublicationStepCondition(
                'deployment'
            );

        assert.ok(

            condition.includes(

                "steps.superseded_execution_check.outcome == 'success'"

            )
        );

        assert.ok(

            condition.includes(

                "steps.upload_pages_artifact.outcome == 'success'"

            )
        );

        assertSuiteViewsPublicationOrder(

            'superseded_execution_check',

            'deployment'

        );

        assertSuiteViewsPublicationOrder(

            'upload_pages_artifact',

            'deployment'

        );
    }
);

test(

    'DSV-014: historical persistence requires successful deployment',

    () => {

        const condition =
            getPublicationStepCondition(

                'persist_allure_history'

            );

        assert.ok(

            condition.includes(

                "steps.deployment.outcome == 'success'"

            )
        );

        assertSuiteViewsPublicationOrder(

            'deployment',

            'persist_allure_history'

        );
    }
);

// ---------- Unified Publication Summary Utility ----------

function getSuiteViewsPublicationSummary() {

    const job =
        getParsedPublicationJob();

    const matches = job.steps.filter(

        step => step.name?.includes(

            'Generate Unified Publication Summary'

        )
    );

    assert.equal(

        matches.length,

        1,

        'Expected exactly one unified publication summary.'

    );

    return matches[0];
}

// ---------- Publication Summary ----------

test(

    'DSV-015: publication summary exposes dedicated suite view outcomes',

    () => {

        const summary =
            getSuiteViewsPublicationSummary();

        assert.equal(

            normalizeWorkflowCondition(summary.if),

            '${{ !cancelled() }}'

        );

        assert.equal(

            summary.env?.SUITE_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_suite_result_views.outcome }}'

        );

        assert.equal(

            summary.env?.SUITE_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_suite_result_views.outcome }}'

        );

        assert.match(

            summary.run,

            /BLOCKED BY SUITE RESULT VIEWS GENERATION/

        );

        assert.match(

            summary.run,

            /BLOCKED BY SUITE RESULT VIEWS VERIFICATION/

        );

        assert.match(

            summary.run,

            /Dedicated Suite Result Views Generation/

        );

        assert.match(

            summary.run,

            /Dedicated Suite Result Views Verification/

        );
    }
);

test(

    'DSV-016: publication summary includes all dedicated result links',

    () => {

        const summary =
            getSuiteViewsPublicationSummary();

        for (const anchor of [

            '#suite-results',

            '#suite-end-to-end',

            '#suite-reporting-integration',

            '#suite-reporting-portal'

        ]) {

            assert.ok(

                summary.run.includes(anchor),

                `Missing dedicated result view link: ${anchor}`

            );
        }
    }
);

// ---------- Final Publication Enforcement ----------

test(

    'DSV-017: final publication enforcement requires suite views validation',

    () => {

        const step =
            getParsedPublicationStep(

                'enforce_publication_status'

            );

        assert.equal(

            normalizeWorkflowCondition(step.if),

            '${{ !cancelled() }}'

        );

        assert.equal(

            step.env?.SUITE_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_suite_result_views.outcome }}'

        );

        assert.equal(

            step.env?.SUITE_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_suite_result_views.outcome }}'

        );

        assert.match(

            step.run,

            /require_success\s+\\\s*"Dedicated suite result views generation"/

        );

        assert.match(

            step.run,

            /require_success\s+\\\s*"Dedicated suite result views verification"/

        );

        assert.match(

            step.run,

            /exit 1/

        );

        assert.ok(

            step['continue-on-error'] === undefined ||

            step['continue-on-error'] === false

        );

        assertSuiteViewsPublicationOrder(

            'deployment',

            'enforce_publication_status'

        );

        assertSuiteViewsPublicationOrder(

            'persist_allure_history',

            'enforce_publication_status'

        );
    }
);

// ---------- Additional Publication Protection ----------

test(

    'DSV-018: suite views generation follows archive integrity validation',

    () => {

        assertSuiteViewsPublicationOrder(

            'archive_integrity_validation',

            'generate_suite_result_views'

        );
    }
);

test(

    'DSV-019: suite views verification follows final Pages validation',

    () => {

        assertSuiteViewsPublicationOrder(

            'unified_pages_validation',

            'verify_suite_result_views'

        );
    }
);

test(

    'DSV-020: suite views verification precedes recovery artifact upload',

    () => {

        assertSuiteViewsPublicationOrder(

            'verify_suite_result_views',

            'upload_publication_recovery'

        );
    }
);

test(

    'DSV-021: suite views verification precedes historical persistence',

    () => {

        assertSuiteViewsPublicationOrder(

            'verify_suite_result_views',

            'persist_allure_history'

        );
    }
);

test(

    'DSV-022: security summary exposes dedicated suite validation outcomes',

    () => {

        const step =
            getParsedPublicationStep(

                'publication_security_summary'

            );

        assert.equal(

            step.env?.SUITE_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_suite_result_views.outcome }}'

        );

        assert.equal(

            step.env?.SUITE_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_suite_result_views.outcome }}'

        );

        assert.match(

            step.run,

            /Dedicated Suite Result Views Generation/

        );

        assert.match(

            step.run,

            /Dedicated Suite Result Views Verification/

        );
    }
);

// ==========================================
// REUSABLE SUITE INDIVIDUAL RESULT PROTECTION
// ==========================================

test(

    'DSV-023: individual result validation precedes security and artifact upload',

    () => {

        const workflow =
            getReusableSuiteWorkflow();

        const validation =
            getReusableSuiteStep(

                'individual_results_validation'
            );

        const security =
            getReusableSuiteStep(

                'suite_artifact_security'
            );

        const upload =
            getReusableSuiteStep(

                'upload_suite_results'
            );

        const validationIndex =
            workflow.indexOf(validation);

        const securityIndex =
            workflow.indexOf(security);

        const uploadIndex =
            workflow.indexOf(upload);

        assert.ok(

            validationIndex >= 0,

            'Individual result validation is missing.'
        );

        assert.ok(

            validationIndex < securityIndex,

            'Individual results must be validated before artifact security inspection.'
        );

        assert.ok(

            securityIndex < uploadIndex,

            'Artifact upload must follow security validation.'
        );
    }
);

test(

    'DSV-024: individual result validation cannot ignore failures',

    () => {

        const step =
            getReusableSuiteStep(

                'individual_results_validation'
            );

        assert.doesNotMatch(

            step,

            /^\s*continue-on-error:\s*(?!false\s*$).+/m,

            'Individual result validation must not ignore failures.'
        );

        assert.match(

            step,

            /set -euo pipefail/,

            'Individual result validation must stop on command failure.'
        );

        assert.doesNotMatch(

            step,

            /\|\|\s*(?:true|exit\s+0)\b/,

            'Individual result validation must not suppress command failures.'
        );

        assert.match(

            step,

            /individual-test-results\.json/,

            'Individual result validation must inspect the normalized test evidence.'
        );
    }
);

test(

    'DSV-025: suite artifact security requires validated individual results',

    () => {

        const workflow = YAML.parse(

            getReusableSuiteWorkflow()
        );

        const steps = Object.values(

            workflow.jobs || {}

        ).flatMap(job => job.steps || []);

        const matches = steps.filter(

            step => step.id === 'suite_artifact_security'
        );

        assert.equal(

            matches.length,

            1,

            'Expected exactly one suite artifact security step.'
        );

        const condition =
            normalizeWorkflowCondition(matches[0].if);

        assert.match(

            condition,

            /steps\.individual_results_validation\.outcome\s*==\s*'success'/,

            'Artifact security must require successful individual result validation.'
        );

        assert.match(

            condition,

            /steps\.detailed_report\.outcome\s*==\s*'success'/,

            'Artifact security must require a successfully generated detailed report.'
        );
    }
);

// ==========================================
// HISTORICAL EXECUTION AND RELEASE
// REPORTING VIEWS
// ==========================================

// ---------- Historical Execution Workflow Utilities ----------

function assertHistoricalPublicationOrder(
    beforeStepId,
    afterStepId
) {

    const beforeIndex =
        getPublicationStepIndex(beforeStepId);

    const afterIndex =
        getPublicationStepIndex(afterStepId);

    assert.ok(

        beforeIndex < afterIndex,

        `${beforeStepId} must precede ${afterStepId}.`

    );
}

function assertMandatoryHistoricalViewsStep(stepId) {

    const step =
        getParsedPublicationStep(stepId);

    assert.equal(

        step.shell,

        'bash',

        `${stepId} must use Bash.`

    );

    assert.ok(

        step['continue-on-error'] === undefined ||
        step['continue-on-error'] === false,

        `${stepId} must not ignore failures.`

    );

    assert.equal(

        step.if,

        undefined,

        `${stepId} must not be conditionally bypassed.`

    );

    assert.equal(

        typeof step.run,

        'string',

        `${stepId} must contain an execution script.`

    );

    assert.match(

        step.run,

        /^[ \t]*set -euo pipefail[ \t]*\r?$/m,

        `${stepId} must stop on command failures.`

    );

    assert.doesNotMatch(

        step.run,

        /\|\|\s*(?:true|exit\s+0)\b/,

        `${stepId} must not suppress command failures.`

    );
}

// ---------- Historical Execution Publication Order ----------

test(

    'HEW-001: historical views generation precedes evidence validation',

    () => {

        assertHistoricalPublicationOrder(

            'generate_suite_result_views',

            'generate_historical_execution_views'

        );

        assertHistoricalPublicationOrder(

            'generate_historical_execution_views',

            'publication_evidence_validation'

        );
    }
);

test(

    'HEW-002: historical views verification precedes publication security',

    () => {

        assertHistoricalPublicationOrder(

            'unified_pages_validation',

            'verify_historical_execution_views'

        );

        assertHistoricalPublicationOrder(

            'verify_suite_result_views',

            'verify_historical_execution_views'

        );

        assertHistoricalPublicationOrder(

            'verify_historical_execution_views',

            'publication_security'

        );
    }
);

// ---------- Mandatory Historical Publication Guards ----------

const HISTORICAL_VIEWS_PROTECTED_STEPS = [

    {

        id: 'upload_pages_artifact',

        condition: REQUIRED_PUBLICATION_CONDITION

    },

    {

        id: 'upload_publication_recovery',

        condition: REQUIRED_PUBLICATION_CONDITION

    },

    {

        id: 'deployment',

        condition: REQUIRED_DEPLOYMENT_CONDITION

    },

    {

        id: 'persist_allure_history',

        condition: REQUIRED_HISTORY_PERSISTENCE_CONDITION

    }

];

test(

    'HEW-003: all protected publication operations require validated historical views',

    () => {

        for (const definition of HISTORICAL_VIEWS_PROTECTED_STEPS) {

            const condition =
                getPublicationStepCondition(
                    definition.id
                );

            assert.equal(

                condition,

                definition.condition,

                `${definition.id} must retain all mandatory publication conditions.`

            );

            assert.ok(

                condition.includes(

                    "steps.generate_historical_execution_views.outcome == 'success'"

                ),

                `${definition.id} must require successful historical views generation.`

            );

            assert.ok(

                condition.includes(

                    "steps.verify_historical_execution_views.outcome == 'success'"

                ),

                `${definition.id} must require successful historical views verification.`

            );

            assert.doesNotMatch(

                condition,

                /\|\|/,

                `${definition.id} must not contain alternative bypass conditions.`

            );

            assertHistoricalPublicationOrder(

                'verify_historical_execution_views',

                definition.id

            );
        }
    }
);

// ---------- Prevent Historical Validation Failure Bypass ----------

test(

    'HEW-004: historical views generation cannot ignore failures',

    () => {

        assertMandatoryHistoricalViewsStep(

            'generate_historical_execution_views'

        );
    }
);

test(

    'HEW-005: historical views verification cannot ignore failures',

    () => {

        assertMandatoryHistoricalViewsStep(

            'verify_historical_execution_views'

        );
    }
);

// ---------- Final Historical Publication Enforcement ----------

test(

    'HEW-006: final publication enforcement requires historical views generation',

    () => {

        const step =
            getParsedPublicationStep(

                'enforce_publication_status'

            );

        assert.equal(

            normalizeWorkflowCondition(step.if),

            '${{ !cancelled() }}'

        );

        assert.equal(

            step.env?.HISTORICAL_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_historical_execution_views.outcome }}'

        );

        assert.match(

            step.run,

            /require_success\s+\\\s*"Historical execution views generation"\s+\\\s*"\$HISTORICAL_VIEWS_GENERATION_OUTCOME"/,

            'Final enforcement must check the historical generation outcome.'

        );

        assert.match(

            step.run,

            /if\s+\[\[\s*"\$FAILED"\s+-ne\s+0\s*\]\];\s*then[\s\S]*?\bexit\s+1\b/,

            'Unsuccessful publication must return a failing exit code.'

        );

        assert.ok(

            step['continue-on-error'] === undefined ||
            step['continue-on-error'] === false

        );
    }
);

test(

    'HEW-007: final publication enforcement requires historical views verification',

    () => {

        const step =
            getParsedPublicationStep(

                'enforce_publication_status'

            );

        assert.equal(

            step.env?.HISTORICAL_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_historical_execution_views.outcome }}'

        );

        assert.match(

            step.run,

            /require_success\s+\\\s*"Historical execution views verification"\s+\\\s*"\$HISTORICAL_VIEWS_VERIFICATION_OUTCOME"/,

            'Final enforcement must check the historical verification outcome.'

        );

        assert.match(

            step.run,

            /if\s+\[\[\s*"\$outcome"\s*!=\s*"success"\s*\]\];\s*then[\s\S]*?\bFAILED=1\b/,

            'The enforcement helper must record unsuccessful outcomes.'

        );

        assertHistoricalPublicationOrder(

            'persist_allure_history',

            'enforce_publication_status'

        );
    }
);

// ---------- Historical Dataset Verification Mode ----------

test(

    'HEW-008: staged historical execution views use read-only check mode',

    () => {

        const step =
            getParsedPublicationStep(

                'verify_historical_execution_views'

            );

        assert.equal(

            typeof step.run,

            'string'

        );

        assert.match(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-historical-execution-views\.mjs[ \t]+--check[ \t]*\r?$/m,

            'Historical execution views must be verified using check mode.'

        );

        assert.doesNotMatch(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-historical-execution-views\.mjs[ \t]*\r?$/m,

            'Verification must not regenerate the staged dataset.'

        );
    }
);

// ---------- Historical Archive Preparation Protection ----------

test(

    'HEW-009: historical views generation follows archive preparation and integrity validation',

    () => {

        assertHistoricalPublicationOrder(

            'prepare_official_reports',

            'generate_historical_execution_views'

        );

        assertHistoricalPublicationOrder(

            'prepare_historical_reports',

            'generate_historical_execution_views'

        );

        assertHistoricalPublicationOrder(

            'archive_integrity_validation',

            'generate_historical_execution_views'

        );
    }
);

// ---------- Historical Dataset Generation ----------

test(

    'HEW-010: historical execution views generate the required staged dataset',

    () => {

        const step =
            getParsedPublicationStep(

                'generate_historical_execution_views'

            );

        assert.equal(

            typeof step.run,

            'string'

        );

        assert.match(

            step.run,

            /^[ \t]*node[ \t]+\.github\/scripts\/reporting\/generate-historical-execution-views\.mjs[ \t]*\r?$/m,

            'Historical execution views generation command is incorrect.'

        );

        assert.match(

            step.run,

            /official-reporting-results\/pages\/data\/historical-executions\.json/,

            'Historical dataset must be generated inside the Pages staging directory.'

        );

        assert.doesNotMatch(

            step.run,

            /generate-historical-execution-views\.mjs\s+--check/,

            'Generation must not execute in verification mode.'

        );

        assert.match(

            step.run,

            /!\s+-f\s+"\$DATASET"/,

            'Generation must reject a missing dataset.'

        );

        assert.match(

            step.run,

            /!\s+-s\s+"\$DATASET"/,

            'Generation must reject an empty dataset file.'

        );

        assert.match(

            step.run,

            /-L\s+"\$DATASET"/,

            'Generation must reject symbolic links.'

        );

        assert.match(

            step.run,

            /\bexit\s+1\b/,

            'Invalid historical datasets must fail generation.'

        );
    }
);

// ---------- Historical Execution Publication Summary ----------

test(

    'HEW-011: publication summary exposes historical execution reporting outcomes',

    () => {

        const summary =
            getSuiteViewsPublicationSummary();

        assert.equal(

            normalizeWorkflowCondition(summary.if),

            '${{ !cancelled() }}'

        );

        assert.equal(

            summary.env?.HISTORICAL_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_historical_execution_views.outcome }}'

        );

        assert.equal(

            summary.env?.HISTORICAL_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_historical_execution_views.outcome }}'

        );

        assert.match(

            summary.run,

            /BLOCKED BY HISTORICAL EXECUTION VIEWS GENERATION/,

            'Summary must identify historical generation failures.'

        );

        assert.match(

            summary.run,

            /BLOCKED BY HISTORICAL EXECUTION VIEWS VERIFICATION/,

            'Summary must identify historical verification failures.'

        );

        assert.match(

            summary.run,

            /Historical Execution Views Generation/

        );

        assert.match(

            summary.run,

            /Historical Execution Views Verification/

        );

        assert.match(

            summary.run,

            /Historical Execution and Release Reporting/

        );

        assert.match(

            summary.run,

            /#history/,

            'Summary must include the historical reporting navigation link.'

        );
    }
);

// ---------- Historical Execution Security Summary ----------

test(

    'HEW-012: publication security summary exposes historical validation outcomes',

    () => {

        const step =
            getParsedPublicationStep(

                'publication_security_summary'

            );

        assert.equal(

            step.env?.HISTORICAL_VIEWS_GENERATION_OUTCOME,

            '${{ steps.generate_historical_execution_views.outcome }}'

        );

        assert.equal(

            step.env?.HISTORICAL_VIEWS_VERIFICATION_OUTCOME,

            '${{ steps.verify_historical_execution_views.outcome }}'

        );

        assert.match(

            step.run,

            /Historical Execution Views Generation/,

            'Security summary must expose the generation outcome.'

        );

        assert.match(

            step.run,

            /Historical Execution Views Verification/,

            'Security summary must expose the verification outcome.'

        );
    }
);