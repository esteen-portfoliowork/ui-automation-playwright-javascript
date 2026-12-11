function createDashboardData() {

    const modules = [
        {
            application: 'SauceDemo',
            module: 'Authentication',
            healthScore: 96,
            healthStatus: 'Healthy',
            riskScore: 4,
            riskLevel: 'Low',
            failed: 0,
            flaky: 0
        },
        {
            application: 'SauceDemo',
            module: 'Inventory',
            healthScore: 84,
            healthStatus: 'Good',
            riskScore: 16,
            riskLevel: 'Moderate',
            failed: 5,
            flaky: 0
        },
        {
            application: 'Orange HRM',
            module: 'Employee Management',
            healthScore: 68,
            healthStatus: 'Needs Attention',
            riskScore: 32,
            riskLevel: 'High',
            failed: 5,
            flaky: 0
        }
    ];

    const metrics = {
        total: 100,
        executed: 98,
        passed: 88,
        failed: 10,
        flaky: 0,
        skipped: 2,
        passRate: 88,
        failureRate: 10,
        flakyRate: 0,
        qualityScore: 88,
        testStabilityIndex: null,
        moduleHealthScore: 68,
        moduleRiskScore: 32,
        releaseQualityScore: 82,
        executionDuration: '120s',
        latestExecutionTimestamp:
            '2026-12-10T03:00:00.000Z'
    };

    return {

        schemaVersion: '1.0.0',

        generatedAt:
            '2026-12-10T03:01:00.000Z',

        execution: {
            eventName: 'push',
            runId: '123456789',
            runNumber: '25',
            repository: 'qa-portfolio/playwright',
            browser: 'chromium',
            environment: 'qa',
            executedTag: '@all',
            completedAt:
                '2026-12-10T03:00:00.000Z'
        },

        availability: {
            analytics: true,
            applicationHealth: true,
            qualityScoring: true,
            riskAnalysis: true,
            notificationData: true,
            qualityGates: true,
            releaseReadiness: true,
            releaseRecommendations: true,
            releaseGovernance: true
        },

        metrics,

        metricAvailability:
            Object.fromEntries(
                Object.entries(metrics).map(
                    ([key, value]) => [
                        key,
                        value !== null
                    ]
                )
            ),

        applicationHealth: {
            available: true,

            applications: [
                {
                    application: 'SauceDemo',
                    total: 60,
                    passRate: 90,
                    moduleHealthScore: 84,
                    moduleHealthStatus: 'Good',
                    highestRiskModule: 'Inventory'
                },
                {
                    application: 'Orange HRM',
                    total: 40,
                    passRate: 85,
                    moduleHealthScore: 68,
                    moduleHealthStatus: 'Needs Attention',
                    highestRiskModule: 'Employee Management'
                }
            ]
        },

        qualityIntelligence: {

            testExecutionQuality: {
                available: true,
                score: 88
            },

            testStabilityIndex: {
                available: false,
                score: null,
                reason: 'Insufficient historical data.'
            },

            moduleHealth: {
                available: true,
                lowestModuleHealthScore: 68,
                modules
            },

            releaseQuality: {
                available: true,
                score: 82,
                status: 'CONDITIONAL GO'
            }
        },

        riskAnalysis: {
            modules,
            topRiskModules: [
                modules[2],
                modules[1]
            ]
        },

        qualityGates: {
            configured: true,
            status: 'FAILED',
            results: [
                {
                    name: 'Minimum Pass Rate',
                    status: 'FAILED',
                    actual: 88,
                    expected: 90,
                    reason: 'Pass rate is below the threshold.'
                }
            ]
        },

        releaseReadiness: {
            available: true,
            score: 82,
            status: 'CONDITIONAL GO',
            reason: 'Quality review required.'
        },

        releaseRecommendations: {
            available: true,
            status: 'NO-GO',
            explanation: 'Quality Gate failed.',
            reasons: [
                'Minimum pass rate was not achieved.'
            ],
            actions: [
                'Investigate failed tests.'
            ]
        },

        releaseGovernance: {
            available: true,
            status: 'NO-GO',
            eligible: false,
            blocked: true,
            eligibility: 'Blocked',
            exceptionAccepted: false,
            deploymentAuthorization: false,
            automaticDeployment: false
        }
    };
}

module.exports = {
    createDashboardData
};