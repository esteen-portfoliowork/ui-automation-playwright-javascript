// Reusable reporting integration assertions.

const assert = require('node:assert/strict');

const {

    EXECUTION_METRIC_MAPPING

} = require('../config/pipeline.config');


// ==================================================
// 1. Validate non-negative integer
// ==================================================

function assertCount(
    actual,
    expected,
    metricName
) {

    assert.ok(

        Number.isInteger(actual) &&
        actual >= 0,

        `${metricName} must be a non-negative integer.`

    );

    assert.equal(

        actual,

        expected,

        `${metricName}: expected ${expected}, received ${actual}.`

    );

}


// ==================================================
// 2. Validate percentage
// ==================================================

function assertRate(

    actual,

    expected,

    metricName,

    tolerance = 0.01

) {

    assert.ok(

        Number.isFinite(actual),

        `${metricName} must be numeric.`

    );

    assert.ok(

        actual >= 0 &&
        actual <= 100,

        `${metricName} must be between 0 and 100.`

    );

    assert.ok(

        Math.abs(actual - expected) <= tolerance,

        `${metricName}: expected ${expected}, received ${actual}.`

    );

}


// ==================================================
// 3. Validate execution counts
// ==================================================

function assertExecutionCounts(
    actual,
    expected
) {

    for (const key of [

        'total',

        'executed',

        'passed',

        'failed',

        'flaky',

        'skipped'

    ]) {

        assertCount(

            actual[key],

            expected[key],

            key

        );

    }

    assert.equal(

        actual.total,

        actual.passed +
        actual.failed +
        actual.flaky +
        actual.skipped,

        'Execution categories must reconcile with total tests.'

    );

    assert.equal(

        actual.executed,

        actual.passed +
        actual.failed +
        actual.flaky,

        'Executed test count is inconsistent.'

    );

}


// ==================================================
// 4. Validate execution rates
// ==================================================

function assertExecutionRates(
    actual,
    expected
) {

    for (const key of [

        'passRate',

        'failureRate',

        'flakyRate'

    ]) {

        assertRate(

            actual[key],

            expected[key],

            key

        );

    }

}


// ==================================================
// 5. Validate cross-report metrics
// ==================================================

function assertMappedExecutionMetrics(

    source,

    dashboard

) {

    for (const [

        sourceKey,

        dashboardKey

    ] of Object.entries(

        EXECUTION_METRIC_MAPPING

    )) {

        const sourceValue =
            source[sourceKey];

        const dashboardValue =
            dashboard.metrics[dashboardKey];

        // Available dashboard metrics must
        // match their authoritative source.
        if (
            dashboard.metricAvailability[dashboardKey]
                === true
        ) {

            assert.notEqual(

                sourceValue,

                undefined,

                `Source metric missing: ${sourceKey}`

            );

            assert.notEqual(

                sourceValue,

                null,

                `Source metric unavailable: ${sourceKey}`

            );

            if (
                dashboardKey.endsWith('Rate')
            ) {

                assertRate(

                    dashboardValue,

                    sourceValue,

                    dashboardKey

                );

            } else {

                assertCount(

                    dashboardValue,

                    sourceValue,

                    dashboardKey

                );

            }

        } else {

            assert.equal(

                dashboard.metricAvailability[dashboardKey],

                false,

                `Availability flag missing: ${dashboardKey}`

            );

            assert.equal(

                dashboardValue,

                null,

                `Unavailable metric must be null: ${dashboardKey}`

            );

        }

    }

}


// ==================================================
// 6. Validate metric availability
// ==================================================

function assertMetricAvailability(dashboard) {

    for (const [

        metric,

        available

    ] of Object.entries(

        dashboard.metricAvailability

    )) {

        assert.equal(

            typeof available,

            'boolean',

            `Invalid availability flag: ${metric}`

        );

        assert.ok(

            Object.hasOwn(
                dashboard.metrics,
                metric
            ),

            `Metric missing: ${metric}`

        );

        if (!available) {

            assert.equal(

                dashboard.metrics[metric],

                null,

                `Unavailable metric must remain null: ${metric}`

            );

        } else {

            assert.notEqual(

                dashboard.metrics[metric],

                null,

                `Available metric cannot be null: ${metric}`

            );

            assert.notEqual(

                dashboard.metrics[metric],

                undefined,

                `Available metric cannot be undefined: ${metric}`

            );

        }

    }

}


// ==================================================
// 7. Validate governance restrictions
// ==================================================

function assertGovernanceRestrictions(
    governance
) {

    assert.ok(

        governance &&
        typeof governance === 'object',

        'Release governance object is required.'

    );

    assert.equal(

        governance.deploymentAuthorization,

        false,

        'Deployment authorization must remain disabled.'

    );

    assert.equal(

        governance.automaticDeployment,

        false,

        'Automatic deployment must remain disabled.'

    );

}


// ==================================================
// 8. Validate timestamp
// ==================================================

function assertTimestamp(
    value,
    fieldName
) {

    assert.equal(

        typeof value,

        'string',

        `${fieldName} must be a string.`

    );

    assert.ok(

        Number.isFinite(
            Date.parse(value)
        ),

        `Invalid timestamp: ${fieldName}`

    );

}


module.exports = {

    assertCount,

    assertRate,

    assertExecutionCounts,

    assertExecutionRates,

    assertMappedExecutionMetrics,

    assertMetricAvailability,

    assertGovernanceRestrictions,

    assertTimestamp

};