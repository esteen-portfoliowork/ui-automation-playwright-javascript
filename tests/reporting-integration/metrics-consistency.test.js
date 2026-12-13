const test = require('node:test');
const assert = require('node:assert/strict');

const {

    SCENARIOS,

    getExpectedMetrics

} = require('./fixtures/reporting-scenarios');

const {

    runScenario

} = require('./helpers/pipeline-runner');

const {

    readJson,

    readDashboard

} = require('./helpers/artifact-reader');

const {

    assertExecutionCounts,

    assertExecutionRates,

    assertMappedExecutionMetrics,

    assertMetricAvailability

} = require('./helpers/integration-assertions');


// ==================================================
// MC-001 to MC-005
// Validate execution scenario consistency
// ==================================================

const metricScenarios = [

    SCENARIOS.ALL_PASSED,

    SCENARIOS.FAILED_TESTS,

    SCENARIOS.FLAKY_TESTS,

    SCENARIOS.SKIPPED_TESTS,

    SCENARIOS.MIXED_RESULTS

];

for (const [index, scenario] of
    metricScenarios.entries()
) {

    const testId = `MC-${String(index + 1).padStart(3, '0')}`;

    test(

        `${testId}: preserves metrics for ${scenario.name}`,

        (t) => {

            const { workspace } = runScenario(

                t,

                scenario

            );

            const expected =

                getExpectedMetrics(scenario);

            const dashboard =

                readDashboard(workspace);

            const quality = readJson(

                workspace,

                'quality-scoring-dashboard.json'

            );

            assert.equal(

                dashboard.availability.qualityScoring,

                true

            );

            // Prevent available results from
            // being silently marked unavailable.
            for (const key of [

                'total',

                'executed',

                'passed',

                'failed',

                'flaky',

                'skipped',

                'passRate',

                'failureRate',

                'flakyRate'

            ]) {

                assert.equal(

                    dashboard.metricAvailability[key],

                    true,

                    `Expected metric unavailable: ${key}`

                );

            }

            assertExecutionCounts(

                dashboard.metrics,

                expected

            );

            assertExecutionRates(

                dashboard.metrics,

                expected

            );

            assertMappedExecutionMetrics(

                quality.execution,

                dashboard

            );

            assertMetricAvailability(

                dashboard

            );

        }

    );

}


// ==================================================
// MC-006 — All skipped execution
// ==================================================

test(

    'MC-006: all-skipped execution does not report executed tests',

    (t) => {

        const {

            workspace,

            playwrightReport

        } = runScenario(

            t,

            SCENARIOS.ALL_SKIPPED

        );

        const dashboard =

            readDashboard(workspace);

        assert.equal(

            playwrightReport.stats.skipped,

            4

        );

        // Some contracts mark consolidated
        // execution metrics unavailable when
        // no tests were executed.

        if (
            dashboard.metricAvailability.total
        ) {

            assert.equal(

                dashboard.metrics.total,

                4

            );

        }

        if (
            dashboard.metricAvailability.executed
        ) {

            assert.equal(

                dashboard.metrics.executed,

                0

            );

        }

        if (
            dashboard.metricAvailability.skipped
        ) {

            assert.equal(

                dashboard.metrics.skipped,

                4

            );

        }

        if (
            dashboard.metricAvailability.passRate
        ) {

            assert.equal(

                dashboard.metrics.passRate,

                0

            );

        }

        assertMetricAvailability(

            dashboard

        );

    }

);