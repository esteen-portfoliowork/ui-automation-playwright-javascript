
/**
 * ============================================================
 * QA REPORTING PORTAL - DASHBOARD DATA GENERATOR
 * ============================================================
 *
 * File:
 * .github/scripts/reporting/generate-dashboard-data.js
 *
 * Purpose:
 * 1. Read existing reporting JSON files.
 * 2. Check whether each reporting source is available.
 * 3. Normalize reporting data into a dashboard structure.
 * 4. Preserve valid zero values and unavailable null values.
 * 5. Generate site/data/dashboard.json.
 * 6. Export reusable functions for unit testing.
 *
 * IMPORTANT:
 * This script acts as a DATA ADAPTER.
 *
 * It must not duplicate calculations already performed
 * by the existing analytics and reporting generators.
 *
 * Actual metric mappings should be completed after inspecting
 * the real source JSON schemas.
 * ============================================================
 */

'use strict';

// ============================================================
// 1. IMPORT DEPENDENCIES
// ============================================================

/**
 * Node.js file system module.
 *
 * Used to:
 * - Check whether reporting files exist.
 * - Read reporting JSON files.
 * - Create output directories.
 * - Write dashboard.json.
 */
const fs = require('fs');

/**
 * Node.js path module.
 *
 * Used to construct file paths safely across
 * Windows, Linux, and GitHub Actions environments.
 */
const path = require('path');


// ============================================================
// 2. CONFIGURATION
// ============================================================

/**
 * Resolve the repository root directory.
 *
 * Current file location:
 * .github/scripts/reporting/generate-dashboard-data.js
 *
 * Directory traversal:
 * reporting -> scripts -> .github -> repository root
 *
 * Therefore, ../../.. resolves to the repository root.
 */
const ROOT = path.resolve(__dirname, '../../..');

/**
 * Dashboard JSON output location.
 *
 * The generated file will be used by the GitHub Pages
 * frontend through:
 *
 * site/assets/js/app.js
 *
 * Output:
 * site/data/dashboard.json
 */
const DASHBOARD_OUTPUT = path.join(
    ROOT,
    'site/data/dashboard.json'
);

/**
 * Reporting source configuration.
 *
 * Environment variables can override the default paths.
 *
 * When no environment variable is configured, the adapter
 * uses the existing reporting files in the repository root.
 *
 * This supports both local execution and GitHub Actions
 * without requiring nine repository variables.
 */
const SOURCES = {
    analytics:
        process.env.ANALYTICS_JSON ||
        'analytics.json',

    applicationHealth:
        process.env.APPLICATION_HEALTH_JSON ||
        'application-health.json',

    qualityScoring:
        process.env.QUALITY_SCORING_JSON ||
        'quality-scoring-dashboard.json',

    riskAnalysis:
        process.env.RISK_ANALYSIS_JSON ||
        'risk-analysis.json',

    notificationData:
        process.env.NOTIFICATION_DATA_JSON ||
        'notification-data.json',

    releaseRecommendations:
        process.env.RELEASE_RECOMMENDATIONS_JSON ||
        'release-recommendations.json',

    qualityGates:
        process.env.QUALITY_GATES_JSON ||
        'quality-gates.json',

    releaseReadiness:
        process.env.RELEASE_READINESS_JSON ||
        'release-readiness.json',

    releaseGovernance:
        process.env.RELEASE_GOVERNANCE_JSON ||
        'release-governance.json'
};

// ============================================================
// 3. READ JSON SOURCE FILE
// ============================================================

/**
 * Reads and parses an individual reporting JSON file.
 *
 * This function is intentionally defensive.
 *
 * Possible outcomes:
 *
 * Available source:
 * {
 *     available: true,
 *     data: { ... },
 *     error: null
 * }
 *
 * Unavailable source:
 * {
 *     available: false,
 *     data: null,
 *     error: 'Reason for failure'
 * }
 *
 * A missing or invalid optional source should not
 * automatically prevent other sources from being used.
 *
 * @param {string} filePath - Relative or absolute JSON path.
 * @param {string} rootDirectory - Repository root directory.
 *
 * @returns {{
 *     available: boolean,
 *     data: Object|null,
 *     error: string|null
 * }}
 */
