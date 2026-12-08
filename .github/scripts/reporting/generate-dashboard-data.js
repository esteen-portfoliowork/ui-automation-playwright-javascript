const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../..');

const DASHBOARD_OUTPUT = path.join(
    ROOT,
    'site/data/dashboard.json'
);

// Configure these paths using the actual locations
// identified in Step 1.
const SOURCES = {
    analytics: process.env.ANALYTICS_JSON,
    applicationHealth: process.env.APPLICATION_HEALTH_JSON,
    qualityScoring: process.env.QUALITY_SCORING_JSON,
    riskAnalysis: process.env.RISK_ANALYSIS_JSON,
    notificationData: process.env.NOTIFICATION_DATA_JSON,
    releaseRecommendations: process.env.RELEASE_RECOMMENDATIONS_JSON,
    qualityGates: process.env.QUALITY_GATES_JSON,
    releaseReadiness: process.env.RELEASE_READINESS_JSON,
    releaseGovernance: process.env.RELEASE_GOVERNANCE_JSON
};

function readJson(filePath) {
    if (!filePath) {
        return {
            available: false,
            data: null,
            error: 'Source path is not configured.'
        };
    }

    const resolvedPath = path.resolve(ROOT, filePath);

    if (!fs.existsSync(resolvedPath)) {
        return {
            available: false,
            data: null,
            error: 'Source file does not exist.'
        };
    }

    try {
        const content = fs.readFileSync(resolvedPath, 'utf8');
        const data = JSON.parse(content);

        return {
            available: true,
            data,
            error: null
        };
    } catch (error) {
        return {
            available: false,
            data: null,
            error: `Invalid JSON: ${error.message}`
        };
    }
}

function generateDashboardData() {
    const sources = {};

    for (const [name, filePath] of Object.entries(SOURCES)) {
        sources[name] = readJson(filePath);
    }

    const availability = {
        analytics: sources.analytics.available,
        applicationHealth: sources.applicationHealth.available,
        qualityScoring: sources.qualityScoring.available,
        riskAnalysis: sources.riskAnalysis.available,
        releaseRecommendations:
            sources.releaseRecommendations.available,
        qualityGates: sources.qualityGates.available,
        releaseReadiness: sources.releaseReadiness.available,
        releaseGovernance: sources.releaseGovernance.available
    };

    const dashboard = {
        generatedAt: new Date().toISOString(),

        execution: {
            eventName: process.env.GITHUB_EVENT_NAME || 'local',
            runId: process.env.GITHUB_RUN_ID || null,
            runNumber: process.env.GITHUB_RUN_NUMBER || null
        },

        availability: {
            dashboard: Object.values(availability).some(Boolean),
            ...availability
        },

        // These mappings must be completed after inspecting
        // the actual source JSON schemas in Step 2.
        metrics: {
            total: null,
            passed: null,
            failed: null,
            flaky: null,
            skipped: null,
            passRate: null,
            qualityScore: null,
            executionDuration: null,
            testStabilityIndex: null,
            moduleHealthScore: null,
            moduleRiskScore: null,
            releaseQualityScore: null
        },

        applicationHealth: sources.applicationHealth.data,
        riskAnalysis: sources.riskAnalysis.data,
        releaseRecommendations:
            sources.releaseRecommendations.data,
        qualityGates: sources.qualityGates.data,
        releaseReadiness: sources.releaseReadiness.data,
        releaseGovernance: sources.releaseGovernance.data,

        sourceErrors: Object.fromEntries(
            Object.entries(sources)
                .filter(([, result]) => !result.available)
                .map(([name, result]) => [name, result.error])
        )
    };

    fs.mkdirSync(path.dirname(DASHBOARD_OUTPUT), {
        recursive: true
    });

    fs.writeFileSync(
        DASHBOARD_OUTPUT,
        JSON.stringify(dashboard, null, 2)
    );

    console.log('Dashboard data generated.');
    console.log('Output:', DASHBOARD_OUTPUT);
    console.log('Availability:', availability);
}

generateDashboardData();