/**
 * ============================================================
 * QA REPORTING PORTAL - DASHBOARD ADAPTER INTEGRATION TESTS
 * ============================================================
 *
 * File:
 * .github/scripts/reporting/
 * generate-dashboard-data.integration.test.js
 *
 * Purpose:
 * Validate the integration of existing reporting data
 * structures with the centralized dashboard data adapter.
 *
 * Coverage:
 *
 * 1. Execution metric mapping.
 * 2. Quality intelligence mapping.
 * 3. Zero-value metric preservation.
 * 4. Zero-value quality score preservation.
 * 5. Unavailable Test Stability Index.
 * 6. Missing quality scoring source.
 * 7. Invalid analytics schema.
 * 8. Invalid quality scoring schema.
 * 9. Invalid numeric metric types.
 * 10. Original execution context preservation.
 * 11. Release governance safety.
 *
 * IMPORTANT:
 *
 * These tests validate reporting source mapping and
 * validation using synthetic reporting fixtures.
 *
 * They do not recalculate existing quality metrics
 * or execute the actual reporting generators.
 * ============================================================
 */

'use strict';

// ============================================================
// IMPORTS
// ============================================================

const test = require('node:test');

const assert = require('node:assert/strict');

/**
 * Import dashboard adapter functions.
 */
const {
    buildDashboardData,
    validateSourceSchema
} = require('./generate-dashboard-data');

/**
 * Import shared reporting fixtures.
 */
const {
    available,
    createDashboardSources
} = require('./fixtures/dashboard-sources');


// ============================================================
// TEST 01 — EXECUTION METRIC MAPPING
// ============================================================

/**
 * Validate that execution metrics are mapped from
 * the nested quality scoring dashboard structure.
 *
 * The adapter must preserve existing metric values
 * without recalculating them.
 */
test(
    'maps actual nested execution metrics',
    () => {

        const sources = createDashboardSources();

        const dashboard = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            dashboard.availability.qualityScoring,
            true
        );

        // ---------- Execution counts ----------

        assert.equal(
            dashboard.metrics.total,
            100
        );

        assert.equal(
            dashboard.metrics.executed,
            98
        );

        assert.equal(
            dashboard.metrics.passed,
            90
        );

        assert.equal(
            dashboard.metrics.failed,
            5
        );

        assert.equal(
            dashboard.metrics.flaky,
            3
        );

        assert.equal(
            dashboard.metrics.skipped,
            2
        );

        // ---------- Execution rates ----------

        assert.equal(
            dashboard.metrics.passRate,
            93
        );

        assert.equal(
            dashboard.metrics.failureRate,
            5
        );

        assert.equal(
            dashboard.metrics.flakyRate,
            3
        );

        // ---------- Metric availability ----------

        assert.equal(
            dashboard.metricAvailability.total,
            true
        );

        assert.equal(
            dashboard.metricAvailability.passRate,
            true
        );
    }
);


// ============================================================
// TEST 02 — QUALITY INTELLIGENCE MAPPING
// ============================================================

/**
 * Validate that existing quality intelligence scores
 * are mapped from their original reporting sources.
 */
test(
    'maps nested quality intelligence scores',
    () => {

        const sources = createDashboardSources();

        const dashboard = buildDashboardData(sources);

        // ---------- Execution quality ----------

        assert.equal(
            dashboard.metrics.qualityScore,
            92
        );

        // ---------- Test Stability Index ----------

        assert.equal(
            dashboard.metrics.testStabilityIndex,
            95
        );

        // ---------- Module health ----------

        assert.equal(
            dashboard.metrics.moduleHealthScore,
            88
        );

        // ---------- Module risk ----------

        assert.equal(
            dashboard.metrics.moduleRiskScore,
            12
        );

        // ---------- Release quality ----------

        assert.equal(
            dashboard.metrics.releaseQualityScore,
            92
        );

        // ---------- Metric availability ----------

        assert.equal(
            dashboard.metricAvailability.qualityScore,
            true
        );

        assert.equal(
            dashboard.metricAvailability.testStabilityIndex,
            true
        );

        assert.equal(
            dashboard.metricAvailability.moduleHealthScore,
            true
        );

        assert.equal(
            dashboard.metricAvailability.moduleRiskScore,
            true
        );

        assert.equal(
            dashboard.metricAvailability.releaseQualityScore,
            true
        );
    }
);


// ============================================================
// TEST 03 — ZERO-VALUED EXECUTION METRICS
// ============================================================

/**
 * Zero is a valid execution metric.
 *
 * The baseline fixture contains failed, flaky,
 * and skipped tests.
 *
 * Override the execution fixture to simulate
 * an execution containing only passed tests.
 */
