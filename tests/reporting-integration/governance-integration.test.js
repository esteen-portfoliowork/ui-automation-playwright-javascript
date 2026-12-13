const test = require('node:test');
const assert = require('node:assert/strict');

const {
    SCENARIOS
} = require('./fixtures/reporting-scenarios');

const {
    runScenario
} = require('./helpers/pipeline-runner');

const {
    readJson,
    readDashboard
} = require('./helpers/artifact-reader');

const {
    assertGovernanceRestrictions
} = require('./helpers/integration-assertions');


// ==================================================
// GI-001 — Governance restrictions
// ==================================================

test(
    'GI-001: preserves deployment governance restrictions',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const governance = readJson(
            workspace,
            'release-governance.json'
        );

        const dashboard = readDashboard(workspace);

        assertGovernanceRestrictions(governance);

        assertGovernanceRestrictions(
            dashboard.releaseGovernance
        );

    }
);


// ==================================================
// GI-002 — Failed execution restrictions
// ==================================================

test(
    'GI-002: failed execution cannot authorize deployment',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.FAILED_TESTS
        );

        const dashboard = readDashboard(workspace);

        assertGovernanceRestrictions(
            dashboard.releaseGovernance
        );

        assert.ok(
            dashboard.metrics.failed > 0
        );

    }
);


// ==================================================
// GI-003 — Distinct release assessments
// ==================================================

test(
    'GI-003: preserves distinct release assessment objects',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.MIXED_RESULTS
        );

        const dashboard = readDashboard(workspace);

        for (const field of [

            'releaseReadiness',

            'qualityGates',

            'releaseRecommendations',

            'releaseGovernance'

        ]) {

            assert.ok(

                Object.hasOwn(dashboard, field),

                `Missing release assessment: ${field}`

            );

        }

        assertGovernanceRestrictions(
            dashboard.releaseGovernance
        );

    }
);


// ==================================================
// GI-004 — Governance source availability
// ==================================================

test(
    'GI-004: generated governance source remains available',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assert.equal(

            dashboard.availability.releaseGovernance,

            true

        );

        assert.ok(
            dashboard.releaseGovernance
        );

    }
);


// ==================================================
// GI-005 — Mixed execution governance protection
// ==================================================

test(
    'GI-005: mixed results preserve governance safeguards',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.MIXED_RESULTS
        );

        const dashboard = readDashboard(workspace);

        assert.equal(
            dashboard.metrics.failed,
            2
        );

        assert.equal(
            dashboard.metrics.flaky,
            2
        );

        assertGovernanceRestrictions(
            dashboard.releaseGovernance
        );

    }
);