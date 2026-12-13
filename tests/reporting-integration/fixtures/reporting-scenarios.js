// Controlled execution scenarios for
// reporting pipeline integration testing.

const SCENARIOS = {

    ALL_PASSED: {

        name: 'all-passed',

        passed: 4,

        failed: 0,

        flaky: 0,

        skipped: 0,

        expectedExitCode: 0

    },

    FAILED_TESTS: {

        name: 'failed-tests',

        passed: 3,

        failed: 1,

        flaky: 0,

        skipped: 0,

        expectedExitCode: 1

    },

    FLAKY_TESTS: {

        name: 'flaky-tests',

        passed: 2,

        failed: 0,

        flaky: 2,

        skipped: 0,

        expectedExitCode: 0

    },

    SKIPPED_TESTS: {

        name: 'skipped-tests',

        passed: 3,

        failed: 0,

        flaky: 0,

        skipped: 1,

        expectedExitCode: 0

    },

    ALL_SKIPPED: {

        name: 'all-skipped',

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 4,

        expectedExitCode: 0

    },

    MIXED_RESULTS: {

        name: 'mixed-results',

        passed: 5,

        failed: 2,

        flaky: 2,

        skipped: 1,

        expectedExitCode: 1

    }

};


// ==================================================
// Calculate independent expected values
// ==================================================

function getExpectedMetrics(scenario) {

    const {

        passed,

        failed,

        flaky,

        skipped

    } = scenario;

    const total =

        passed +
        failed +
        flaky +
        skipped;

    const executed =

        passed +
        failed +
        flaky;

    return {

        total,

        executed,

        passed,

        failed,

        flaky,

        skipped,

        passRate: total > 0
            ? ((passed + flaky) / total) * 100
            : null,

        failureRate: total > 0
            ? (failed / total) * 100
            : null,

        flakyRate: total > 0
            ? (flaky / total) * 100
            : null

    };

}


module.exports = {

    SCENARIOS,

    getExpectedMetrics

};