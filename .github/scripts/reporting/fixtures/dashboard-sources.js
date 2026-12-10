/**
 * Production-shaped reporting fixtures.
 *
 * These fixtures reflect the nested structures produced
 * by the existing reporting generators.
 */

function available(data) {

    return {
        available: true,
        data,
        error: null
    };
}

function createDashboardSources() {

    return {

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
                    passed: 95,
                    failed: 5,
                    flaky: 0,
                    skipped: 0,
                    passRate: 95,
                    qualityScore: 95
                }
            ],

            modules: [],
            tags: []
        }),

        qualityScoring: available({

            schemaVersion: '1.0.0',

            generatedAt:
                '2026-12-10T03:00:00.000Z',

            context: {
                eventName: 'push',
                repository: 'qa-portfolio',
                runNumber: '10',
                browser: 'chromium',
                environment: 'qa',
                executedTag: '@smoke'
            },

            availability: {
                executionMetrics: true
            },

            execution: {
                totalTests: 100,
                executedTests: 100,
                passedTests: 95,
                failedTests: 5,
                flakyTests: 0,
                skippedTests: 0,
                passRate: 95,
                failureRate: 5,
                flakyRate: 0
            },

            scores: {

                testExecutionQuality: {
                    available: true,
                    score: 95
                },

                testStabilityIndex: {
                    available: false,
                    score: null,
                    reason: 'Insufficient historical data.'
                },

                moduleHealth: {
                    available: true,
                    lowestModuleHealthScore: 85,
                    modules: []
                },

                releaseQuality: {
                    available: true,
                    score: 90,
                    status: 'CONDITIONAL GO'
                }
            },

            qualityGate: {
                configured: true,
                status: 'PASSED',
                results: []
            },

            recommendation: {
                available: true,
                status: 'REVIEW REQUIRED'
            },

            releaseGovernance: {
                available: true,
                status: 'REVIEW REQUIRED',
                eligible: false,
                blocked: true,
                deploymentAuthorization: false,
                automaticDeployment: false
            },

            risks: []
        }),

        riskAnalysis: available({

            summary: {},

            modules: [],

            releaseReadiness: {
                available: true,
                qualityScore: 90
            },

            topRiskModule: {
                application: 'SauceDemo',
                module: 'inventory',
                riskScore: 15
            }
        }),

        notificationData: available({

            context: {
                eventName: 'push',
                runId: '123456',
                runNumber: '10',
                executionDuration: '25s',
                startDate: '2026-12-10T02:59:35.000Z',
                endDate: '2026-12-10T03:00:00.000Z'
            },

            metrics: {}
        })
    };
}

module.exports = {
    available,
    createDashboardSources
};