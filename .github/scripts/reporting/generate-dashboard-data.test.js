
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
 * Create a source result using the adapter's
 * expected readJson() return structure.
 *
 * @param {Object} data - Parsed JSON data.
 * @returns {Object}
 */
function availableSource(data) {

    return {
        available: true,
        data,
        error: null
    };
}

/**
 * Create an unavailable source result.
 *
 * This represents a missing or invalid source.
 *
 * @param {string} error - Explanation of the failure.
 * @returns {Object}
 */
function unavailableSource(error = 'Source unavailable') {

    return {
        available: false,
        data: null,
        error
    };
}

/**
 * Sample source data.
 *
 * These are representative fixtures for testing the
 * adapter's structure. They are NOT intended to define
 * the actual schemas of your production reporting files.
 *
 * Replace or extend these objects once the real JSON
 * schemas have been confirmed.
 */
function createSampleSources() {

    return {
        analytics: availableSource({
            total: 100,
            passed: 90,
            failed: 5,
            flaky: 3,
            skipped: 2,
            passRate: 93,
            executionDuration: 120
        }),

        applicationHealth: availableSource({
            status: 'Healthy'
        }),

        qualityScoring: availableSource({
            qualityScore: 92,
            testStabilityIndex: 95,
            releaseQualityScore: 92
        }),

        riskAnalysis: availableSource({
            moduleHealthScore: 88,
            moduleRiskScore: 12
        }),

        releaseRecommendations: availableSource({
            recommendation: 'Ready for review'
        }),

        qualityGates: availableSource({
            status: 'passed'
        }),

        releaseReadiness: availableSource({
            status: 'ready'
        }),

        releaseGovernance: availableSource({
            status: 'approved'
        })
    };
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
 * Generates normalized dashboard data when
 * all reporting sources are available.
 *
 * Expected:
 * - execution metadata is preserved.
 * - availability flags are true.
 * - existing metric values are mapped.
 * - optional reporting sections are included.
 *
 * This test checks mapping only. It does not
 * recalculate any QA metric.
 */
test('buildDashboardData should map all available sources', () => {

    const sources = createSampleSources();

    const execution = createExecutionMetadata();

    const result = buildDashboardData(
        sources,
        execution
    );

    assert.ok(result.generatedAt);

    assert.deepEqual(
        result.execution,
        execution
    );

    assert.equal(
        result.availability.analytics,
        true
    );

    assert.equal(
        result.availability.applicationHealth,
        true
    );

    assert.equal(
        result.availability.qualityScoring,
        true
    );

    assert.equal(
        result.availability.riskAnalysis,
        true
    );

    assert.equal(result.metrics.total, 100);

    assert.equal(result.metrics.passed, 90);

    assert.equal(result.metrics.failed, 5);

    assert.equal(result.metrics.flaky, 3);

    assert.equal(result.metrics.skipped, 2);

    assert.equal(result.metrics.passRate, 93);

    assert.equal(result.metrics.qualityScore, 92);

    assert.equal(result.metrics.testStabilityIndex, 95);

    assert.equal(result.metrics.moduleHealthScore, 88);

    assert.equal(result.metrics.moduleRiskScore, 12);

    assert.equal(result.metrics.releaseQualityScore, 92);
});

/**
 * TEST 5
 *
 * Handles a missing optional reporting source.
 *
 * Example:
 * Analytics data exists, but release governance
 * data has not been generated.
 *
 * Expected:
 * - analytics remains available.
 * - releaseGovernance is unavailable.
 * - other available metrics are preserved.
 * - the adapter does not fail completely.
 */
test('buildDashboardData should handle a missing optional source', () => {

    const sources = createSampleSources();

    sources.releaseGovernance = unavailableSource(
        'Release governance file not found'
    );

    const result = buildDashboardData(
        sources,
        createExecutionMetadata()
    );

    assert.equal(
        result.availability.analytics,
        true
    );

    assert.equal(
        result.availability.releaseGovernance,
        false
    );

    assert.equal(
        result.metrics.total,
        100
    );

    assert.equal(
        result.releaseGovernance,
        null
    );
});

/**
 * TEST 6
 *
 * Ensures zero is preserved as a valid metric.
 *
 * Zero must not be converted to null or N/A.
 *
 * This is particularly important when:
 * - No tests failed.
 * - No tests were flaky.
 * - No tests were skipped.
 * - A valid score is zero.
 */
test('buildDashboardData should preserve valid zero values', () => {

    const sources = createSampleSources();

    sources.analytics = availableSource({
        total: 0,
        passed: 0,
        failed: 0,
        flaky: 0,
        skipped: 0,
        passRate: 0,
        executionDuration: 0
    });

    sources.qualityScoring = availableSource({
        qualityScore: 0,
        testStabilityIndex: 0,
        releaseQualityScore: 0
    });

    sources.riskAnalysis = availableSource({
        moduleHealthScore: 0,
        moduleRiskScore: 0
    });

    const result = buildDashboardData(
        sources,
        createExecutionMetadata()
    );

    assert.equal(result.metrics.total, 0);

    assert.equal(result.metrics.passed, 0);

    assert.equal(result.metrics.failed, 0);

    assert.equal(result.metrics.flaky, 0);

    assert.equal(result.metrics.skipped, 0);

    assert.equal(result.metrics.passRate, 0);

    assert.equal(result.metrics.qualityScore, 0);

    assert.equal(result.metrics.testStabilityIndex, 0);

    assert.equal(result.metrics.moduleHealthScore, 0);

    assert.equal(result.metrics.moduleRiskScore, 0);

    assert.equal(result.metrics.releaseQualityScore, 0);
});

/**
 * TEST 7
 *
 * Ensures unavailable metrics remain null.
 *
 * A missing value must not be silently converted to zero.
 *
 * Example:
 * Analytics exists, but a quality score was not generated.
 *
 * Expected:
 * - source availability is false.
 * - unavailable metric values remain null.
 */
test('buildDashboardData should preserve unavailable metrics as null', () => {

    const sources = createSampleSources();

    sources.qualityScoring = unavailableSource(
        'Quality scoring report not found'
    );

    const result = buildDashboardData(
        sources,
        createExecutionMetadata()
    );

    assert.equal(
        result.availability.qualityScoring,
        false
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
        result.metrics.releaseQualityScore,
        null
    );
});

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

    const unavailableSources = {
        analytics: unavailableSource(),
        applicationHealth: unavailableSource(),
        qualityScoring: unavailableSource(),
        riskAnalysis: unavailableSource(),
        releaseRecommendations: unavailableSource(),
        qualityGates: unavailableSource(),
        releaseReadiness: unavailableSource(),
        releaseGovernance: unavailableSource()
    };

    const result = buildDashboardData(
        unavailableSources,
        createExecutionMetadata()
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