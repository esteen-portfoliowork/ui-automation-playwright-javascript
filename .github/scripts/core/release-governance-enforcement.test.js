const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    validateGovernanceReport,
    evaluateGovernanceEnforcement,
    readGovernanceReport
} = require('./release-governance-enforcement');

const NOW = '2026-12-07T00:00:00.000Z';

// const reportResult = readGovernanceReport(reportPath);

// if (!reportResult.valid) {
//     console.error(reportResult.error);
//     process.exitCode = 1;
//     return;
// }

// const result = evaluateGovernanceEnforcement(
//     reportResult.report,
//     config
// );

// if (!result.valid || result.blocked) {
//     console.error('Release governance enforcement failed.');
//     process.exitCode = 1;
//     return;
// }

const config = {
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
        GO: { requiredApprovals: ['RELEASE_MANAGER'] },
        'CONDITIONAL GO': {
            requiredApprovals: ['QA_LEAD', 'RELEASE_MANAGER', 'RISK_OWNER']
        },
        'NO-GO': { requiredApprovals: [] },
        'REVIEW REQUIRED': {
            requiredApprovals: ['QA_LEAD', 'RELEASE_MANAGER']
        }
    },
    exceptionPolicy: {
        requiredFields: [
            'id',
            'description',
            'justification',
            'riskOwner',
            'riskLevel',
            'mitigationPlan',
            'expirationDate'
        ]
    }
};

const evidence = {
    'playwright-results': true,
    analytics: true,
    'risk-analysis': true,
    'release-readiness': true,
    'quality-gates': true,
    'release-recommendations': true
};

const acceptedException = {
    id: 'EXC-2099-001',
    description: 'Accepted test instability.',
    justification: 'The risk is understood.',
    riskOwner: 'RISK_OWNER',
    riskLevel: 'LOW',
    mitigationPlan: 'Monitor and resolve.',
    expirationDate: '2099-12-31'
};

function createReport(status = 'GO', overrides = {}) {
    const conditional = status === 'CONDITIONAL GO';
    const blocked = ['NO-GO', 'REVIEW REQUIRED'].includes(status);
    // const requiredApprovals = config.approvalPolicy[status].requiredApprovals;
    const requiredApprovals =
        config.approvalPolicy[status]?.requiredApprovals || [];

    return {
        schemaVersion: '1.0.0',
        status,
        eligible: !blocked,
        conditionallyEligible: conditional,
        blocked,
        approvalRequired: [...requiredApprovals],
        requiredApprovals: [...requiredApprovals],
        reasons: ['Test reason.'],
        missingEvidence: [],
        exception: conditional ? acceptedException : null,
        qualityGateOverrideAllowed: false,
        deploymentAuthorization: false,
        automaticDeployment: false,
        generatedAt: NOW,
        recommendation: status,
        qualityGate: 'PASSED',
        releaseQualityScore: 95,
        totalModules: 4,
        governanceDecision: status,
        releaseEligibility: status === 'GO'
            ? 'Eligible'
            : conditional
                ? 'Pending Required Approvals'
                : 'Blocked',
        exceptionDetails: conditional ? acceptedException : null,
        exceptionAccepted: conditional,
        acceptedExceptionDetails: conditional ? acceptedException : null,
        evidence: { ...evidence },
        ...overrides
    };
}

test('valid GO report passes consistency validation', () => {
    const result = validateGovernanceReport(
        createReport('GO'),
        config,
        NOW
    );

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
});

test('valid CONDITIONAL GO with non-expired exception passes validation', () => {
    const result = validateGovernanceReport(
        createReport('CONDITIONAL GO'),
        config,
        NOW
    );

    assert.equal(result.valid, true);
});

test('CONDITIONAL GO without accepted exception is rejected', () => {
    const report = createReport('CONDITIONAL GO', {
        exceptionAccepted: false,
        acceptedExceptionDetails: null
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /accepted exception/i.test(error)));
});

