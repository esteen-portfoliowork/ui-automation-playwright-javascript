const fs = require('node:fs');

const {
    createIndividualTestResult
} = require('./individual-test-results');

// ---------- Playwright Status Mapping ----------

const PLAYWRIGHT_STATUS_MAP = Object.freeze({
    expected: 'PASSED',
    unexpected: 'FAILED',
    flaky: 'FLAKY',
    skipped: 'SKIPPED'
});

// ---------- Resolve Test Status ----------

function resolvePlaywrightStatus(test) {
    if (
        !Object.hasOwn(
            PLAYWRIGHT_STATUS_MAP,
            test.status
        )
    ) {
        throw new Error(
            `Unsupported Playwright status: ${test.status}`
        );
    }

    return PLAYWRIGHT_STATUS_MAP[test.status];
}

// ---------- Resolve Test Duration ----------

function resolvePlaywrightDuration(test) {
    if (
        !Array.isArray(test.results) ||
        test.results.length === 0
    ) {
        return null;
    }

    const durations = test.results.map(
        result => result.duration
    );

    if (
        durations.some(
            duration =>
                typeof duration !== 'number' ||
                !Number.isFinite(duration) ||
                duration < 0
        )
    ) {
        return null;
    }

    return durations.reduce(
        (total, duration) => total + duration,
        0
    );
}

// ---------- Extract Individual Playwright Tests ----------

function extractPlaywrightTests(report) {
    if (
        !report ||
        !Array.isArray(report.suites)
    ) {
        throw new Error(
            'Invalid Playwright JSON report.'
        );
    }

    const tests = [];

    function visitSuite(suite) {
        if (
            !suite ||
            typeof suite !== 'object'
        ) {
            throw new Error(
                'Invalid Playwright suite.'
            );
        }

        // ---------- Test Specifications ----------

        for (const spec of suite.specs || []) {
            if (!Array.isArray(spec.tests)) {
                throw new Error(
                    'Invalid Playwright test specification.'
                );
            }

            for (const test of spec.tests) {
                tests.push(
                    createIndividualTestResult({
                        title: spec.title,
                        status: resolvePlaywrightStatus(test),
                        durationMs:
                            resolvePlaywrightDuration(test)
                    })
                );
            }
        }

        // ---------- Nested Suites ----------

        for (const childSuite of suite.suites || []) {
            visitSuite(childSuite);
        }
    }

    for (const suite of report.suites) {
        visitSuite(suite);
    }

    return tests;
}

// ---------- Read Playwright JSON Report ----------

function readPlaywrightIndividualResults(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(
            `Playwright results file not found: ${filePath}`
        );
    }

    const report = JSON.parse(
        fs.readFileSync(filePath, 'utf8')
    );

    return extractPlaywrightTests(report);
}

// ---------- Exports ----------

module.exports = {
    resolvePlaywrightStatus,
    resolvePlaywrightDuration,
    extractPlaywrightTests,
    readPlaywrightIndividualResults
};