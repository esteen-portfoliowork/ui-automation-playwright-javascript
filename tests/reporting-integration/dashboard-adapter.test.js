const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const {
    spawnSync
} = require('node:child_process');

const {
    SCENARIOS
} = require('./fixtures/reporting-scenarios');

const {
    runScenario
} = require('./helpers/pipeline-runner');

const {
    readDashboard
} = require('./helpers/artifact-reader');

const {
    assertMetricAvailability,
    assertGovernanceRestrictions
} = require('./helpers/integration-assertions');


// ==================================================
// DA-001 — Frontend contract compatibility
// ==================================================

test(
    'DA-001: actual generated dashboard satisfies frontend contract',
    (t) => {

        const {
            workspace
        } = runScenario(
            t,
            SCENARIOS.MIXED_RESULTS
        );

        const validatorPath = path.join(

            __dirname,

            'helpers/frontend-validator.mjs'

        );

        const result = spawnSync(

            process.execPath,

            [
                validatorPath,
                workspace
            ],

            {

                cwd: workspace,

                encoding: 'utf8',

                timeout: 30000

            }

        );

        if (result.error) {

            throw result.error;

        }

        assert.equal(

            result.status,

            0,

            `${result.stdout}\n${result.stderr}`

        );

    }
);


// ==================================================
// DA-002 — Dashboard schema version
// ==================================================

test(
    'DA-002: generates supported dashboard schema version',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assert.equal(

            dashboard.schemaVersion,

            '1.0.0'

        );

    }
);


// ==================================================
// DA-003 — Reporting source availability
// ==================================================

test(
    'DA-003: exposes all reporting source availability flags',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        for (const source of [

            'analytics',

            'applicationHealth',

            'qualityScoring',

            'riskAnalysis',

            'notificationData',

            'qualityGates',

            'releaseReadiness',

            'releaseRecommendations',

            'releaseGovernance'

        ]) {

            assert.equal(

                typeof dashboard.availability[source],

                'boolean',

                `Missing availability flag: ${source}`

            );

        }

    }
);


// ==================================================
// DA-004 — Metric availability
// ==================================================

test(
    'DA-004: generated metrics satisfy availability contract',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.MIXED_RESULTS
        );

        const dashboard = readDashboard(workspace);

        assertMetricAvailability(dashboard);

    }
);


// ==================================================
// DA-005 — Governance contract
// ==================================================

test(
    'DA-005: generated dashboard preserves governance restrictions',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assertGovernanceRestrictions(

            dashboard.releaseGovernance

        );

    }
);