function readJsonFile(filePath, rootDirectory = ROOT) {

    // --------------------------------------------------------
    // 3.1 Check whether a source path was configured.
    // --------------------------------------------------------

    /**
     * An undefined or empty path means the corresponding
     * environment variable was not configured.
     *
     * Return an unavailable result instead of attempting
     * to read an undefined file path.
     */
    if (
        typeof filePath !== 'string' ||
        filePath.trim() === ''
    ) {
        return {
            available: false,
            data: null,
            error: 'Source path is not configured.'
        };
    }

    // --------------------------------------------------------
    // 3.2 Resolve the source path.
    // --------------------------------------------------------

    /**
     * Relative paths are resolved from the repository root.
     *
     * Absolute paths remain absolute.
     *
     * This supports both local execution and GitHub Actions.
     */
    const resolvedPath = path.resolve(
        rootDirectory,
        filePath
    );

    // --------------------------------------------------------
    // 3.3 Check whether the source file exists.
    // --------------------------------------------------------

    if (!fs.existsSync(resolvedPath)) {
        return {
            available: false,
            data: null,
            error: 'Source file does not exist.'
        };
    }

    // --------------------------------------------------------
    // 3.4 Read and parse the JSON file.
    // --------------------------------------------------------

    try {

        // Read the source file as UTF-8 text.
        const content = fs.readFileSync(
            resolvedPath,
            'utf8'
        );

        // Convert JSON text into a JavaScript object.
        const data = JSON.parse(content);

        /**
         * Only JSON objects are accepted as reporting
         * source documents.
         *
         * Arrays, null, and primitive JSON values are
         * not valid reporting document structures here.
         */
        if (
            data === null ||
            typeof data !== 'object' ||
            Array.isArray(data)
        ) {
            return {
                available: false,
                data: null,
                error: 'JSON source must contain an object.'
            };
        }

        // Return the successfully parsed reporting data.
        return {
            available: true,
            data,
            error: null
        };

    } catch (error) {

        /**
         * JSON parsing or file reading failed.
         *
         * Return a structured error instead of allowing
         * the entire dashboard generator to crash.
         */
        return {
            available: false,
            data: null,
            error: `Unable to read JSON source: ${error.message}`
        };
    }
}


// ============================================================
// 4. BUILD NORMALIZED DASHBOARD DATA
// ============================================================

/**
 * Check whether a value is a valid JSON object.
 */
function isObject(value) {

    return value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value);
}

/**
 * Check whether a reporting metric is either a finite
 * number or an explicitly unavailable null value.
 */
function isNullableNumber(value) {

    return value === null ||
        (
            typeof value === 'number' &&
            Number.isFinite(value)
        );
}

/**
 * Validate a quality score structure.
 *
 * An unavailable score must not contain a usable score.
 */
function isScoreStructure(
    value,
    field = 'score'
) {

    if (
        !isObject(value) ||
        typeof value.available !== 'boolean'
    ) {
        return false;
    }

    if (value.available === false) {
        return value[field] === null;
    }

    return typeof value[field] === 'number' &&
        Number.isFinite(value[field]) &&
        value[field] >= 0 &&
        value[field] <= 100;
}

/**
 * Validate required reporting structures.
 *
 * These checks validate the data contract rather than
 * recalculating reporting metrics.
 *
 * Additional field-level rules can be introduced as
 * the reporting contracts evolve.
 */
