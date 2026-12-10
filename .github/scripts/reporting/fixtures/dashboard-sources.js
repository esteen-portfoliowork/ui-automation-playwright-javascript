'use strict';

/**
 * Create an available reporting source.
 *
 * Each source uses the same structure returned
 * by the dashboard adapter's JSON reader.
 */
function available(data) {

    return {
        available: true,
        data,
        error: null
    };
}

/**
 * Create an unavailable reporting source.
 */
function unavailable(error = 'Source unavailable') {

    return {
        available: false,
        data: null,
        error
    };
}

/**
 * Create fresh reporting fixtures for each test.
 *
 * These fixtures follow the nested reporting structures
 * consumed by the dashboard adapter.
 *
 * Metric values are predefined because these tests
 * validate mapping, not quality scoring calculations.
 */
function createDashboardSources() {

    return {

        // ====================================================
        // ANALYTICS
        // ====================================================

        analytics: available({

            execution: {
                totalApplications: 1,
                totalModules: 1,
                totalTests: 100
            },

            applications: [
                {
                    application: 'SauceDemo',
                    total: 100,
                    passed: 90,
                    failed: 5,
                    flaky: 3,
                    skipped: 2,
                    passRate: 93,
                    qualityScore: 92
                }
            ],

            modules: [
                {
                    application: 'SauceDemo',
                    module: 'inventory',
                    total: 100,
                    passed: 90,
                    failed: 5,
                    flaky: 3,
                    skipped: 2
                }
            ],

            tags: []
        }),

        // ====================================================
        // APPLICATION HEALTH
        // ====================================================

        applicationHealth: available({

            schemaVersion: '1.0.0',

            generatedAt:
                '2026-12-10T03:00:00.000Z',

            applications: [
                {
                    application: 'SauceDemo',
                    total: 100,
                    passed: 90,
                    failed: 5,
                    flaky: 3,
                    skipped: 2,
                    passRate: 93,
                    qualityScore: 92,

                    highestRiskModule: 'inventory',

                    moduleRiskScore: 12,

                    moduleRiskLevel: '🟡 Moderate',

                    moduleHealthScore: 88,

                    moduleHealthStatus: '🔵 Good'
                }
            ]
        }),

        // ====================================================
        // QUALITY SCORING DASHBOARD
        // ====================================================

        qualityScoring: available({

            schemaVersion: '1.0.0',

            generatedAt:
                '2026-12-10T03:00:00.000Z',

            context: {

                eventName: 'schedule',

                validationType: 'Scheduled Validation',

                repository:
                    'qa-portfolio/ui-automation-playwright-javascript',

                runNumber: '25',

                browser: 'chromium',

                environment: 'qa',

                executedTag: '@all'
            },

            availability: {

                executionMetrics: true,

                testExecutionQualityScore: true,

                testStabilityIndex: true,

                moduleHealth: true,

                releaseQualityScore: true,

                qualityGate: true,

                releaseRecommendation: true,

                releaseGovernance: true
            },

            execution: {

                totalTests: 100,

                executedTests: 98,

                passedTests: 90,

                failedTests: 5,

                flakyTests: 3,

                skippedTests: 2,

                passRate: 93,

                failureRate: 5,

                flakyRate: 3,

                testExecutionQualityScore: 92
            },

            scores: {

                testExecutionQuality: {

                    available: true,

                    score: 92
                },

                testStabilityIndex: {

                    available: true,

                    score: 95,

                    status: 'STABLE',

                    reason: null,

                    runsAnalyzed: 5
                },

                moduleHealth: {

                    available: true,

                    lowestModuleHealthScore: 88,

                    status: '🔵 Good',

                    modulesAnalyzed: 1,

                    scoredModules: 1,

                    criticalModuleCount: 0,

                    modules: [
                        {
                            application: 'SauceDemo',

                            module: 'inventory',

                            executed: 98,

                            failed: 5,

                            flaky: 3,

                            riskScore: 12,

                            riskLevel: '🟡 Moderate',

                            healthScore: 88,

                            healthStatus: '🔵 Good'
                        }
                    ]
                },

                releaseQuality: {

                    available: true,

                    score: 92,

                    status: 'CONDITIONAL GO',

                    reason: 'Review required.'
                }
            },

            qualityGate: {

                configured: true,

                status: 'FAILED',

                results: []
            },

            recommendation: {

                available: true,

                status: 'NO-GO',

                explanation: 'Quality Gate failed.',

                reasons: [
                    'Quality Gate failed.'
                ],

                actions: [
                    'Investigate failed tests.'
                ]
            },

            releaseGovernance: {

                available: true,

                status: 'NO-GO',

                recommendation: 'NO-GO',

                qualityGate: 'FAILED',

                eligible: false,

                blocked: true,

                eligibility: 'Blocked',

                exceptionAccepted: false,

                deploymentAuthorization: false,

                automaticDeployment: false
            },

            risks: [
                {
                    severity: 'CRITICAL',

                    title: 'Failed Tests Detected',

                    detail: '5 failed tests require investigation.'
                }
            ]
        }),

        // ====================================================
        // RISK ANALYSIS
        // ====================================================

        riskAnalysis: available({

            summary: {
                totalModules: 1,
                criticalModules: 0
            },

            modules: [
                {
                    application: 'SauceDemo',
                    module: 'inventory',
                    riskScore: 12,
                    healthScore: 88
                }
            ],

            topRiskModule: {

                application: 'SauceDemo',

                module: 'inventory',

                riskScore: 12,

                healthScore: 88
            },

            topRiskModules: [],

            releaseReadiness: {

                available: true,

                qualityScore: 92,

                status: 'CONDITIONAL GO'
            }
        }),

        // ====================================================
        // NOTIFICATION DATA
        // ====================================================

        notificationData: available({

            generatedAt:
                '2026-12-10T03:00:00.000Z',

            context: {

                eventName: 'schedule',

                runId: '123456789',

                runNumber: '25',

                repository:
                    'qa-portfolio/ui-automation-playwright-javascript',

                browser: 'chromium',

                environment: 'qa',

                executionDuration: '120s',

                startDate:
                    '2026-12-10T02:58:00.000Z',

                endDate:
                    '2026-12-10T03:00:00.000Z'
            },

            metrics: {
                totalTests: 100
            }
        }),

        // ====================================================
        // RELEASE RECOMMENDATIONS
        // ====================================================

        releaseRecommendations: available({

            recommendation: 'NO-GO',

            reasons: [
                'Quality Gate failed.'
            ]
        }),

        // ====================================================
        // QUALITY GATES
        // ====================================================

        qualityGates: available({

            configured: true,

            status: 'FAILED',

            results: []
        }),

        // ====================================================
        // RELEASE READINESS
        // ====================================================

        releaseReadiness: available({

            available: true,

            qualityScore: 92,

            status: 'CONDITIONAL GO'
        }),

        // ====================================================
        // RELEASE GOVERNANCE
        // ====================================================

        releaseGovernance: available({

            status: 'NO-GO',

            eligible: false,

            blocked: true,

            deploymentAuthorization: false,

            automaticDeployment: false
        })
    };
}

module.exports = {
    available,
    unavailable,
    createDashboardSources
};