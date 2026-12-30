// Individual Test Results Workflow Contract Tests

const { test } = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');

const path = require('node:path');

// ---------- Workflow Source ----------

const workflowPath = path.resolve(

    __dirname,

    '../../workflows/reusable-official-suite.yml'
);

const workflow = fs.readFileSync(

    workflowPath,

    'utf8'
);

// ---------- Workflow Step Utilities ----------

function getStep(stepId) {

    const steps = workflow.split(
        /^\s*- name:\s+/m
    );

    const step = steps.find(

        value => new RegExp(

            `^\\s+id:\\s*${stepId}\\s*$`,

            'm'

        ).test(value)
    );

    assert.ok(

        step,

        `Workflow step not found: ${stepId}`
    );

    return step;
}

// ---------- Validation Step ----------

test('IRW-001: individual results validation step exists', () => {

    const step = getStep(
        'individual_results_validation'
    );

    assert.match(
        step,
        /individual-test-results\.json/
    );

    assert.match(
        step,
        /suite-result\.json/
    );

    assert.match(
        step,
        /execution-context\.json/
    );
});

test('IRW-002: validation runs for passed and failed suite executions', () => {

    const step = getStep(
        'individual_results_validation'
    );

    assert.match(
        step,
        /steps\.suite_execution\.outcome\s*==\s*'success'/
    );

    assert.match(
        step,
        /steps\.suite_execution\.outcome\s*==\s*'failure'/
    );

    assert.match(
        step,
        /!cancelled\(\)/
    );
});

test('IRW-003: individual results validation cannot continue on error', () => {

    const step = getStep(
        'individual_results_validation'
    );

    assert.doesNotMatch(
        step,
        /^\s*continue-on-error:\s*true/m
    );
});

// ---------- Publication Identity ----------

test('IRW-004: validation verifies official publication identity', () => {

    const step = getStep(
        'individual_results_validation'
    );

    assert.match(
        step,
        /createPublicationIdentity/
    );

    assert.match(
        step,
        /individualResults\.identity/
    );

    assert.match(
        step,
        /GITHUB_REPOSITORY/
    );

    assert.match(
        step,
        /GITHUB_RUN_ID/
    );

    assert.match(
        step,
        /GITHUB_RUN_ATTEMPT/
    );

    assert.match(
        step,
        /SOURCE_SHA/
    );
});

// ---------- Result Reconciliation ----------

test('IRW-005: validation reconciles individual test metrics', () => {

    const step = getStep(
        'individual_results_validation'
    );

    assert.match(
        step,
        /buildIndividualTestResults/
    );

    assert.match(
        step,
        /validateIndividualResultCounts/
    );

    assert.match(
        step,
        /summary\.metrics/
    );
});

// ---------- Workflow Ordering ----------

test('IRW-006: validation occurs before artifact security and upload', () => {

    const validation = workflow.indexOf(
        'id: individual_results_validation'
    );

    const security = workflow.indexOf(
        'id: suite_artifact_security'
    );

    const upload = workflow.indexOf(
        'id: upload_suite_results'
    );

    assert.ok(validation >= 0);

    assert.ok(security > validation);

    assert.ok(upload > security);
});

// ---------- Security Enforcement ----------

test('IRW-007: artifact security requires individual results validation', () => {

    const step = getStep(
        'suite_artifact_security'
    );

    assert.match(

        step,

        /steps\.individual_results_validation\.outcome\s*==\s*'success'/
    );
});

// ---------- Artifact Upload Enforcement ----------

test('IRW-008: artifact upload requires validated individual results', () => {

    const step = getStep(
        'upload_suite_results'
    );

    assert.match(

        step,

        /steps\.individual_results_validation\.outcome\s*==\s*'success'/
    );

    assert.match(

        step,

        /steps\.suite_artifact_security\.outcome\s*==\s*'success'/
    );

    assert.match(

        step,

        /steps\.detailed_report\.outcome\s*==\s*'success'/
    );
});

test('IRW-009: existing suite artifact directory is retained', () => {

    const step = getStep(
        'upload_suite_results'
    );

    assert.ok(

        step.includes(

            'path: official-reporting-results/suites/${{ inputs.suite-id }}/'
        )
    );

    assert.ok(

        step.includes(

            'name: official-suite-${{ inputs.suite-id }}-attempt-${{ github.run_attempt }}'
        )
    );

    assert.match(
        step,
        /if-no-files-found:\s*error/
    );
});

// ---------- Workflow Summary ----------

test('IRW-010: workflow summary reports individual results validation', () => {

    assert.match(

        workflow,

        /Individual Test Results Validation/
    );

    assert.match(

        workflow,

        /INDIVIDUAL_RESULTS_OUTCOME/
    );
});

// ---------- Final Status Enforcement ----------

test('IRW-011: final enforcement requires successful individual results validation', () => {

    const marker = 'Enforce Official Suite Status';

    const position = workflow.lastIndexOf(marker);

    assert.ok(position >= 0);

    const enforcement = workflow.slice(position);

    assert.match(

        enforcement,

        /INDIVIDUAL_RESULTS_OUTCOME:\s*\$\{\{\s*steps\.individual_results_validation\.outcome\s*\}\}/
    );

    assert.match(

        enforcement,

        /"\$INDIVIDUAL_RESULTS_OUTCOME"\s*!=\s*"success"/
    );

    assert.match(

        enforcement,

        /exit 1/
    );
});