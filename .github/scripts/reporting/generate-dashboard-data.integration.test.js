const test = require('node:test');

const assert = require('node:assert/strict');

const {
    buildDashboardData,
    validateSourceSchema
} = require('./generate-dashboard-data');

const {
    available,
    createDashboardSources
} = require('./fixtures/dashboard-sources');

// ============================================================
// EXECUTION METRIC MAPPING
// ============================================================

test(
    'maps actual nested execution metrics',
    () => {

        const dashboard = buildDashboardData(
            createDashboardSources()
        );

        assert.equal(dashboard.metrics.total, 100);
        assert.equal(dashboard.metrics.executed, 100);
        assert.equal(dashboard.metrics.passed, 95);
        assert.equal(dashboard.metrics.failed, 5);
        assert.equal(dashboard.metrics.flaky, 0);
        assert.equal(dashboard.metrics.skipped, 0);
        assert.equal(dashboard.metrics.passRate, 95);
    }
);

// ============================================================
// QUALITY INTELLIGENCE MAPPING
// ============================================================

test(
    'maps nested quality intelligence scores',
    () => {

        const dashboard = buildDashboardData(
            createDashboardSources()
        );

        assert.equal(
            dashboard.metrics.qualityScore,
            95
        );

        assert.equal(
            dashboard.metrics.moduleHealthScore,
            85
        );

        assert.equal(
            dashboard.metrics.moduleRiskScore,
            15
        );

        assert.equal(
            dashboard.metrics.releaseQualityScore,
            90
        );
    }
);

// ============================================================
// ZERO VALUES
// ============================================================

test(
    'preserves valid zero-valued metrics',
    () => {

        const dashboard = buildDashboardData(
            createDashboardSources()
        );

        assert.equal(
            dashboard.metrics.flaky,
            0
        );

        assert.equal(
            dashboard.metricAvailability.flaky,
            true
        );
    }
);

test(
    'preserves an available quality score of zero',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring.data
            .scores.testExecutionQuality.score = 0;

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.metrics.qualityScore,
            0
        );

        assert.equal(
            dashboard.metricAvailability.qualityScore,
            true
        );
    }
);

// ============================================================
// UNAVAILABLE DATA
// ============================================================

test(
    'preserves unavailable Test Stability Index',
    () => {

        const dashboard = buildDashboardData(
            createDashboardSources()
        );

        assert.equal(
            dashboard.metrics.testStabilityIndex,
            null
        );

        assert.equal(
            dashboard.metricAvailability.testStabilityIndex,
            false
        );
    }
);

test(
    'handles missing quality scoring source',
    () => {

        const sources = createDashboardSources();

        delete sources.qualityScoring;

        sources.qualityScoring.data.availability.testStabilityIndex = false;

        sources.qualityScoring.data.scores.testStabilityIndex = {
            available: false,
            score: null,
            status: 'UNKNOWN',
            reason: 'Insufficient historical data.'
        };

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.availability.qualityScoring,
            false
        );

        assert.equal(
            dashboard.metrics.total,
            null
        );

        assert.equal(
            dashboard.metrics.releaseQualityScore,
            null
        );
    }
);

// ============================================================
// INVALID SOURCE STRUCTURES
// ============================================================

test(
    'rejects empty analytics objects',
    () => {

        assert.equal(
            validateSourceSchema('analytics', {}),
            false
        );
    }
);

test(
    'rejects invalid quality scoring structure',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring = available({
            unrelatedProperty: true
        });

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.availability.qualityScoring,
            false
        );

        assert.match(
            dashboard.sourceErrors.qualityScoring,
            /Invalid reporting schema/
        );
    }
);

test(
    'rejects invalid numeric metric types',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring.data.execution.totalTests = '100';
        sources.qualityScoring.data.execution.flakyTests = 0;
        sources.qualityScoring.data.execution.flakyRate = 0;

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.availability.qualityScoring,
            false
        );
    }
);

// ============================================================
// EXECUTION CONTEXT
// ============================================================

test(
    'preserves original reporting execution context',
    () => {

        const dashboard = buildDashboardData(
            createDashboardSources(),
            {
                eventName: 'workflow_dispatch',
                runId: 'deployment-run'
            }
        );

        assert.equal(
            dashboard.execution.eventName,
            'push'
        );

        assert.equal(
            dashboard.execution.runId,
            '123456'
        );

        assert.equal(
            dashboard.execution.reportGeneratedAt,
            '2026-12-10T03:00:00.000Z'
        );

        assert.equal(
            dashboard.metrics.executionDuration,
            '25s'
        );
    }
);

// ============================================================
// GOVERNANCE SAFETY
// ============================================================

test(
    'dashboard cannot authorize deployment',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring.data
            .releaseGovernance.deploymentAuthorization = true;

        sources.qualityScoring.data
            .releaseGovernance.automaticDeployment = true;

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.releaseGovernance
                .deploymentAuthorization,
            false
        );

        assert.equal(
            dashboard.releaseGovernance
                .automaticDeployment,
            false
        );
    }
);