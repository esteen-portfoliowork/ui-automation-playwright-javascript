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

    assertRate,

    assertMetricAvailability

} = require('./helpers/integration-assertions');


// ==================================================
// Shared quality intelligence assertion
// ==================================================

function assertScoreMapping(

    dashboard,

    metricName,

    sourceValue

) {

    if (

        dashboard.metricAvailability[metricName]
            === true

    ) {

        assertRate(

            dashboard.metrics[metricName],

            sourceValue,

            metricName

        );

    } else {

        assert.equal(

            dashboard.metrics[metricName],

            null

        );

    }

}


// ==================================================
// QI-001 — Quality Score
// ==================================================

test(

    'QI-001: preserves Test Execution Quality Score',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.MIXED_RESULTS

        );

        const quality = readJson(

            workspace,

            'quality-scoring-dashboard.json'

        );

        const dashboard =

            readDashboard(workspace);

        assert.equal(

            dashboard.metricAvailability.qualityScore,

            true

        );

        assertScoreMapping(

            dashboard,

            'qualityScore',

            quality.scores.testExecutionQuality.score

        );

    }

);


// ==================================================
// QI-002 — Module Health Score
// ==================================================

test(

    'QI-002: preserves Module Health Score',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.FAILED_TESTS

        );

        const quality = readJson(

            workspace,

            'quality-scoring-dashboard.json'

        );

        const dashboard =

            readDashboard(workspace);

        assertScoreMapping(

            dashboard,

            'moduleHealthScore',

            quality.scores.moduleHealth
                ?.lowestModuleHealthScore

        );

        assertMetricAvailability(

            dashboard

        );

    }

);


// ==================================================
// QI-003 — Release Quality Score
// ==================================================

test(

    'QI-003: preserves Release Quality Score',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.MIXED_RESULTS

        );

        const quality = readJson(

            workspace,

            'quality-scoring-dashboard.json'

        );

        const dashboard =

            readDashboard(workspace);

        assertScoreMapping(

            dashboard,

            'releaseQualityScore',

            quality.scores.releaseQuality?.score

        );

        assertMetricAvailability(

            dashboard

        );

    }

);


// ==================================================
// QI-004 — Missing historical data
// ==================================================

test(

    'QI-004: unavailable historical stability remains unavailable',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        const dashboard =

            readDashboard(workspace);

        assert.equal(

            dashboard.metricAvailability
                .testStabilityIndex,

            false

        );

        assert.equal(

            dashboard.metrics.testStabilityIndex,

            null

        );

    }

);


// ==================================================
// QI-005 — Module Risk Score
// ==================================================

test(

    'QI-005: preserves Module Risk Score',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.FAILED_TESTS

        );

        const risk = readJson(

            workspace,

            'risk-analysis.json'

        );

        const dashboard =

            readDashboard(workspace);

        assertScoreMapping(

            dashboard,

            'moduleRiskScore',

            risk.topRiskModule?.riskScore

        );

        assertMetricAvailability(

            dashboard

        );

    }

);