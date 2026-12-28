// GitHub Pages Deployment Ownership Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const path = require('node:path');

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

    'PDO-006: publication retains official eligibility guards',

    () => {

        const job = getPublicationJob();

        const requiredGuards = [

            "!cancelled()",

            "vars.QA_PUBLISH_DETAILED_REPORTS == 'true'",

            "needs.validate-execution.result == 'success'",

            "needs.validate-execution.outputs.official_eligible == 'true'",

            "needs.validate-execution.outputs.publication_eligible == 'true'",

            "needs.retain-official-history.result == 'success'"
        ];

        for (const guard of requiredGuards) {

            assert.ok(

                job.includes(guard),

                `Missing publication guard: ${guard}`
            );
        }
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

    'PDO-010: Pages artifact upload requires successful evidence validation',

    () => {

        const step = getPublicationStep(

            'upload_pages_artifact'

        );

        assert.match(

            step,

            /^\s*uses:\s*actions\/upload-pages-artifact@/m,

            'Pages artifact upload action is missing.'

        );

        assert.match(

            step,

            /^\s*if:\s*\$\{\{\s*success\(\)\s*&&\s*steps\.publication_evidence_validation\.outcome\s*==\s*'success'\s*\}\}\s*$/m,

            'Pages artifact upload must require successful publication evidence validation.'

        );
    }
);

// ---------- Protect GitHub Pages deployment ----------

test(

    'PDO-011: Pages deployment requires successful evidence validation',

    () => {

        const step = getPublicationStep(

            'deployment'

        );

        assert.match(

            step,

            /^\s*uses:\s*actions\/deploy-pages@/m,

            'GitHub Pages deployment action is missing.'

        );

        assert.match(

            step,

            /^\s*if:\s*\$\{\{\s*success\(\)\s*&&\s*steps\.publication_evidence_validation\.outcome\s*==\s*'success'\s*\}\}\s*$/m,

            'GitHub Pages deployment must require successful publication evidence validation.'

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

    'PDO-016: publication summary executes even after validation failure',

    () => {

        const job = getPublicationJob();

        const summaryStart = job.indexOf(

            '- name: 📝 Generate Unified Publication Summary'

        );

        const deployment = job.indexOf(

            'id: deployment'

        );

        assert.ok(

            summaryStart >= 0,

            'Unified publication summary is missing.'

        );

        assert.ok(

            deployment >= 0 && summaryStart > deployment,

            'Unified publication summary must follow deployment.'

        );

        const summary = job.slice(summaryStart);

        assert.match(

            summary,

            /^\s*if:\s*\$\{\{\s*!cancelled\(\)\s*\}\}\s*$/m,

            'Publication summary must execute even after failure.'

        );

        assert.ok(

            summary.includes(

                'BLOCKED BY EVIDENCE VALIDATION'

            ),

            'Publication summary must identify evidence validation failures.'

        );

        assert.ok(

            summary.includes(

                'steps.upload_publication_validation.outputs.artifact-url'

            ),

            'Publication summary must expose the diagnostic artifact URL.'

        );

        assert.ok(

            summary.includes(

                'Test Execution and Publication Status'

            ),

            'Publication summary must distinguish test and publication outcomes.'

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

    'PDO-019: artifact upload requires successful security validation',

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

            'Artifact upload must require valid and secure reporting evidence.'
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