test('CONDITIONAL GO with expired exception is rejected', () => {
    const report = createReport('CONDITIONAL GO', {
        acceptedExceptionDetails: {
            ...acceptedException,
            expirationDate: '2026-12-01'
        }
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /expired/i.test(error)));
});

test('failed Quality Gate cannot be bypassed by CONDITIONAL GO', () => {
    const report = createReport('CONDITIONAL GO', {
        qualityGate: 'FAILED'
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /PASSED Quality Gate/i.test(error)));
});

test('unavailable Quality Gate cannot be bypassed by GO', () => {
    const report = createReport('GO', {
        qualityGate: 'UNAVAILABLE'
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
});

test('missing evidence is rejected for GO', () => {
    const report = createReport('GO', {
        evidence: { ...evidence, analytics: false },
        missingEvidence: ['analytics']
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /missing required evidence/i.test(error)));
});

test('mismatched missing-evidence list is rejected', () => {
    const report = createReport('GO', {
        evidence: { ...evidence, analytics: false },
        missingEvidence: []
    });

    const result = validateGovernanceReport(report, config, NOW);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /Missing evidence list/i.test(error)));
});

test('contradictory eligible flag is rejected', () => {
    const result = validateGovernanceReport(
        createReport('CONDITIONAL GO', { eligible: false }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /Eligibility does not match/i.test(error)));
});