const SOURCE_VALIDATORS = {

    analytics: data =>
        isObject(data.execution) &&
        Array.isArray(data.applications) &&
        Array.isArray(data.modules) &&
        Array.isArray(data.tags),

    applicationHealth: data =>
        Array.isArray(data.applications),

    qualityScoring: data =>
        isObject(data.execution) &&
        isObject(data.availability) &&
        typeof data.availability.executionMetrics === 'boolean' &&
        isObject(data.scores) &&

        [
            'totalTests',
            'executedTests',
            'passedTests',
            'failedTests',
            'flakyTests',
            'skippedTests',
            'passRate'
        ].every(field =>
            isNullableNumber(data.execution[field])
        ) &&

        isScoreStructure(
            data.scores.testExecutionQuality
        ) &&

        isScoreStructure(
            data.scores.testStabilityIndex
        ) &&

        isScoreStructure(
            data.scores.moduleHealth,
            'lowestModuleHealthScore'
        ) &&

        isScoreStructure(
            data.scores.releaseQuality
        ),

    riskAnalysis: data =>
        isObject(data.summary) &&
        Array.isArray(data.modules) &&
        isObject(data.releaseReadiness),

    notificationData: data =>
        isObject(data.context) &&
        isObject(data.metrics),

    releaseRecommendations: data =>
        typeof data.recommendation === 'string',

    qualityGates: data =>
        typeof data.status === 'string' &&
        Array.isArray(data.results),

    releaseReadiness: data =>
        typeof data.available === 'boolean' &&
        typeof data.status === 'string',

    releaseGovernance: data =>
        typeof data.status === 'string'
};

/**
 * Validate a reporting source using its corresponding
 * source-specific validator.
 */
function validateSourceSchema(name, data) {

    if (!isObject(data)) {
        return false;
    }

    const validator = SOURCE_VALIDATORS[name];

    if (typeof validator !== 'function') {
        return false;
    }

    return validator(data);
}

/**
 * Builds the normalized dashboard data structure.
 *
 * This function receives reporting sources that have
 * already been processed by readJsonFile().
 *
 * Its responsibilities:
 * - Determine source availability.
 * - Preserve execution metadata.
 * - Map reporting data into the dashboard structure.
 * - Preserve zero values.
 * - Use null for unavailable metrics.
 * - Collect source errors.
 *
 * IMPORTANT:
 * This function does not calculate QA metrics.
 *
 * The actual metric mappings must be completed using
 * the real JSON structures from your existing generators.
 *
 * @param {Object} sources - Results from readJsonFile().
 * @param {Object} execution - GitHub Actions metadata.
 *
 * @returns {Object} Normalized dashboard data.
 */
