const test = require('node:test');
const assert = require('node:assert/strict');

const {
    buildDashboard,
    renderMarkdown
} = require('./generate-quality-scoring-dashboard');

function createRiskAnalysis() {
    return {
        releaseReadiness: {
            available: true,
            qualityScore: 85,
            metrics: {
                totalTests: 100,
                executedTests: 95,
                passedTests: 90,
                failedTests: 3,
                flakyTests: 2,
                skippedTests: 5,
                passRate: 94.74,
                failureRate: 3.16,
                flakyRate: 2.11,
                testExecutionQualityScore: 90
            }
        },

        testStabilityIndex: {
            available: true,
            score: 90,
            status: 'STABLE',
            runsAnalyzed: 10
        },

        modules: []
    };
}

function createGovernance(overrides = {}) {
    return {
        status: 'GO',
        eligible: true,
        blocked: false,
        recommendation: 'GO',
        qualityGate: 'PASSED',
        releaseEligibility: 'Eligible',
        requiredApprovals: ['RELEASE_MANAGER'],
        missingEvidence: [],
        reasons: [
            'Release meets the standard governance requirements.'
        ],
        exceptionAccepted: false,
        exceptionDetails: null,
        deploymentAuthorization: false,
        automaticDeployment: false,
        ...overrides
    };
}

test('Dashboard includes available GO governance data', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis(),
        releaseGovernance: createGovernance()
    });

    assert.equal(
        dashboard.releaseGovernance.available,
        true
    );

    assert.equal(
        dashboard.releaseGovernance.status,
        'GO'
    );

    assert.equal(
        dashboard.releaseGovernance.eligible,
        true
    );

    assert.equal(
        dashboard.releaseGovernance.eligibility,
        'Eligible'
    );

    assert.deepEqual(
        dashboard.releaseGovernance.requiredApprovals,
        ['RELEASE_MANAGER']
    );
});

test('CONDITIONAL GO displays pending approvals', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis(),

        releaseGovernance: createGovernance({
            status: 'CONDITIONAL GO',
            eligible: true,
            blocked: false,
            recommendation: 'CONDITIONAL GO',
            releaseEligibility: 'Pending Required Approvals',
            requiredApprovals: [
                'QA_LEAD',
                'RELEASE_MANAGER',
                'RISK_OWNER'
            ],
            exceptionAccepted: true,
            exceptionDetails: {
                id: 'EXC-2026-001'
            }
        })
    });

    assert.equal(
        dashboard.releaseGovernance.status,
        'CONDITIONAL GO'
    );

    assert.equal(
        dashboard.releaseGovernance.eligibility,
        'Pending Required Approvals'
    );

    assert.equal(
        dashboard.releaseGovernance.exceptionAccepted,
        true
    );

    assert.equal(
        dashboard.releaseGovernance.deploymentAuthorization,
        false
    );
});

test('NO-GO displays blocked release eligibility', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis(),

        releaseGovernance: createGovernance({
            status: 'NO-GO',
            eligible: false,
            blocked: true,
            releaseEligibility: 'Blocked',
            requiredApprovals: []
        })
    });

    assert.equal(
        dashboard.releaseGovernance.status,
        'NO-GO'
    );

    assert.equal(
        dashboard.releaseGovernance.eligibility,
        'Blocked'
    );

    assert.equal(
        dashboard.releaseGovernance.eligible,
        false
    );
});

test('Missing governance report is marked unavailable', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis()
    });

    assert.equal(
        dashboard.releaseGovernance.available,
        false
    );

    assert.equal(
        dashboard.releaseGovernance.status,
        'UNAVAILABLE'
    );

    assert.equal(
        dashboard.availability.releaseGovernance,
        false
    );
});

test('Dashboard Markdown includes governance information', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis(),

        releaseGovernance: createGovernance({
            status: 'CONDITIONAL GO',
            eligible: true,
            blocked: false,
            recommendation: 'CONDITIONAL GO',
            requiredApprovals: [
                'QA_LEAD',
                'RELEASE_MANAGER',
                'RISK_OWNER'
            ],
            missingEvidence: ['risk-analysis'],
            reasons: [
                'A documented release exception is available.'
            ],
            exceptionAccepted: true
        })
    });

    const markdown = renderMarkdown(dashboard);

    assert.match(
        markdown,
        /## 🏛️ Release Governance/
    );

    assert.match(
        markdown,
        /CONDITIONAL GO/
    );

    assert.match(
        markdown,
        /Pending Required Approvals/
    );

    assert.match(
        markdown,
        /QA_LEAD/
    );

    assert.match(
        markdown,
        /risk-analysis/
    );

    assert.match(
        markdown,
        /Deployment Authorization/
    );

    assert.match(
        markdown,
        /Automatic Deployment/
    );
});

test('Dashboard never authorizes deployment', () => {
    const dashboard = buildDashboard({
        riskAnalysis: createRiskAnalysis(),

        releaseGovernance: createGovernance({
            deploymentAuthorization: true,
            automaticDeployment: true
        })
    });

    assert.equal(
        dashboard.releaseGovernance.deploymentAuthorization,
        false
    );

    assert.equal(
        dashboard.releaseGovernance.automaticDeployment,
        false
    );
});