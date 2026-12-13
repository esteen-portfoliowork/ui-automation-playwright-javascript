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
    assertTimestamp
} = require('./helpers/integration-assertions');


// ==================================================
// EC-001 — Execution identity
// ==================================================

test(
    'EC-001: preserves originating workflow identity',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assert.equal(
            String(dashboard.execution.runId),
            '900001'
        );

        assert.equal(
            String(dashboard.execution.runNumber),
            '101'
        );

        assert.equal(
            dashboard.execution.repository,
            'integration/qa-reporting'
        );

    }
);


// ==================================================
// EC-002 — Execution metadata
// ==================================================

test(
    'EC-002: preserves execution metadata',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const dashboard = readDashboard(workspace);

        assert.equal(
            dashboard.execution.browser,
            'chromium'
        );

        assert.equal(
            dashboard.execution.environment,
            'qa'
        );

        assert.equal(
            dashboard.execution.executedTag,
            '@smoke'
        );

    }
);


// ==================================================
// EC-003 — Report generation timestamps
// ==================================================

test(
    'EC-003: preserves report timestamp provenance',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const quality = readJson(
            workspace,
            'quality-scoring-dashboard.json'
        );

        const dashboard = readDashboard(workspace);

        assertTimestamp(

            dashboard.generatedAt,

            'Dashboard generatedAt'

        );

        assertTimestamp(

            quality.generatedAt,

            'Quality scoring generatedAt'

        );

        assert.equal(

            dashboard.execution.reportGeneratedAt,

            quality.generatedAt

        );

        assert.ok(

            Date.parse(dashboard.generatedAt) >=
            Date.parse(quality.generatedAt),

            'Dashboard cannot be generated before its source report.'

        );

    }
);


// ==================================================
// EC-004 — Notification execution identity
// ==================================================

test(
    'EC-004: notification and dashboard identify the same execution',
    (t) => {

        const { workspace } = runScenario(
            t,
            SCENARIOS.ALL_PASSED
        );

        const notification = readJson(
            workspace,
            'notification-data.json'
        );

        const dashboard = readDashboard(workspace);

        assert.equal(

            String(notification.context.runId),

            String(dashboard.execution.runId)

        );

        assert.equal(

            notification.context.repository,

            dashboard.execution.repository

        );

    }
);