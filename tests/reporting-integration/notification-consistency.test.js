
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


// ==================================================
// Shared notification metric mapping
// ==================================================

const NOTIFICATION_METRIC_MAPPING = {

    totalTests: 'total',

    passedTests: 'passed',

    failedTests: 'failed',

    flakyTests: 'flaky',

    skippedTests: 'skipped'

};


// ==================================================
// Shared notification count assertion
// ==================================================

function assertNotificationCount(

    metrics,

    metricName,

    expected

) {

    assert.ok(

        Object.hasOwn(metrics, metricName),

        `Notification metric missing: ${metricName}`

    );

    const rawValue = metrics[metricName];

    const validType =

        typeof rawValue === 'number' ||

        (
            typeof rawValue === 'string' &&
            /^\d+$/.test(rawValue.trim())
        );

    assert.ok(

        validType,

        `Notification metric invalid or unavailable: ${metricName}`

    );

    const actual = Number(rawValue);

    assert.ok(

        Number.isInteger(actual) &&
        actual >= 0,

        `Notification metric must be a non-negative integer: ${metricName}`

    );

    assert.equal(

        actual,

        expected,

        `Notification metric mismatch: ${metricName}. ` +
        `Expected ${expected}, received ${actual}.`

    );

}


// ==================================================
// NC-001 — Notification execution metrics
// ==================================================

test(

    'NC-001: notification metrics match actual execution',

    (t) => {

        const scenario = SCENARIOS.MIXED_RESULTS;

        const {

            workspace,

            playwrightReport

        } = runScenario(

            t,

            scenario

        );

        const expected = getExpectedMetrics(scenario);

        const notification = readJson(

            workspace,

            'notification-data.json'

        );

        assert.equal(

            playwrightReport.stats.expected,

            expected.passed

        );

        assert.equal(

            playwrightReport.stats.unexpected,

            expected.failed

        );

        assert.equal(

            playwrightReport.stats.flaky,

            expected.flaky

        );

        assert.equal(

            playwrightReport.stats.skipped,

            expected.skipped

        );

        for (const [

            notificationKey,

            expectedKey

        ] of Object.entries(
            NOTIFICATION_METRIC_MAPPING
        )) {

            assertNotificationCount(

                notification.metrics,

                notificationKey,

                expected[expectedKey]

            );

        }

    }

);


// ==================================================
// NC-002 — Cross-channel execution counts
// ==================================================

test(

    'NC-002: dashboard and notification metrics remain consistent',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.MIXED_RESULTS

        );

        const notification = readJson(

            workspace,

            'notification-data.json'

        );

        const dashboard = readDashboard(workspace);

        for (const [

            notificationKey,

            dashboardKey

        ] of Object.entries(
            NOTIFICATION_METRIC_MAPPING
        )) {

            assert.equal(

                dashboard.metricAvailability[dashboardKey],

                true,

                `Dashboard metric unavailable: ${dashboardKey}`

            );

            assert.ok(

                Number.isInteger(
                    dashboard.metrics[dashboardKey]
                ) &&
                dashboard.metrics[dashboardKey] >= 0,

                `Invalid dashboard count: ${dashboardKey}`

            );

            assertNotificationCount(

                notification.metrics,

                notificationKey,

                dashboard.metrics[dashboardKey]

            );

        }

    }

);


// ==================================================
// NC-003 — Repository identity
// ==================================================

test(

    'NC-003: notification and dashboard preserve repository identity',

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

            notification.context.repository,

            'integration/qa-reporting'

        );

        assert.equal(

            dashboard.execution.repository,

            'integration/qa-reporting'

        );

        assert.equal(

            notification.context.repository,

            dashboard.execution.repository

        );

    }

);


// ==================================================
// NC-004 — Valid zero execution metrics
// ==================================================

test(

    'NC-004: notification preserves valid zero failure and flaky counts',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        const notification = readJson(

            workspace,

            'notification-data.json'

        );

        assertNotificationCount(

            notification.metrics,

            'failedTests',

            0

        );

        assertNotificationCount(

            notification.metrics,

            'flakyTests',

            0

        );

        assertNotificationCount(

            notification.metrics,

            'skippedTests',

            0

        );

        assertNotificationCount(

            notification.metrics,

            'totalTests',

            4

        );

        assertNotificationCount(

            notification.metrics,

            'passedTests',

            4

        );

    }

);


// ==================================================
// NC-005 — Execution identity consistency
// ==================================================

test(

    'NC-005: notification and dashboard preserve originating execution ID',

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

            '900001'

        );

        assert.equal(

            String(dashboard.execution.runId),

            '900001'

        );

    }

);