function buildDashboardData(
    sources = {},
    execution = {}
) {

    // --------------------------------------------------------
    // 4.1 Define a safe source lookup helper.
    // --------------------------------------------------------

    /**
     * Normalize and validate an individual reporting source.
     *
     * File availability and schema validity are both
     * required before a source can be consumed.
     */
    function getSource(name) {

        const source = sources[name];

        // ---------- Source availability ----------

        if (
            !source ||
            source.available !== true ||
            !isObject(source.data)
        ) {

            return {
                available: false,
                data: null,
                error:
                    source?.error ||
                    'Source unavailable.'
            };
        }

        // ---------- Source schema validation ----------

        if (!validateSourceSchema(name, source.data)) {

            return {
                available: false,
                data: null,
                error:
                    `Invalid reporting schema: ${name}.`
            };
        }

        // ---------- Valid reporting source ----------

        return {
            available: true,
            data: source.data,
            error: null
        };
    }

    // --------------------------------------------------------
    // 4.2 Normalize source results.
    // --------------------------------------------------------

    /**
     * Keep the source names consistent throughout the
     * dashboard data structure.
     *
     * Each source is checked independently.
     */
    const normalizedSources = {
        analytics: getSource('analytics'),

        applicationHealth: getSource('applicationHealth'),

        qualityScoring: getSource('qualityScoring'),

        riskAnalysis: getSource('riskAnalysis'),

        notificationData: getSource('notificationData'),

        releaseRecommendations:
            getSource('releaseRecommendations'),

        qualityGates: getSource('qualityGates'),

        releaseReadiness: getSource('releaseReadiness'),

        releaseGovernance: getSource('releaseGovernance')
    };

    // --------------------------------------------------------
    // 4.3 Build source availability flags.
    // --------------------------------------------------------

    /**
     * These flags tell the frontend which reporting sources
     * were successfully loaded.
     *
     * A valid source can be available even if some of its
     * individual metrics are null.
     */
    const availability = {};

    for (
        const [name, result]
        of Object.entries(normalizedSources)
    ) {
        availability[name] = result.available;
    }

    /**
     * The dashboard flag indicates whether at least one
     * configured reporting source is available.
     */
    availability.dashboard = Object.values(
        availability
    ).some(Boolean);

    // --------------------------------------------------------
    // 4.4 Map existing reporting metrics.
    // --------------------------------------------------------

    /**
     * Accept finite numeric values only.
     *
     * Examples:
     * 0         -> 0
     * 95.25     -> 95.25
     * null      -> null
     * undefined -> null
     * "95"      -> null
     * NaN       -> null
     *
     * No metric calculation is performed.
     */
    function getNumericMetric(value) {

        return typeof value === 'number' &&
            Number.isFinite(value)
                ? value
                : null;
    }

    /**
     * Normalize optional text fields.
     *
     * Placeholder values are treated as unavailable.
     */
    function getTextMetric(value) {

        if (typeof value !== 'string') {
            return null;
        }

        const text = value.trim();

        if (
            text === '' ||
            ['N/A', 'UNKNOWN'].includes(text.toUpperCase())
        ) {
            return null;
        }

        return text;
    }

    /**
     * A quality score is usable only when the source
     * explicitly marks that score as available.
     *
     * This prevents an unavailable score from being
     * accidentally displayed as a valid zero.
     */
    function getAvailableScore(
        scoreData,
        field = 'score'
    ) {

        if (scoreData?.available !== true) {
            return null;
        }

        return getNumericMetric(
            scoreData[field]
        );
    }

    // --------------------------------------------------------
    // Existing reporting source documents.
    // --------------------------------------------------------

    const qualityScoring =
        normalizedSources.qualityScoring.data || {};

    const riskAnalysis =
        normalizedSources.riskAnalysis.data || {};

    const notificationData =
        normalizedSources.notificationData.data || {};

    // --------------------------------------------------------
    // Quality scoring dashboard execution metrics.
    // --------------------------------------------------------

    const executionMetrics =
        qualityScoring.execution || {};

    const executionMetricsAvailable =
        qualityScoring.availability?.executionMetrics === true;

    const scores =
        qualityScoring.scores || {};

    const notificationContext =
        notificationData.context || {};

    /**
     * Execution metrics must come from the existing
     * consolidated quality scoring report.
     *
     * Do not use notification-data.metrics as a fallback
     * because its environment-based defaults may be zero.
     */
    function getExecutionMetric(field) {

        if (!executionMetricsAvailable) {
            return null;
        }

        return getNumericMetric(
            executionMetrics[field]
        );
    }

    // --------------------------------------------------------
    // Normalize the dashboard metric contract.
    // --------------------------------------------------------

    const metrics = {

        // ---------- Test execution metrics ----------

        total:
            getExecutionMetric('totalTests'),

        executed:
            getExecutionMetric('executedTests'),

        passed:
            getExecutionMetric('passedTests'),

        failed:
            getExecutionMetric('failedTests'),

        flaky:
            getExecutionMetric('flakyTests'),

        skipped:
            getExecutionMetric('skippedTests'),

        passRate:
            getExecutionMetric('passRate'),

        failureRate:
            getExecutionMetric('failureRate'),

        flakyRate:
            getExecutionMetric('flakyRate'),

        // ---------- Execution metadata ----------

        // The existing notification generator returns a
        // formatted duration string, not a numeric duration.
        executionDuration:
            getTextMetric(
                notificationContext.executionDuration
            ),

        latestExecutionTimestamp:
            getTextMetric(
                notificationContext.endDate
            ),

        // ---------- Quality intelligence ----------

        qualityScore:
            getAvailableScore(
                scores.testExecutionQuality
            ),

        testStabilityIndex:
            getAvailableScore(
                scores.testStabilityIndex
            ),

        moduleHealthScore:
            getAvailableScore(
                scores.moduleHealth,
                'lowestModuleHealthScore'
            ),

        releaseQualityScore:
            getAvailableScore(
                scores.releaseQuality
            ),

        // ---------- Module risk ----------

        // The existing risk generator already identifies
        // the highest-risk module.
        moduleRiskScore:
            getNumericMetric(
                riskAnalysis.topRiskModule?.riskScore
            )
    };

    /**
     * Track availability for each individual dashboard metric.
     *
     * A valid source may still contain unavailable metrics.
     *
     * Important:
     * 0 is available.
     * null is unavailable.
     */
    const metricAvailability = Object.fromEntries(

        Object.entries(metrics).map(
            ([name, value]) => [
                name,
                value !== null &&
                value !== undefined
            ]
        )
    );

    // --------------------------------------------------------
    // 4.5 Collect source errors.
    // --------------------------------------------------------

    /**
     * Store errors for unavailable sources.
     *
     * This makes troubleshooting easier because the
     * dashboard JSON records why a source could not be used.
     *
     * Example:
     *
     * {
     *     analytics: "Source file does not exist.",
     *     qualityScoring: "Source path is not configured."
     * }
     */
    const sourceErrors = Object.fromEntries(
        Object.entries(normalizedSources)
            .filter(([, result]) => !result.available)
            .map(([name, result]) => [
                name,
                result.error
            ])
    );

    /**
     * Preserve reporting source timestamps.
     *
     * Some existing reporting generators do not currently
     * provide a generatedAt property.
     *
     * Do not substitute the current time for missing source
     * timestamps because that would misrepresent freshness.
     */
    const sourceMetadata = Object.fromEntries(

        Object.entries(normalizedSources).map(
            ([name, source]) => [

                name,

                {
                    available: source.available,

                    generatedAt:
                        source.data?.generatedAt ?? null,

                    error:
                        source.error ?? null
                }
            ]
        )
    );

    // --------------------------------------------------------
    // 4.6 Build the final dashboard data object.
    // --------------------------------------------------------

    const dashboard = {

        schemaVersion: '1.0.0',

        /**
         * Timestamp showing when this dashboard data
         * was generated.
         */
        generatedAt: new Date().toISOString(),

        /**
         * Preserve the original reporting execution context.
         *
         * Do not use the GitHub Pages deployment workflow's
         * event name, run number, or run ID as test metadata.
         */
        execution: {

            eventName:
                getTextMetric(
                    qualityScoring.context?.eventName
                ) ??
                getTextMetric(
                    notificationContext.eventName
                ),

            runId:
                getTextMetric(
                    notificationContext.runId
                ),

            runNumber:
                getTextMetric(
                    notificationContext.runNumber
                ) ??
                getTextMetric(
                    qualityScoring.context?.runNumber
                ),

            repository:
                getTextMetric(
                    qualityScoring.context?.repository
                ),

            browser:
                getTextMetric(
                    qualityScoring.context?.browser
                ),

            environment:
                getTextMetric(
                    qualityScoring.context?.environment
                ),

            executedTag:
                getTextMetric(
                    qualityScoring.context?.executedTag
                ),

            startedAt:
                getTextMetric(
                    notificationContext.startDate
                ),

            completedAt:
                getTextMetric(
                    notificationContext.endDate
                ),

            reportGeneratedAt:
                qualityScoring.generatedAt ?? null
        },

        /**
         * Reporting source availability.
         *
         * The frontend can use these flags to distinguish
         * available information from unavailable information.
         */
        availability,

        /**
         * Normalized metrics.
         *
         * Actual values will be populated after the real
         * source JSON mappings are confirmed.
         */
        metrics,

        /**
         * Application health and execution breakdown.
         *
         * Prefer the dedicated application health JSON.
         * Fall back to analytics application metrics when the
         * dedicated source is unavailable.
         */
        applicationHealth: {

            available:
                normalizedSources.applicationHealth.available ||
                normalizedSources.analytics.available,

            source:
                normalizedSources.applicationHealth.available
                    ? 'application-health.json'
                    : normalizedSources.analytics.available
                        ? 'analytics.json'
                        : null,

            applications:
                normalizedSources.applicationHealth.data
                    ?.applications ??
                normalizedSources.analytics.data
                    ?.applications ??
                null
        },

        /**
         * Existing quality intelligence results.
         *
         * These objects preserve the original scores,
         * availability, status and explanations.
         */
        qualityIntelligence: {

            testExecutionQuality:
                scores.testExecutionQuality ?? null,

            testStabilityIndex:
                scores.testStabilityIndex ?? null,

            moduleHealth:
                scores.moduleHealth ?? null,

            releaseQuality:
                scores.releaseQuality ?? null
        },

        /**
         * Existing risk indicators and module breakdown.
         *
         * Publish only fields required by the portal.
         */
        riskAnalysis: {

            summary:
                riskAnalysis.summary ?? null,

            modules:
                scores.moduleHealth?.modules ?? null,

            topRiskModules:
                riskAnalysis.topRiskModules ?? null,

            topRiskModule:
                riskAnalysis.topRiskModule ?? null,

            indicators:
                qualityScoring.risks ?? null
        },

        /**
         * Quality Gate evaluation is separate from the
         * Release Quality Score.
         */
        qualityGates:
            qualityScoring.qualityGate ?? null,

        /**
         * Score-based release assessment.
         */
        releaseReadiness: {

            available:
                scores.releaseQuality?.available === true,

            score:
                metrics.releaseQualityScore,

            status:
                scores.releaseQuality?.status ?? null,

            reason:
                scores.releaseQuality?.reason ?? null
        },

        /**
         * Policy-based release recommendation.
         */
        releaseRecommendations:
            qualityScoring.recommendation ?? null,

        /**
         * Governance assessment.
         *
         * Do not publish complete exception records, internal
         * evidence details, or notification payloads.
         */
        releaseGovernance:
            qualityScoring.releaseGovernance
                ? {
                    available:
                        qualityScoring.releaseGovernance.available === true,

                    status:
                        qualityScoring.releaseGovernance.status ?? null,

                    recommendation:
                        qualityScoring.releaseGovernance.recommendation ?? null,

                    qualityGate:
                        qualityScoring.releaseGovernance.qualityGate ?? null,

                    eligible:
                        qualityScoring.releaseGovernance.eligible ?? null,

                    blocked:
                        qualityScoring.releaseGovernance.blocked ?? null,

                    eligibility:
                        qualityScoring.releaseGovernance.eligibility ?? null,

                    exceptionAccepted:
                        qualityScoring.releaseGovernance.exceptionAccepted ?? null,

                    deploymentAuthorization: false,

                    automaticDeployment: false
                }
                : null,

        availability,

        metricAvailability,

        metrics,

        sourceMetadata,

        /**
         * Diagnostic information for missing or invalid
         * reporting source files.
         */
        sourceErrors
    };

    return dashboard;
}

