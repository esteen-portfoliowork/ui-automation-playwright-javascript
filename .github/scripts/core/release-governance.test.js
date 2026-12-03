const assert = require('assert');

const {
    evaluateReleaseGovernance
} = require('./release-governance');

let passed = 0;
let failed = 0;

function test(description, callback) {
    try {
        callback();
        console.log(`✅ ${description}`);
        passed++;
    } catch (error) {
        console.error(`❌ ${description}`);
        console.error(error.message);
        failed++;
    }
}

const config = {
    enabled: true,

    approvalPolicy: {
        GO: {
            requiredApprovals: [
                'RELEASE_MANAGER'
            ]
        },

        'CONDITIONAL GO': {
            requiredApprovals: [
                'QA_LEAD',
                'RELEASE_MANAGER',
                'RISK_OWNER'
            ],
            requiresDocumentedException: true
        }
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
    }
};

function createInput(recommendation = 'GO') {
    return {
        recommendation: {
            status: recommendation
        },

        qualityGate: {
            status: 'PASSED'
        },

        evidence: {
            'playwright-results': true,
            analytics: true,
            'risk-analysis': true,
            'release-readiness': true,
            'quality-gates': true,
            'release-recommendations': true
        }
    };
}

function createException() {
    return {
        id: 'EX-001',
        description: 'Known non-critical issue',
        justification: 'Documented business justification',
        riskOwner: 'Development Lead',
        mitigationPlan: 'Monitor and fix in next release',
        expirationDate: '2099-12-31'
    };
}

console.log('\n🏛️ Release Governance Tests\n');

// GO
test('GO release is eligible', () => {
    const result = evaluateReleaseGovernance(
        createInput('GO'),
        config
    );

    assert.strictEqual(result.status, 'GO');
    assert.strictEqual(result.eligible, true);
    assert.strictEqual(result.blocked, false);
});

test('GO requires Release Manager approval', () => {
    const result = evaluateReleaseGovernance(
        createInput('GO'),
        config
    );

    assert.deepStrictEqual(
        result.requiredApprovals,
        ['RELEASE_MANAGER']
    );
});

// CONDITIONAL GO
test('Conditional GO without exception requires review', () => {
    const result = evaluateReleaseGovernance(
        createInput('CONDITIONAL GO'),
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );

    assert.strictEqual(result.blocked, true);
});

test('Conditional GO with valid exception is eligible', () => {
    const input = createInput('CONDITIONAL GO');
    input.exception = createException();

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'CONDITIONAL GO'
    );

    assert.strictEqual(result.eligible, true);

    assert.deepStrictEqual(
        result.requiredApprovals,
        [
            'QA_LEAD',
            'RELEASE_MANAGER',
            'RISK_OWNER'
        ]
    );
});

test('Conditional GO requires all exception fields', () => {
    const input = createInput('CONDITIONAL GO');

    input.exception = {
        id: 'EX-001',
        description: 'Known issue'
    };

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );
});

test('Expired exception requires review', () => {
    const input = createInput('CONDITIONAL GO');

    input.exception = {
        ...createException(),
        expirationDate: '2000-01-01'
    };

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );
});

// NO-GO
test('NO-GO release is blocked', () => {
    const result = evaluateReleaseGovernance(
        createInput('NO-GO'),
        config
    );

    assert.strictEqual(result.status, 'NO-GO');
    assert.strictEqual(result.eligible, false);
    assert.strictEqual(result.blocked, true);
});

test('NO-GO cannot be overridden by an exception', () => {
    const input = createInput('NO-GO');
    input.exception = createException();

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(result.status, 'NO-GO');
    assert.strictEqual(result.blocked, true);
});

// REVIEW REQUIRED
test('REVIEW REQUIRED release is blocked', () => {
    const result = evaluateReleaseGovernance(
        createInput('REVIEW REQUIRED'),
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );

    assert.strictEqual(result.blocked, true);
});

// Quality Gates
test('Failed Quality Gates prevent release eligibility', () => {
    const input = createInput('GO');
    input.qualityGate.status = 'FAILED';

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );

    assert.strictEqual(result.blocked, true);
});

test('Unavailable Quality Gates prevent release eligibility', () => {
    const input = createInput('GO');
    input.qualityGate.status = 'UNAVAILABLE';

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );
});

// Evidence
test('Missing evidence prevents release eligibility', () => {
    const input = createInput('GO');

    input.evidence.analytics = false;

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );

    assert.ok(
        result.missingEvidence.includes('analytics')
    );
});

test('Missing recommendation prevents release eligibility', () => {
    const input = createInput();
    input.recommendation.status = undefined;

    const result = evaluateReleaseGovernance(
        input,
        config
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );
});

// Governance boundaries
test('Governance does not authorize automatic deployment', () => {
    const result = evaluateReleaseGovernance(
        createInput('GO'),
        config
    );

    assert.strictEqual(
        result.automaticDeployment,
        false
    );

    assert.strictEqual(
        result.deploymentAuthorization,
        false
    );
});

test('Disabled governance prevents release eligibility', () => {
    const result = evaluateReleaseGovernance(
        createInput('GO'),
        { enabled: false }
    );

    assert.strictEqual(
        result.status,
        'REVIEW REQUIRED'
    );

    assert.strictEqual(result.blocked, true);
});

console.log('\n--------------------------------');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log('--------------------------------');

if (failed > 0) {
    process.exitCode = 1;
} else {
    console.log('\n✅ All Release Governance tests passed.');
}