
/**
 * ============================================================
 * QA REPORTING PORTAL - DASHBOARD ADAPTER UNIT TESTS
 * ============================================================
 *
 * File:
 * .github/scripts/reporting/generate-dashboard-data.test.js
 *
 * Purpose:
 * Validate the dashboard data adapter independently
 * from the GitHub Actions workflow and GitHub Pages.
 *
 * Tests cover:
 *
 * 1. Successful JSON file reading.
 * 2. Missing source file handling.
 * 3. Invalid JSON handling.
 * 4. Dashboard data generation.
 * 5. Correct source availability flags.
 * 6. Preservation of zero values.
 * 7. Preservation of unavailable/null values.
 * 8. Handling of optional reporting sources.
 * 9. Handling of all reporting sources being unavailable.
 * 10. Output directory creation and JSON writing.
 *
 * IMPORTANT:
 * These tests validate the adapter's data mapping.
 * They must not duplicate the calculations performed
 * by the existing analytics generators.
 * ============================================================
 */

'use strict';

/**
 * Import Node.js built-in modules.
 *
 * node:test:
 * Provides the built-in test runner.
 *
 * node:assert/strict:
 * Provides assertions for expected results.
 *
 * node:fs:
 * Allows creation and removal of temporary test files.
 *
 * node:os:
 * Provides the operating system temporary directory.
 *
 * node:path:
 * Safely constructs file paths.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

/**
 * Import the functions under test.
 *
 * The adapter must export these functions.
 */
const {
    readJson,
    buildDashboardData,
    writeDashboardData
} = require('./generate-dashboard-data');

/**
 * Import shared reporting fixtures.
 *
 * Both unit and integration tests consume the
 * same reporting data structures.
 */
const {
    available,
    unavailable,
    createDashboardSources
} = require('./fixtures/dashboard-sources');

/**
 * Create a unique temporary directory for each test.
 *
 * This avoids modifying real reporting files or
 * site/data/dashboard.json during unit testing.
 *
 * The directory will be removed after the test.
 */
function createTempDirectory() {

    return fs.mkdtempSync(
        path.join(os.tmpdir(), 'qa-dashboard-test-')
    );
}

/**
 * Create a temporary JSON file.
 *
 * This helper allows tests to simulate existing
 * reporting output files.
 *
 * @param {string} directory - Temporary directory.
 * @param {string} filename - JSON filename.
 * @param {Object} data - Data to write.
 * @returns {string} Absolute file path.
 */
function createJsonFile(directory, filename, data) {

    const filePath = path.join(directory, filename);

    fs.writeFileSync(
        filePath,
        JSON.stringify(data, null, 2),
        'utf8'
    );

    return filePath;
}

/**
 * Backward-compatible helper for available sources.
 */
function availableSource(data) {

    return available(data);
}

/**
 * Backward-compatible helper for unavailable sources.
 */
function unavailableSource(
    error = 'Source unavailable'
) {

    return unavailable(error);
}

/**
 * Create fresh reporting sources for each test.
 *
 * Use shared nested fixtures instead of the
 * previous flat reporting structures.
 */
function createSampleSources() {

    return createDashboardSources();
}

/**
 * Shared execution metadata for the tests.
 *
 * In production, these values should come from
 * the GitHub Actions environment or workflow context.
 */
function createExecutionMetadata() {

    return {
        eventName: 'schedule',
        runId: '123456789',
        runNumber: '25'
    };
}

/**
 * TEST 1
 *
 * Successfully reads a valid JSON file.
 *
 * Expected:
 * - available is true.
 * - data contains the parsed JSON.
 * - error is null.
 */
test('readJson should read valid JSON successfully', () => {

    const directory = createTempDirectory();

    try {

        const expectedData = {
            total: 100,
            passed: 90
        };

        const filePath = createJsonFile(
            directory,
            'analytics.json',
            expectedData
        );

        const result = readJson(filePath);

        assert.equal(result.available, true);

        assert.deepEqual(
            result.data,
            expectedData
        );

        assert.equal(result.error, null);

    } finally {

        // Always clean up the temporary test directory.
        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    }
});

/**
 * TEST 2
 *
 * Handles a missing JSON source file.
 *
 * Expected:
 * - available is false.
 * - data is null.
 * - an error message is provided.
 *
 * A missing source should not crash the entire
 * dashboard generation process.
 */