// ============================================================
// 5. WRITE DASHBOARD JSON
// ============================================================

/**
 * Writes normalized dashboard data to a JSON file.
 *
 * Responsibilities:
 * - Validate the output path.
 * - Create the parent directory if it does not exist.
 * - Serialize the dashboard object.
 * - Write the JSON file.
 *
 * @param {string} outputPath - Destination JSON path.
 * @param {Object} dashboardData - Normalized dashboard data.
 *
 * @returns {string} Resolved output file path.
 */
function writeDashboardData(
    outputPath,
    dashboardData
) {

    // --------------------------------------------------------
    // 5.1 Validate the output path.
    // --------------------------------------------------------

    if (
        typeof outputPath !== 'string' ||
        outputPath.trim() === ''
    ) {
        throw new Error(
            'Dashboard output path is required.'
        );
    }

    // --------------------------------------------------------
    // 5.2 Validate the dashboard data.
    // --------------------------------------------------------

    if (
        !dashboardData ||
        typeof dashboardData !== 'object' ||
        Array.isArray(dashboardData)
    ) {
        throw new Error(
            'Valid dashboard data object is required.'
        );
    }

    // --------------------------------------------------------
    // 5.3 Resolve the output path.
    // --------------------------------------------------------

    const resolvedOutputPath = path.resolve(
        outputPath
    );

    // --------------------------------------------------------
    // 5.4 Create the output directory.
    // --------------------------------------------------------

    /**
     * recursive: true creates any missing parent directories.
     *
     * For example, if site/data does not exist, Node.js
     * creates both directories automatically.
     */
    fs.mkdirSync(
        path.dirname(resolvedOutputPath),
        {
            recursive: true
        }
    );

    // --------------------------------------------------------
    // 5.5 Serialize and write dashboard JSON.
    // --------------------------------------------------------

    fs.writeFileSync(
        resolvedOutputPath,
        JSON.stringify(dashboardData, null, 2),
        'utf8'
    );

    return resolvedOutputPath;
}


