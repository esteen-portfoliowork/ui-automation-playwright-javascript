const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
    SCENARIOS
} = require('./fixtures/reporting-scenarios');

const {
    runScenario,
    runGenerator
} = require('./helpers/pipeline-runner');

const {
    readDashboard
} = require('./helpers/artifact-reader');

const {
    assertMetricAvailability
} = require('./helpers/integration-assertions');


// ==================================================
// Shared adapter regeneration
// ==================================================

function regenerateDashboard(
    workspace,
    env
) {

    runGenerator(

        workspace,

        'reporting/generate-dashboard-data.js',

        env

    );

    return readDashboard(workspace);

}


// ==================================================
// AI-001 — Missing risk analysis
// ==================================================

test(
    'AI-001: handles missing risk analysis source',
    (t) => {

        const {
            workspace,
            env
        } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        fs.rmSync(
            path.join(workspace, 'risk-analysis.json')
        );

        const dashboard = regenerateDashboard(
            workspace,
            env
        );

        assert.equal(

            dashboard.availability.riskAnalysis,

            false

        );

        assert.equal(

            dashboard.availability.qualityScoring,

            true

        );

        assertMetricAvailability(dashboard);

    }
);


// ==================================================
// AI-002 — Malformed risk analysis
// ==================================================

test(
    'AI-002: handles malformed reporting JSON',
    (t) => {

        const {
            workspace,
            env
        } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        fs.writeFileSync(

            path.join(
                workspace,
                'risk-analysis.json'
            ),

            '{ invalid JSON'

        );

        const dashboard = regenerateDashboard(
            workspace,
            env
        );

        assert.equal(

            dashboard.availability.riskAnalysis,

            false

        );

        assert.ok(

            Object.keys(dashboard.sourceErrors).length > 0,

            'Source-specific error should be reported.'

        );

        assertMetricAvailability(dashboard);

    }
);


// ==================================================
// AI-003 — Missing authoritative quality data
// ==================================================

test(
    'AI-003: missing quality data cannot fabricate metrics',
    (t) => {

        const {
            workspace,
            env
        } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        fs.rmSync(

            path.join(

                workspace,

                'quality-scoring-dashboard.json'

            )

        );

        const dashboard = regenerateDashboard(
            workspace,
            env
        );

        assert.equal(

            dashboard.availability.qualityScoring,

            false

        );

        assert.equal(

            dashboard.metricAvailability.qualityScore,

            false

        );

        assert.equal(

            dashboard.metrics.qualityScore,

            null

        );

        assertMetricAvailability(dashboard);

    }
);


// ==================================================
// AI-004 — Structurally invalid source
// ==================================================

test(
    'AI-004: rejects structurally invalid quality data',
    (t) => {

        const {
            workspace,
            env
        } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        fs.writeFileSync(

            path.join(

                workspace,

                'quality-scoring-dashboard.json'

            ),

            JSON.stringify({

                invalid: true

            })

        );

        const dashboard = regenerateDashboard(
            workspace,
            env
        );

        assert.equal(

            dashboard.availability.qualityScoring,

            false

        );

        assert.equal(

            dashboard.metrics.qualityScore,

            null

        );

        assertMetricAvailability(dashboard);

    }
);


// ==================================================
// AI-005 — Available zero values
// ==================================================

test(
    'AI-005: preserves valid zero failure and flaky counts',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assert.equal(

            dashboard.metricAvailability.failed,

            true

        );

        assert.equal(

            dashboard.metricAvailability.flaky,

            true

        );

        assert.equal(

            dashboard.metrics.failed,

            0

        );

        assert.equal(

            dashboard.metrics.flaky,

            0

        );

    }
);