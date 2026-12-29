// Playwright Individual Test Result Adapter

const {
    extractTestCaseId
} = require('./suite-result-views');

const OUTCOME_MAP = Object.freeze({

    expected: 'PASSED',

    unexpected: 'FAILED',

    flaky: 'FLAKY',

    skipped: 'SKIPPED'
});

function extractPlaywrightTests(report) {

    if (!Array.isArray(report?.suites)) {

        throw new Error(
            'Invalid Playwright JSON report.'
        );
    }

    const records = [];

    function visit(suite) {

        for (const spec of suite.specs || []) {

            for (const test of spec.tests || []) {

                const status =
                    OUTCOME_MAP[test.status];

                if (!status) {

                    throw new Error(
                        'Unsupported Playwright outcome.'
                    );
                }

                const attempts =
                    test.results || [];

                const durations =
                    attempts.map(

                        result => result.duration

                    );

                const validDurations =

                    durations.length > 0 &&

                    durations.every(

                        value =>

                            typeof value === 'number' &&

                            Number.isFinite(value) &&

                            value >= 0

                    );

                records.push({

                    testCaseId:
                        extractTestCaseId(spec.title),

                    status,

                    durationMs:

                        validDurations

                            ? durations.reduce(

                                (sum, value) => sum + value,

                                0

                            )

                            : null
                });
            }
        }

        for (const child of suite.suites || []) {

            visit(child);
        }
    }

    for (const suite of report.suites) {

        visit(suite);
    }

    return records;
}

module.exports = {

    extractPlaywrightTests

};