// ============================================================
// 6. GENERATE DASHBOARD DATA
// ============================================================

/**
 * Main dashboard generation function.
 *
 * Workflow:
 * 1. Read every configured reporting source.
 * 2. Build normalized dashboard data.
 * 3. Write site/data/dashboard.json.
 * 4. Print generation information.
 *
 * This function is the entry point used by GitHub Actions.
 *
 * @returns {Object} Generated dashboard data.
 */
function generateDashboardData() {

    // --------------------------------------------------------
    // 6.1 Read all configured reporting sources.
    // --------------------------------------------------------

    const sources = {};

    for (
        const [name, filePath]
        of Object.entries(SOURCES)
    ) {
        sources[name] = readJsonFile(filePath);
    }

    // --------------------------------------------------------
    // 6.2 Build execution metadata.
    // --------------------------------------------------------

    /**
     * Capture GitHub Actions execution information.
     *
     * During local execution, the event name defaults to local.
     */
    const execution = {
        eventName:
            process.env.GITHUB_EVENT_NAME || 'local',

        runId:
            process.env.GITHUB_RUN_ID || null,

        runNumber:
            process.env.GITHUB_RUN_NUMBER || null
    };

    // --------------------------------------------------------
    // 6.3 Build normalized dashboard data.
    // --------------------------------------------------------

    const dashboard = buildDashboardData(
        sources,
        execution
    );

    // --------------------------------------------------------
    // 6.4 Write dashboard JSON.
    // --------------------------------------------------------

    const outputPath = writeDashboardData(
        DASHBOARD_OUTPUT,
        dashboard
    );

    // --------------------------------------------------------
    // 6.5 Print generation summary.
    // --------------------------------------------------------

    console.log('Dashboard data generated.');

    console.log(
        'Output:',
        outputPath
    );

    console.log(
        'Availability:',
        dashboard.availability
    );

    // Print source errors only when there are errors.
    if (Object.keys(dashboard.sourceErrors).length > 0) {

        console.warn(
            'Reporting source issues:',
            dashboard.sourceErrors
        );
    }

    return dashboard;
}


// ============================================================
// 7. EXPORT REUSABLE FUNCTIONS
// ============================================================

/**
 * Export reusable functions for unit testing.
 *
 * Tests can now import:
 *
 * const {
 *     readJsonFile,
 *     buildDashboardData,
 *     writeDashboardData
 * } = require('./generate-dashboard-data');
 *
 * Importing this file will NOT automatically generate
 * dashboard.json.
 */
module.exports = {

    // Backward-compatible alias.
    readJson: readJsonFile,

    readJsonFile,

    validateSourceSchema,

    buildDashboardData,

    writeDashboardData,

    generateDashboardData
};


// ============================================================
// 8. EXECUTE ONLY WHEN RUN DIRECTLY
// ============================================================

/**
 * Run the generator only when this file is executed
 * directly through Node.js.
 *
 * Example:
 *
 * node .github/scripts/reporting/generate-dashboard-data.js
 *
 * When this file is imported by the unit test file,
 * the generation process will not execute automatically.
 */
if (require.main === module) {
    generateDashboardData();
}