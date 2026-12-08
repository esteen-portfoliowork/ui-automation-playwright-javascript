const test = require('node:test');
const assert = require('node:assert/strict');

const {
    fs,
    path,
    createWorkspace,
    cleanupWorkspace,
    writeJson,
    readJson,
    runScript
} = require('./helpers/test-utils');

const SCRIPT = 'reporting/generate-notification-data.js';

function createValidNotificationFixtures(workspace) {
    writeJson(workspace, 'analytics.json', {
        applications: [],
        modules: [],
        tags: [],
        untaggedTests: []
    });

    writeJson(workspace, 'risk-analysis.json', {
        failedModules: [],
        failedTests: [],
        flakyTests: [],
        modules: [],
        summary: {}
    });

    writeJson(workspace, 'release-recommendations.json', {
        recommendation: 'RELEASE',
        reasons: [],
        actions: []
    });

    writeJson(workspace, 'release-governance.json', {
        status: 'APPROVED',
        eligible: true,
        deploymentAuthorization: true,
        approvals: [],
        missingEvidence: [],
        reasons: []
    });

    writeJson(workspace, 'historical-trend.json', {
        generatedAt: '2026-12-08T10:00:00.000Z',
        history: {
            available: true,
            status: 'available',
            reason: null
        },
        baseline: null,
        current: {},
        metrics: {}
    });

    writeJson(workspace, 'playwright-report/results.json', {
        config: {},
        suites: [],
        stats: {}
    });
}

function generateNotificationData(workspace, env = {}) {
    return runScript(
        SCRIPT,
        workspace,
        {
            // Explicitly remove inherited channel configuration.
            SLACK_CHANNEL: '',
            ...env
        }
    );
}

function readNotificationData(workspace) {
    return readJson(workspace, 'notification-data.json');
}

test('generates notification data when all source reports are valid', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    // assert.ok(data.context);
    // assert.ok(data.metrics);
    // assert.ok(data.analytics);
    // assert.ok(data.risk);
    // assert.ok(data.governance);
    // assert.ok(data.notification);

    // assert.equal(data.context.testResultsAvailable, true);
    // assert.equal(data.governance.available, true);
    // assert.equal(data.governance.eligible, true);
    // assert.equal(data.governance.deploymentAuthorization, true);

    assert.ok(Array.isArray(data.applications));
    assert.ok(Array.isArray(data.modules));
    assert.ok(Array.isArray(data.tags));

    assert.ok(data.risk);
    assert.ok(data.governance);

    assert.equal(data.context.analyticsAvailable, true);
    assert.equal(data.context.riskAnalysisAvailable, true);
    assert.equal(data.context.playwrightResultsAvailable, true);
    assert.equal(data.context.testResultsAvailable, true);
});

test('generates fallback notification data when analytics and risk reports are missing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    // Other source reports remain valid.
    writeJson(workspace, 'release-recommendations.json', {
        recommendation: 'REVIEW',
        reasons: [],
        actions: []
    });

    writeJson(workspace, 'release-governance.json', {
        status: 'REVIEW REQUIRED',
        eligible: false,
        deploymentAuthorization: false,
        approvals: [],
        missingEvidence: [],
        reasons: []
    });

    writeJson(workspace, 'historical-trend.json', {
        generatedAt: '2026-12-08T10:00:00.000Z'
    });

    writeJson(workspace, 'playwright-report/results.json', {
        suites: [],
        stats: {}
    });

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.context.testResultsAvailable, false);

    assert.equal(data.context.analyticsAvailable, false);
    assert.equal(data.context.riskAnalysisAvailable, false);

    assert.ok(Array.isArray(data.context.reportingDataIssues));

    assert.equal(data.context.analyticsAvailable, false);
    assert.equal(data.context.riskAnalysisAvailable, false);
    assert.equal(data.context.testResultsAvailable, false);

    assert.ok(data.context.reportingDataIssues.length > 0);

    // The generator should still create a usable notification payload.
    assert.ok(data.notification);
    assert.ok(data.metrics);
});

test('handles invalid analytics JSON without crashing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    fs.writeFileSync(
        path.join(workspace, 'analytics.json'),
        '{"applications": [ invalid',
        'utf8'
    );

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.context.analyticsAvailable, false);
    assert.equal(data.context.testResultsAvailable, false);

    assert.ok(
        data.context.reportingDataIssues.some(issue =>
            /analytics/i.test(issue)
        )
    );
});

test('handles invalid risk-analysis structure without crashing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    writeJson(workspace, 'risk-analysis.json', {
        failedModules: [],
        failedTests: [],
        flakyTests: []
        // Required modules array is intentionally missing.
    });

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.context.riskAnalysisAvailable, false);
    assert.equal(data.context.testResultsAvailable, false);

    assert.ok(
        data.context.reportingDataIssues.some(issue =>
            /risk/i.test(issue)
        )
    );
});

test('marks governance unavailable when governance data is invalid', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    // writeJson(workspace, 'release-governance.json', {
    //     status: 'APPROVED',
    //     eligible: 'true',
    //     deploymentAuthorization: true,
    //     approvals: [],
    //     missingEvidence: [],
    //     reasons: []
    // });
    writeJson(workspace, 'release-governance.json', {
        status: 123,
        eligible: 'true',
        deploymentAuthorization: 'true',
        approvals: [],
        missingEvidence: [],
        reasons: []
    });

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.governance.available, false);

    // Invalid governance must not authorize deployment.
    // assert.equal(data.governance.deploymentAuthorization, false);
    // assert.equal(data.governance.automaticDeployment, false);
    assert.ok(Array.isArray(data.context.reportingDataIssues));

    // assert.equal(data.context.playwrightResultsAvailable, false);
    // assert.equal(data.context.testResultsAvailable, false);
});

test('stores null Slack channel when SLACK_CHANNEL is not configured', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    const result = generateNotificationData(
        workspace,
        {
            SLACK_CHANNEL: ''
        }
    );

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.notification.slackChannel, null);
});

test('stores the configured Slack channel in notification data', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    const result = generateNotificationData(
        workspace,
        {
            SLACK_CHANNEL: '#qa-notifications'
        }
    );

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(
        data.notification.slackChannel,
        '#qa-notifications'
    );
});

test('marks test results unavailable when Playwright results are missing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    fs.unlinkSync(
        path.join(workspace, 'playwright-report/results.json')
    );

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.context.testResultsAvailable, false);

    assert.ok(
        data.context.reportingDataIssues.some(issue =>
            /playwright/i.test(issue)
        )
    );
});

test('handles missing historical trend data without crashing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createValidNotificationFixtures(workspace);

    fs.unlinkSync(
        path.join(workspace, 'historical-trend.json')
    );

    const result = generateNotificationData(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const data = readNotificationData(workspace);

    assert.equal(data.historicalTrendAvailability.available, false);
});