test(
    'preserves valid zero-valued metrics',
    () => {

        const sources = createDashboardSources();

        const qualityScoring =
            sources.qualityScoring.data;

        // Simulate a successful execution.
        qualityScoring.execution = {

            totalTests: 100,

            executedTests: 100,

            passedTests: 100,

            failedTests: 0,

            flakyTests: 0,

            skippedTests: 0,

            passRate: 100,

            failureRate: 0,

            flakyRate: 0,

            testExecutionQualityScore: 100
        };

        qualityScoring.availability
            .executionMetrics = true;

        qualityScoring.scores
            .testExecutionQuality.score = 100;

        const dashboard = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            dashboard.availability.qualityScoring,
            true
        );

        // ---------- Zero-valued metrics ----------

        assert.equal(
            dashboard.metrics.failed,
            0
        );

        assert.equal(
            dashboard.metrics.flaky,
            0
        );

        assert.equal(
            dashboard.metrics.skipped,
            0
        );

        assert.equal(
            dashboard.metrics.failureRate,
            0
        );

        assert.equal(
            dashboard.metrics.flakyRate,
            0
        );

        // ---------- Metric availability ----------

        assert.equal(
            dashboard.metricAvailability.failed,
            true
        );

        assert.equal(
            dashboard.metricAvailability.flaky,
            true
        );

        assert.equal(
            dashboard.metricAvailability.skipped,
            true
        );

        assert.equal(
            dashboard.metricAvailability.failureRate,
            true
        );

        assert.equal(
            dashboard.metricAvailability.flakyRate,
            true
        );
    }
);


// ============================================================
// TEST 04 — ZERO QUALITY SCORE
// ============================================================

/**
 * An available quality score of zero must not
 * be converted to null or unavailable.
 *
 * This is a mapping test, not a calculation test.
 */
test(
    'preserves an available quality score of zero',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring.data
            .scores.testExecutionQuality = {

                available: true,

                score: 0
            };

        const dashboard = buildDashboardData(sources);

        assert.equal(
            dashboard.availability.qualityScoring,
            true
        );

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
// TEST 05 — UNAVAILABLE TEST STABILITY INDEX
// ============================================================

/**
 * A quality scoring report can be available
 * while an individual score is unavailable.
 *
 * Simulate insufficient historical execution data.
 */
test(
    'preserves unavailable Test Stability Index',
    () => {

        const sources = createDashboardSources();

        // The report exists, but TSI is unavailable.
        sources.qualityScoring.data
            .availability.testStabilityIndex = false;

        sources.qualityScoring.data
            .scores.testStabilityIndex = {

                available: false,

                score: null,

                status: 'UNKNOWN',

                reason: 'Insufficient historical data.',

                runsAnalyzed: 0
            };

        const dashboard = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            dashboard.availability.qualityScoring,
            true
        );

        // ---------- Metric availability ----------

        assert.equal(
            dashboard.metrics.testStabilityIndex,
            null
        );

        assert.equal(
            dashboard.metricAvailability.testStabilityIndex,
            false
        );

        // ---------- Availability explanation ----------

        assert.equal(
            dashboard.qualityIntelligence
                .testStabilityIndex.available,
            false
        );

        assert.equal(
            dashboard.qualityIntelligence
                .testStabilityIndex.reason,
            'Insufficient historical data.'
        );

        // ---------- Independent metrics ----------

        assert.equal(
            dashboard.metrics.qualityScore,
            92
        );
    }
);


// ============================================================
// TEST 06 — MISSING QUALITY SCORING SOURCE
// ============================================================

/**
 * Simulate a completely missing quality scoring report.
 *
 * Do not access the source after deleting it.
 *
 * Other valid reporting sources must remain available.
 */
test(
    'handles missing quality scoring source',
    () => {

        const sources = createDashboardSources();

        // Simulate a missing reporting source.
        delete sources.qualityScoring;

        const dashboard = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            dashboard.availability.qualityScoring,
            false
        );

        assert.equal(
            dashboard.availability.analytics,
            true
        );

        assert.equal(
            dashboard.availability.riskAnalysis,
            true
        );

        // ---------- Unavailable metrics ----------

        assert.equal(
            dashboard.metrics.total,
            null
        );

        assert.equal(
            dashboard.metrics.qualityScore,
            null
        );

        assert.equal(
            dashboard.metrics.testStabilityIndex,
            null
        );

        assert.equal(
            dashboard.metrics.moduleHealthScore,
            null
        );

        assert.equal(
            dashboard.metrics.releaseQualityScore,
            null
        );

        // ---------- Metric availability ----------

        assert.equal(
            dashboard.metricAvailability.total,
            false
        );

        assert.equal(
            dashboard.metricAvailability.releaseQualityScore,
            false
        );

        // ---------- Independent metrics ----------

        // Module risk is obtained from risk-analysis.json.
        assert.equal(
            dashboard.metrics.moduleRiskScore,
            12
        );

        assert.equal(
            dashboard.metricAvailability.moduleRiskScore,
            true
        );
    }
);