test('readJson should handle a missing source file', () => {

    const directory = createTempDirectory();

    try {

        const missingPath = path.join(
            directory,
            'missing-analytics.json'
        );

        const result = readJson(missingPath);

        assert.equal(result.available, false);

        assert.equal(result.data, null);

        assert.ok(
            typeof result.error === 'string' &&
            result.error.length > 0
        );

    } finally {

        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    }
});

/**
 * TEST 3
 *
 * Handles invalid JSON.
 *
 * Example of invalid JSON:
 * { "total": 100,
 *
 * Expected:
 * - available is false.
 * - data is null.
 * - an error message is provided.
 *
 * The adapter must not treat invalid JSON as
 * successfully available reporting data.
 */
test('readJson should handle invalid JSON', () => {

    const directory = createTempDirectory();

    try {

        const filePath = path.join(
            directory,
            'invalid.json'
        );

        fs.writeFileSync(
            filePath,
            '{ "total": 100, ',
            'utf8'
        );

        const result = readJson(filePath);

        assert.equal(result.available, false);

        assert.equal(result.data, null);

        assert.ok(result.error);

    } finally {

        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    }
});

/**
 * TEST 4
 *
 * Validate mapping when all reporting sources
 * are available and structurally valid.
 *
 * Expected:
 * - Original execution context is preserved.
 * - All reporting sources remain available.
 * - Nested execution metrics are mapped.
 * - Quality intelligence scores are mapped.
 * - Release assessment remains separate from
 *   recommendations and governance.
 */
test(
    'buildDashboardData should map all available sources',
    () => {

        const sources = createSampleSources();

        // Build the dashboard using source metadata.
        const result = buildDashboardData(sources);

        // ---------- Dashboard metadata ----------

        assert.ok(result.generatedAt);

        assert.equal(
            result.schemaVersion,
            '1.0.0'
        );

        // ---------- Execution context ----------

        assert.deepEqual(
            result.execution,
            {
                eventName: 'schedule',

                runId: '123456789',

                runNumber: '25',

                repository:
                    'qa-portfolio/ui-automation-playwright-javascript',

                browser: 'chromium',

                environment: 'qa',

                executedTag: '@all',

                startedAt:
                    '2026-12-10T02:58:00.000Z',

                completedAt:
                    '2026-12-10T03:00:00.000Z',

                reportGeneratedAt:
                    '2026-12-10T03:00:00.000Z'
            }
        );

        // ---------- Source availability ----------

        const expectedSources = [
            'analytics',
            'applicationHealth',
            'qualityScoring',
            'riskAnalysis',
            'notificationData',
            'releaseRecommendations',
            'qualityGates',
            'releaseReadiness',
            'releaseGovernance'
        ];

        for (const source of expectedSources) {

            assert.equal(
                result.availability[source],
                true,
                `${source} should be available`
            );
        }

        // ---------- Execution metrics ----------

        assert.equal(result.metrics.total, 100);

        assert.equal(result.metrics.executed, 98);

        assert.equal(result.metrics.passed, 90);

        assert.equal(result.metrics.failed, 5);

        assert.equal(result.metrics.flaky, 3);

        assert.equal(result.metrics.skipped, 2);

        assert.equal(result.metrics.passRate, 93);

        assert.equal(result.metrics.failureRate, 5);

        assert.equal(result.metrics.flakyRate, 3);

        assert.equal(
            result.metrics.executionDuration,
            '120s'
        );

        assert.equal(
            result.metrics.latestExecutionTimestamp,
            '2026-12-10T03:00:00.000Z'
        );

        // ---------- Quality intelligence ----------

        assert.equal(
            result.metrics.qualityScore,
            92
        );

        assert.equal(
            result.metrics.testStabilityIndex,
            95
        );

        assert.equal(
            result.metrics.moduleHealthScore,
            88
        );

        assert.equal(
            result.metrics.moduleRiskScore,
            12
        );

        assert.equal(
            result.metrics.releaseQualityScore,
            92
        );

        // ---------- Application health ----------

        assert.equal(
            result.applicationHealth.available,
            true
        );

        assert.equal(
            result.applicationHealth.source,
            'application-health.json'
        );

        assert.equal(
            result.applicationHealth.applications.length,
            1
        );

        // ---------- Release assessment ----------

        assert.equal(
            result.releaseReadiness.status,
            'CONDITIONAL GO'
        );

        assert.equal(
            result.qualityGates.status,
            'FAILED'
        );

        assert.equal(
            result.releaseRecommendations.status,
            'NO-GO'
        );

        assert.equal(
            result.releaseGovernance.status,
            'NO-GO'
        );

        assert.equal(
            result.releaseGovernance.blocked,
            true
        );

        // ---------- Governance safety ----------

        assert.equal(
            result.releaseGovernance.deploymentAuthorization,
            false
        );

        assert.equal(
            result.releaseGovernance.automaticDeployment,
            false
        );
    }
);