test('contradictory governance decision is rejected', () => {
    const result = validateGovernanceReport(
        createReport('GO', { governanceDecision: 'NO-GO' }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('required approval roles must match configured policy', () => {
    const result = validateGovernanceReport(
        createReport('CONDITIONAL GO', {
            requiredApprovals: ['RELEASE_MANAGER'],
            approvalRequired: ['RELEASE_MANAGER']
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => /approval roles/i.test(error)));
});

test('deployment authorization must remain false', () => {
    const result = validateGovernanceReport(
        createReport('GO', { deploymentAuthorization: true }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('NO-GO is structurally valid but remains blocked', () => {
    const report = createReport('NO-GO');
    const result = evaluateGovernanceEnforcement(report, config, NOW);

    assert.equal(result.valid, true);
    assert.equal(result.blocked, true);
});

test('REVIEW REQUIRED is structurally valid but remains blocked', () => {
    const report = createReport('REVIEW REQUIRED', {
        recommendation: 'GO',
        qualityGate: 'UNAVAILABLE'
    });

    const result = evaluateGovernanceEnforcement(report, config, NOW);

    assert.equal(result.valid, true);
    assert.equal(result.blocked, true);
});

test('missing report object is rejected', () => {
    const result = validateGovernanceReport(null, config, NOW);
    assert.equal(result.valid, false);
});

test('quality gate override must remain disabled', () => {
  const result = validateGovernanceReport(
    createReport('GO', {
      qualityGateOverrideAllowed: true
    }),
    config,
    NOW
  );

  assert.equal(result.valid, false);

  assert.ok(
    result.errors.some(error =>
      /quality gate override/i.test(error)
    )
  );
});

test('automatic deployment must remain disabled', () => {
  const result = validateGovernanceReport(
    createReport('GO', {
      automaticDeployment: true
    }),
    config,
    NOW
  );

  assert.equal(result.valid, false);
});

test('missing approvalRequired array is rejected', () => {
  const report = createReport('GO', {
    approvalRequired: null
  });

  const result = validateGovernanceReport(
    report,
    config,
    NOW
  );

  assert.equal(result.valid, false);
});

test('Null, array, and primitive governance reports are rejected safely', () => {
    const invalidReports = [
        null,
        [],
        'INVALID',
        123
    ];

    for (const report of invalidReports) {
        const result = validateGovernanceReport(
            report,
            config,
            NOW
        );

        assert.equal(result.valid, false);
        assert.ok(result.errors.length > 0);
    }
});


test('valid GO report passes governance enforcement', () => {
    const report = createReport('GO');

    const result = evaluateGovernanceEnforcement(
        report,
        config,
        NOW
    );

    assert.equal(result.valid, true);
    assert.equal(result.blocked, false);
    assert.equal(result.deploymentAuthorization, false);
    assert.equal(result.automaticDeployment, false);
});

test('valid CONDITIONAL GO passes enforcement but remains pending approvals', () => {
    const report = createReport('CONDITIONAL GO');

    const result = evaluateGovernanceEnforcement(
        report,
        config,
        NOW
    );

    assert.equal(result.valid, true);
    assert.equal(result.blocked, false);

    assert.deepEqual(
        report.requiredApprovals,
        ['QA_LEAD', 'RELEASE_MANAGER', 'RISK_OWNER']
    );

    assert.equal(result.deploymentAuthorization, false);
    assert.equal(result.automaticDeployment, false);
});

test('NO-GO report is blocked by governance enforcement', () => {
    const result = evaluateGovernanceEnforcement(
        createReport('NO-GO'),
        config,
        NOW
    );

    assert.equal(result.valid, true);
    assert.equal(result.blocked, true);
});

test('REVIEW REQUIRED report is blocked by governance enforcement', () => {
    const result = evaluateGovernanceEnforcement(
        createReport('REVIEW REQUIRED', {
            qualityGate: 'UNAVAILABLE'
        }),
        config,
        NOW
    );

    assert.equal(result.valid, true);
    assert.equal(result.blocked, true);
});

test('invalid governance status is rejected', () => {
    const result = validateGovernanceReport(
        createReport('INVALID'),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('GO with failed Quality Gate is rejected', () => {
    const result = validateGovernanceReport(
        createReport('GO', {
            qualityGate: 'FAILED'
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('CONDITIONAL GO with missing required evidence is rejected', () => {
    const result = validateGovernanceReport(
        createReport('CONDITIONAL GO', {
            evidence: {
                ...evidence,
                analytics: false
            },
            missingEvidence: ['analytics']
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('inconsistent eligibility and blocked flags are rejected', () => {
    const result = validateGovernanceReport(
        createReport('GO', {
            eligible: true,
            blocked: true
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('deployment authorization true is rejected', () => {
    const result = validateGovernanceReport(
        createReport('GO', {
            deploymentAuthorization: true
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('automatic deployment true is rejected', () => {
    const result = validateGovernanceReport(
        createReport('GO', {
            automaticDeployment: true
        }),
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('invalid governance report array is rejected', () => {
    const result = validateGovernanceReport(
        [],
        config,
        NOW
    );

    assert.equal(result.valid, false);
});

test('invalid governance report primitive is rejected', () => {
    const result = validateGovernanceReport(
        'INVALID',
        config,
        NOW
    );

    assert.equal(result.valid, false);
});


test('missing governance JSON is rejected', () => {
    const tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'governance-test-')
    );

    try {
        const reportPath = path.join(
            tempDir,
            'release-governance.json'
        );

        const result = readGovernanceReport(reportPath);

        assert.equal(result.valid, false);
        assert.equal(result.report, null);
        assert.match(result.error, /missing/i);
    } finally {
        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });
    }
});

test('invalid governance JSON is rejected', () => {
    const tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'governance-test-')
    );

    try {
        const reportPath = path.join(
            tempDir,
            'release-governance.json'
        );

        fs.writeFileSync(
            reportPath,
            '{ invalid json',
            'utf8'
        );

        const result = readGovernanceReport(reportPath);

        assert.equal(result.valid, false);
        assert.equal(result.report, null);
        assert.match(result.error, /invalid JSON/i);
    } finally {
        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });
    }
});

test('valid governance JSON is loaded successfully', () => {
    const tempDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'governance-test-')
    );

    try {
        const reportPath = path.join(
            tempDir,
            'release-governance.json'
        );

        const report = createReport('GO');

        fs.writeFileSync(
            reportPath,
            JSON.stringify(report),
            'utf8'
        );

        const result = readGovernanceReport(reportPath);

        assert.equal(result.valid, true);
        assert.deepEqual(result.report, report);
        assert.equal(result.error, null);
    } finally {
        fs.rmSync(tempDir, {
            recursive: true,
            force: true
        });
    }
});

