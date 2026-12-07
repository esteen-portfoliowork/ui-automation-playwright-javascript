const test = require('node:test');
const assert = require('node:assert/strict');

const {
    evaluateReleaseGovernance
} = require('./release-governance');

const NOW = '2026-12-04T00:00:00.000Z';

const config = {
    enabled: true,

    policy: {
        allowQualityGateOverride: false
    },

    evidencePolicy: {
        required: [
            'playwright-results',
            'analytics',
            'risk-analysis',
            'release-readiness',
            'quality-gates',
            'release-recommendations'
        ]
    },

    approvalPolicy: {
        GO: {
            requiredApprovals: ['RELEASE_MANAGER']
        },

        'CONDITIONAL GO': {
            requiredApprovals: [
                'QA_LEAD',
                'RELEASE_MANAGER',
                'RISK_OWNER'
            ]
        },

        'NO-GO': {
            requiredApprovals: []
        },

        'REVIEW REQUIRED': {
            requiredApprovals: [
                'QA_LEAD',
                'RELEASE_MANAGER'
            ]
        }
    }
};

const completeEvidence = {
    'playwright-results': true,
    analytics: true,
    'risk-analysis': true,
    'release-readiness': true,
    'quality-gates': true,
    'release-recommendations': true
};

const validException = {
    id: 'EXC-2026-001',
    description: 'Known non-critical test instability.',
    justification: 'The risk is understood and accepted for review.',
    riskOwner: 'QA_LEAD',
    riskLevel: 'LOW',
    mitigationPlan: 'Monitor the issue and resolve it before expiry.',
    expirationDate: '2026-12-31'
};

function createInput(overrides = {}) {
    return {
        now: NOW,

        recommendation: {
            status: 'GO'
        },

        qualityGate: {
            status: 'PASSED'
        },

        evidence: {
            ...completeEvidence
        },

        ...overrides
    };
}

test('GO when recommendation, Quality Gate, and evidence are valid', () => {
    const result = evaluateReleaseGovernance(
        createInput(),
        config
    );

    assert.equal(result.status, 'GO');
    assert.equal(result.eligible, true);
    assert.equal(result.blocked, false);
    assert.deepEqual(
        result.requiredApprovals,
        ['RELEASE_MANAGER']
    );
    assert.equal(result.deploymentAuthorization, false);
    assert.equal(result.automaticDeployment, false);
});

test('CONDITIONAL GO requires a valid documented exception', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            exception: validException
        }),
        config
    );

    assert.equal(result.status, 'CONDITIONAL GO');
    assert.equal(result.eligible, true);
    assert.equal(result.conditionallyEligible, true);
    assert.equal(result.blocked, false);
    assert.deepEqual(
        result.requiredApprovals,
        ['QA_LEAD', 'RELEASE_MANAGER', 'RISK_OWNER']
    );
    assert.equal(result.deploymentAuthorization, false);
});

test('CONDITIONAL GO without exception becomes REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            }
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.blocked, true);
});

test('CONDITIONAL GO with incomplete exception becomes REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            exception: {
                ...validException,
                mitigationPlan: ''
            }
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.ok(
        result.reasons.some(reason =>
            reason.includes('mitigationPlan')
        )
    );
});

test('CONDITIONAL GO with expired exception becomes REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            exception: {
                ...validException,
                expirationDate: '2026-12-01'
            }
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.ok(
        result.reasons.some(reason =>
            reason.includes('expired')
        )
    );
});

test('Failed Quality Gate cannot be overridden by an exception', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            qualityGate: {
                status: 'FAILED'
            },
            exception: validException
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.blocked, true);
    assert.equal(result.qualityGateOverrideAllowed, false);
});

test('Unavailable Quality Gate results in REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            qualityGate: {
                status: 'UNAVAILABLE'
            }
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.blocked, true);
});

test('Missing required evidence results in REVIEW REQUIRED', () => {
    const evidence = {
        ...completeEvidence,
        analytics: false
    };

    const result = evaluateReleaseGovernance(
        createInput({ evidence }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.deepEqual(
        result.missingEvidence,
        ['analytics']
    );
});

test('NO-GO cannot be overridden by a valid exception', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'NO-GO'
            },
            exception: validException
        }),
        config
    );

    assert.equal(result.status, 'NO-GO');
    assert.equal(result.eligible, false);
    assert.equal(result.blocked, true);
    assert.equal(result.deploymentAuthorization, false);
});

test('Invalid recommendation results in REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'UNKNOWN'
            }
        }),
        config
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.blocked, true);
});

test('Disabled governance results in REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput(),
        {
            ...config,
            enabled: false
        }
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.blocked, true);
});

test('Quality Gate override remains prohibited by the evaluator', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            qualityGate: {
                status: 'FAILED'
            },
            exception: validException
        }),
        {
            ...config,
            policy: {
                allowQualityGateOverride: true
            }
        }
    );

    assert.equal(result.status, 'REVIEW REQUIRED');
    assert.equal(result.qualityGateOverrideAllowed, false);
    assert.equal(result.deploymentAuthorization, false);
});


test('CONDITIONAL GO with an impossible calendar date becomes REVIEW REQUIRED', () => {
    const result = evaluateReleaseGovernance(
        createInput({
            recommendation: {
                status: 'CONDITIONAL GO'
            },
            exception: {
                ...validException,
                expirationDate: '2026-02-30'
            }
        }),
        config
    );

    // Invalid exception must prevent conditional approval.
    assert.equal(result.status, 'REVIEW REQUIRED');

    // The evaluator must not accept the invalid exception.
    assert.equal(result.exception, null);

    // Release must remain ineligible.
    assert.equal(result.eligible, false);
    assert.equal(result.conditionallyEligible, false);
    assert.equal(result.blocked, true);

    // Confirm that the actual validation reason is returned.
    assert.ok(
        result.reasons.some(reason =>
            reason.includes('expiration date is invalid')
        )
    );

    // Deployment must never be authorized.
    assert.equal(result.deploymentAuthorization, false);
    assert.equal(result.automaticDeployment, false);
});