/**
 * TEST 5
 *
 * Missing standalone governance source must not
 * prevent other reporting data from being displayed.
 *
 * Consolidated governance information may still
 * exist in the quality scoring dashboard.
 */
test(
    'buildDashboardData should handle a missing optional source',
    () => {

        const sources = createSampleSources();

        // Simulate a missing standalone governance file.
        sources.releaseGovernance = unavailableSource(
            'Release governance file not found'
        );

        const result = buildDashboardData(sources);

        // Other reporting sources remain available.
        assert.equal(
            result.availability.analytics,
            true
        );

        assert.equal(
            result.availability.qualityScoring,
            true
        );

        // The standalone governance source is unavailable.
        assert.equal(
            result.availability.releaseGovernance,
            false
        );

        // Execution metrics remain available.
        assert.equal(
            result.metrics.total,
            100
        );

        // Consolidated governance data is still available.
        assert.equal(
            result.releaseGovernance.available,
            true
        );

        assert.equal(
            result.releaseGovernance.status,
            'NO-GO'
        );

        // Preserve the standalone source error.
        assert.match(
            result.sourceErrors.releaseGovernance,
            /Release governance file not found/
        );
    }
);

/**
 * TEST 5A
 *
 * Governance information must be unavailable when
 * neither the standalone governance source nor the
 * consolidated quality scoring report contains it.
 */
test(
    'buildDashboardData should handle completely unavailable governance',
    () => {

        const sources = createSampleSources();

        sources.releaseGovernance = unavailableSource(
            'Release governance file not found'
        );

        // Remove consolidated governance information.
        sources.qualityScoring.data.releaseGovernance = null;

        sources.qualityScoring.data
            .availability.releaseGovernance = false;

        const result = buildDashboardData(sources);

        assert.equal(
            result.availability.releaseGovernance,
            false
        );

        assert.equal(
            result.releaseGovernance,
            null
        );

        // Unrelated execution metrics remain available.
        assert.equal(
            result.metrics.total,
            100
        );
    }
);

/**
 * TEST 5B
 *
 * Fall back to analytics application metrics when
 * the dedicated application health source is missing.
 */
test(
    'buildDashboardData should fall back to analytics application data',
    () => {

        const sources = createSampleSources();

        sources.applicationHealth = unavailableSource(
            'Application health file not found'
        );

        const result = buildDashboardData(sources);

        assert.equal(
            result.availability.applicationHealth,
            false
        );

        assert.equal(
            result.availability.analytics,
            true
        );

        assert.equal(
            result.applicationHealth.available,
            true
        );

        assert.equal(
            result.applicationHealth.source,
            'analytics.json'
        );

        assert.deepEqual(
            result.applicationHealth.applications,
            sources.analytics.data.applications
        );
    }
);

/**
 * TEST 6
 *
 * Preserve zero-valued execution metrics when
 * the reporting source marks execution data
 * as available.
 */
