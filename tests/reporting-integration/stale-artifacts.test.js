const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
    SCENARIOS
} = require('./fixtures/reporting-scenarios');

const {
    REQUIRED_ARTIFACTS
} = require('./config/pipeline.config');

const {
    createWorkspace,
    removeWorkspace
} = require('./helpers/workspace');

const {
    runScenario,
    runGenerator
} = require('./helpers/pipeline-runner');

const {
    readDashboard
} = require('./helpers/artifact-reader');


// ==================================================
// SA-001 — Clean workspace
// ==================================================

test(
    'SA-001: new workspace contains no previous generated artifacts',
    (t) => {

        const workspace = createWorkspace();

        t.after(() => {

            removeWorkspace(workspace);

        });

        for (const artifact of REQUIRED_ARTIFACTS) {

            assert.equal(

                fs.existsSync(

                    path.join(
                        workspace,
                        artifact
                    )

                ),

                false,

                `Unexpected stale artifact: ${artifact}`

            );

        }

    }
);


// ==================================================
// SA-002 — Consecutive execution isolation
// ==================================================

test(
    'SA-002: consecutive executions remain isolated',
    (t) => {

        const first = runScenario(

            t,

            SCENARIOS.ALL_PASSED,

            {

                envOverrides: {

                    GITHUB_RUN_ID: '900001'

                }

            }

        );

        const second = runScenario(

            t,

            SCENARIOS.FAILED_TESTS,

            {

                envOverrides: {

                    GITHUB_RUN_ID: '900002'

                }

            }

        );

        assert.notEqual(

            first.workspace,

            second.workspace

        );

        const firstDashboard = readDashboard(

            first.workspace

        );

        const secondDashboard = readDashboard(

            second.workspace

        );

        assert.equal(

            firstDashboard.metrics.failed,

            0

        );

        assert.equal(

            secondDashboard.metrics.failed,

            1

        );

        assert.equal(

            String(firstDashboard.execution.runId),

            '900001'

        );

        assert.equal(

            String(secondDashboard.execution.runId),

            '900002'

        );

    }
);


// ==================================================
// SA-003 — Removed source cannot preserve old score
// ==================================================

test(
    'SA-003: missing quality source removes previous quality score',
    (t) => {

        const {

            workspace,

            env

        } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        const previous = readDashboard(workspace);

        assert.equal(

            previous.metricAvailability.qualityScore,

            true

        );

        fs.rmSync(

            path.join(

                workspace,

                'quality-scoring-dashboard.json'

            )

        );

        runGenerator(

            workspace,

            'reporting/generate-dashboard-data.js',

            env

        );

        const updated = readDashboard(workspace);

        assert.equal(

            updated.availability.qualityScoring,

            false

        );

        assert.equal(

            updated.metricAvailability.qualityScore,

            false

        );

        assert.equal(

            updated.metrics.qualityScore,

            null

        );

    }
);