// ============================================================
// TEST 07 — INVALID ANALYTICS SCHEMA
// ============================================================

/**
 * An empty object is valid JSON but does not
 * satisfy the analytics reporting schema.
 */
test(
    'rejects empty analytics objects',
    () => {

        assert.equal(
            validateSourceSchema(
                'analytics',
                {}
            ),
            false
        );
    }
);


// ============================================================
// TEST 08 — INVALID QUALITY SCORING STRUCTURE
// ============================================================

/**
 * A structurally invalid quality scoring report
 * must not be treated as available reporting data.
 */
test(
    'rejects invalid quality scoring structure',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring = available({

            unrelatedProperty: true
        });

        const dashboard = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            dashboard.availability.qualityScoring,
            false
        );

        // ---------- Source validation error ----------

        assert.match(
            dashboard.sourceErrors.qualityScoring,
            /Invalid reporting schema/
        );

        // ---------- Unavailable metrics ----------

        assert.equal(
            dashboard.metrics.total,
            null
        );

        assert.equal(
            dashboard.metrics.qualityScore,
            null
        );

        // ---------- Independent source ----------

        assert.equal(
            dashboard.availability.analytics,
            true
        );
    }
);


// ============================================================
// TEST 09 — INVALID NUMERIC METRIC TYPES
// ============================================================

/**
 * Numeric metrics must be actual numbers.
 *
 * A numeric string must not be silently accepted
 * or converted into a valid numeric metric.
 */
test(
    'rejects invalid numeric metric types',
    () => {

        const sources = createDashboardSources();

        // Introduce only the invalid property
        // relevant to this test.
        sources.qualityScoring.data
            .execution.totalTests = '100';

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
            dashboard.metricAvailability.total,
            false
        );

        assert.match(
            dashboard.sourceErrors.qualityScoring,
            /Invalid reporting schema/
        );
    }
);


// ============================================================
// TEST 10 — ORIGINAL EXECUTION CONTEXT
// ============================================================

/**
 * Dashboard deployment metadata must not replace
 * the original Playwright execution metadata.
 *
 * The reporting sources represent the original
 * execution, while the second argument simulates
 * a different GitHub Pages deployment context.
 */
test(
    'preserves original reporting execution context',
    () => {

        const sources = createDashboardSources();

        const dashboard = buildDashboardData(
            sources,
            {
                eventName: 'workflow_dispatch',

                runId: 'deployment-run'
            }
        );

        // ---------- Original execution context ----------

        assert.equal(
            dashboard.execution.eventName,
            'schedule'
        );

        assert.equal(
            dashboard.execution.runId,
            '123456789'
        );

        assert.equal(
            dashboard.execution.runNumber,
            '25'
        );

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
            '@all'
        );

        // ---------- Execution timestamps ----------

        assert.equal(
            dashboard.execution.startedAt,
            '2026-12-10T02:58:00.000Z'
        );

        assert.equal(
            dashboard.execution.completedAt,
            '2026-12-10T03:00:00.000Z'
        );

        assert.equal(
            dashboard.execution.reportGeneratedAt,
            '2026-12-10T03:00:00.000Z'
        );

        // ---------- Execution duration ----------

        assert.equal(
            dashboard.metrics.executionDuration,
            '120s'
        );

        // ---------- Deployment context protection ----------

        assert.notEqual(
            dashboard.execution.runId,
            'deployment-run'
        );

        assert.notEqual(
            dashboard.execution.eventName,
            'workflow_dispatch'
        );
    }
);


// ============================================================
// TEST 11 — RELEASE GOVERNANCE SAFETY
// ============================================================

/**
 * The QA Reporting Portal is an informational
 * reporting platform.
 *
 * It must never authorize or automatically
 * initiate deployments.
 *
 * Even when the source contains authorization
 * flags set to true, the public dashboard must
 * preserve its non-authorizing behavior.
 */
test(
    'dashboard cannot authorize deployment',
    () => {

        const sources = createDashboardSources();

        sources.qualityScoring.data
            .releaseGovernance.deploymentAuthorization = true;

        sources.qualityScoring.data
            .releaseGovernance.automaticDeployment = true;

        const dashboard = buildDashboardData(sources);

        // Governance information remains available.
        assert.equal(
            dashboard.releaseGovernance.available,
            true
        );

        // Dashboard cannot authorize deployment.
        assert.equal(
            dashboard.releaseGovernance
                .deploymentAuthorization,
            false
        );

        // Dashboard cannot automatically deploy.
        assert.equal(
            dashboard.releaseGovernance
                .automaticDeployment,
            false
        );
    }
);