test(
    'buildDashboardData should preserve valid zero values',
    () => {

        const sources = createSampleSources();

        // Simulate an execution containing only passed tests.
        sources.qualityScoring.data.execution = {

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

        sources.qualityScoring.data
            .availability.executionMetrics = true;

        const result = buildDashboardData(sources);

        // ---------- Execution counts ----------

        assert.equal(result.metrics.total, 100);

        assert.equal(result.metrics.executed, 100);

        assert.equal(result.metrics.passed, 100);

        assert.equal(result.metrics.failed, 0);

        assert.equal(result.metrics.flaky, 0);

        assert.equal(result.metrics.skipped, 0);

        // ---------- Execution rates ----------

        assert.equal(result.metrics.passRate, 100);

        assert.equal(result.metrics.failureRate, 0);

        assert.equal(result.metrics.flakyRate, 0);

        // ---------- Metric availability ----------

        assert.equal(
            result.metricAvailability.failed,
            true
        );

        assert.equal(
            result.metricAvailability.flaky,
            true
        );

        assert.equal(
            result.metricAvailability.skipped,
            true
        );

        assert.equal(
            result.metricAvailability.failureRate,
            true
        );

        assert.equal(
            result.metricAvailability.flakyRate,
            true
        );
    }
);

/**
 * TEST 6A
 *
 * A valid quality score of zero must not be
 * converted to null.
 *
 * These predefined scores test adapter mapping,
 * not the underlying quality scoring formulas.
 */
test(
    'buildDashboardData should preserve available zero quality scores',
    () => {

        const sources = createSampleSources();

        const scores =
            sources.qualityScoring.data.scores;

        scores.testExecutionQuality = {

            available: true,

            score: 0
        };

        scores.testStabilityIndex = {

            available: true,

            score: 0,

            status: 'UNSTABLE'
        };

        scores.moduleHealth = {

            available: true,

            lowestModuleHealthScore: 0,

            status: '🔴 Critical',

            modules: []
        };

        scores.releaseQuality = {

            available: true,

            score: 0,

            status: 'NO-GO'
        };

        const result = buildDashboardData(sources);

        assert.equal(
            result.metrics.qualityScore,
            0
        );

        assert.equal(
            result.metrics.testStabilityIndex,
            0
        );

        assert.equal(
            result.metrics.moduleHealthScore,
            0
        );

        assert.equal(
            result.metrics.releaseQualityScore,
            0
        );

        assert.equal(
            result.metricAvailability.qualityScore,
            true
        );

        assert.equal(
            result.metricAvailability.testStabilityIndex,
            true
        );

        assert.equal(
            result.metricAvailability.moduleHealthScore,
            true
        );

        assert.equal(
            result.metricAvailability.releaseQualityScore,
            true
        );
    }
);

/**
 * TEST 6B
 *
 * A valid module risk score of zero represents
 * an available metric, not missing reporting data.
 */
test(
    'buildDashboardData should preserve a zero module risk score',
    () => {

        const sources = createSampleSources();

        sources.riskAnalysis.data.topRiskModule = {

            application: 'SauceDemo',

            module: 'inventory',

            riskScore: 0,

            healthScore: 100
        };

        const result = buildDashboardData(sources);

        assert.equal(
            result.metrics.moduleRiskScore,
            0
        );

        assert.equal(
            result.metricAvailability.moduleRiskScore,
            true
        );
    }
);

/**
 * TEST 6C
 *
 * A zero-test execution must not be interpreted
 * as a successful or healthy execution.
 *
 * Respect the reporting source availability flag.
 */
test(
    'buildDashboardData should respect unavailable zero-test execution metrics',
    () => {

        const sources = createSampleSources();

        const qualityScoring =
            sources.qualityScoring.data;

        qualityScoring.availability.executionMetrics = false;

        qualityScoring.execution = {

            totalTests: 0,

            executedTests: 0,

            passedTests: 0,

            failedTests: 0,

            flakyTests: 0,

            skippedTests: 0,

            passRate: 0,

            failureRate: 0,

            flakyRate: 0
        };

        const result = buildDashboardData(sources);

        // The JSON source is structurally valid.
        assert.equal(
            result.availability.qualityScoring,
            true
        );

        // Execution metrics are explicitly unavailable.
        assert.equal(
            result.metrics.total,
            null
        );

        assert.equal(
            result.metrics.executed,
            null
        );

        assert.equal(
            result.metrics.passed,
            null
        );

        assert.equal(
            result.metrics.passRate,
            null
        );

        assert.equal(
            result.metricAvailability.total,
            false
        );

        assert.equal(
            result.metricAvailability.passRate,
            false
        );
    }
);

/**
 * TEST 7
 *
 * Missing quality scoring source must result
 * in unavailable quality intelligence metrics.
 *
 * Other valid reporting sources must remain
 * available.
 */
test(
    'buildDashboardData should preserve unavailable metrics as null',
    () => {

        const sources = createSampleSources();

        sources.qualityScoring = unavailableSource(
            'Quality scoring report not found'
        );

        const result = buildDashboardData(sources);

        // ---------- Source availability ----------

        assert.equal(
            result.availability.analytics,
            true
        );

        assert.equal(
            result.availability.riskAnalysis,
            true
        );

        assert.equal(
            result.availability.qualityScoring,
            false
        );

        // ---------- Unavailable metrics ----------

        assert.equal(
            result.metrics.total,
            null
        );

        assert.equal(
            result.metrics.qualityScore,
            null
        );

        assert.equal(
            result.metrics.testStabilityIndex,
            null
        );

        assert.equal(
            result.metrics.moduleHealthScore,
            null
        );

        assert.equal(
            result.metrics.releaseQualityScore,
            null
        );

        // ---------- Independent metrics ----------

        // Module risk comes from risk-analysis.json,
        // so it should remain available.
        assert.equal(
            result.metrics.moduleRiskScore,
            12
        );

        assert.equal(
            result.metricAvailability.moduleRiskScore,
            true
        );

        assert.equal(
            result.metricAvailability.qualityScore,
            false
        );
    }
);

/**
 * TEST 7A
 *
 * A valid quality scoring report may contain
 * unavailable individual metrics.
 */
test(
    'buildDashboardData should preserve unavailable individual quality scores',
    () => {

        const sources = createSampleSources();

        sources.qualityScoring.data
            .availability.testStabilityIndex = false;

        sources.qualityScoring.data
            .scores.testStabilityIndex = {

                available: false,

                score: null,

                status: 'UNKNOWN',

                reason:
                    'Insufficient historical execution data.',

                runsAnalyzed: 0
            };

        const result = buildDashboardData(sources);

        // The report itself is available.
        assert.equal(
            result.availability.qualityScoring,
            true
        );

        // The individual score is unavailable.
        assert.equal(
            result.metrics.testStabilityIndex,
            null
        );

        assert.equal(
            result.metricAvailability.testStabilityIndex,
            false
        );

        // Preserve the reason for unavailability.
        assert.equal(
            result.qualityIntelligence
                .testStabilityIndex.reason,
            'Insufficient historical execution data.'
        );

        // Other scores remain available.
        assert.equal(
            result.metrics.qualityScore,
            92
        );
    }
);

/**
 * TEST 8
 *
 * Handles all reporting sources being unavailable.
 *
 * Expected:
 * - all availability flags are false.
 * - metric values are null.
 * - the adapter still returns a valid dashboard structure.
 *
 * This allows the portal to display a controlled
 * unavailable-data state instead of crashing.
 */
test('buildDashboardData should handle all sources unavailable', () => {

    /**
     * Mark every configured reporting source
     * as unavailable.
     */
    const unavailableSources = {
        analytics: unavailableSource(),
        applicationHealth: unavailableSource(),
        qualityScoring: unavailableSource(),
        riskAnalysis: unavailableSource(),
        notificationData: unavailableSource(),
        releaseRecommendations: unavailableSource(),
        qualityGates: unavailableSource(),
        releaseReadiness: unavailableSource(),
        releaseGovernance: unavailableSource()
    };

    const result = buildDashboardData(
        unavailableSources
    );

    assert.ok(result.availability);

    assert.ok(result.metrics);

    for (const available of Object.values(result.availability)) {
        assert.equal(available, false);
    }

    assert.equal(result.metrics.total, null);

    assert.equal(result.metrics.passed, null);

    assert.equal(result.metrics.failed, null);

    assert.equal(result.metrics.passRate, null);

    assert.equal(result.metrics.qualityScore, null);

    // All individual metrics must be unavailable.
    for (const available of Object.values(result.metricAvailability)
    ) {

        assert.equal(available, false);
    }

    // Missing reporting data must not fabricate
    // execution context.
    assert.equal(result.execution.runId, null);

    assert.equal(result.execution.eventName, null);

    assert.equal(
        result.execution.reportGeneratedAt,
        null
    );
});

/**
 * TEST 9
 *
 * Writes dashboard JSON to the specified output path.
 *
 * The output directory does not initially exist.
 *
 * Expected:
 * - the adapter creates the directory.
 * - the dashboard JSON file is created.
 * - the written JSON can be parsed.
 * - the written data matches the original object.
 */
test('writeDashboardData should create the directory and write JSON', () => {

    const directory = createTempDirectory();

    try {

        const outputPath = path.join(
            directory,
            'generated',
            'data',
            'dashboard.json'
        );

        const dashboardData = {
            generatedAt: '2026-12-09T08:00:00.000Z',
            execution: createExecutionMetadata(),
            availability: {
                analytics: true
            },
            metrics: {
                total: 100,
                passed: 90,
                failed: 5,
                flaky: 3,
                skipped: 2,
                passRate: 93,
                qualityScore: 92
            }
        };

        writeDashboardData(
            outputPath,
            dashboardData
        );

        assert.equal(
            fs.existsSync(outputPath),
            true
        );

        const writtenData = JSON.parse(
            fs.readFileSync(outputPath, 'utf8')
        );

        assert.deepEqual(
            writtenData,
            dashboardData
        );

    } finally {

        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    }
});