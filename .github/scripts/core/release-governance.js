const VALID_DECISIONS = [
    'GO',
    'CONDITIONAL GO',
    'NO-GO',
    'REVIEW REQUIRED'
];

const REQUIRED_APPROVALS = {
    'GO': [
        'RELEASE_MANAGER'
    ],
    'CONDITIONAL GO': [
        'QA_LEAD',
        'RELEASE_MANAGER',
        'RISK_OWNER'
    ],
    'NO-GO': [],
    'REVIEW REQUIRED': [
        'QA_LEAD',
        'RELEASE_MANAGER'
    ]
};

function evaluateReleaseGovernance(input, config = {}) {

    const recommendation =
        input?.recommendation?.status;

    const qualityGate =
        input?.qualityGate?.status;

    const evidence =
        input?.evidence || {};

    const exception =
        input?.exception || null;

    const reasons = [];
    const missingEvidence = [];
    const requiredApprovals = [];

    const defaultEvidence = [
        'playwright-results',
        'analytics',
        'risk-analysis',
        'release-readiness',
        'quality-gates',
        'release-recommendations'
    ];

    const requiredEvidence =
        config.evidencePolicy?.required ||
        defaultEvidence;

    const approvalPolicy =
        config.approvalPolicy || {};

    const enabled =
        config.enabled !== false;

    if (!enabled) {
        return {
            status: 'REVIEW REQUIRED',
            eligible: false,
            blocked: true,
            requiredApprovals: [],
            reasons: [
                'Release governance is disabled.'
            ],
            missingEvidence: [],
            exception: null,
            automaticDeployment: false
        };
    }

    // Validate recommendation.
    if (!VALID_DECISIONS.includes(recommendation)) {
        reasons.push(
            'Release recommendation is missing or invalid.'
        );
    }

    // Validate required Quality Gate result.
    if (qualityGate !== 'PASSED') {
        reasons.push(
            qualityGate === 'FAILED'
                ? 'Quality Gates have failed.'
                : 'Quality Gate results are unavailable or incomplete.'
        );
    }

    // Validate required evidence.
    for (const item of requiredEvidence) {
        if (evidence[item] !== true) {
            missingEvidence.push(item);
        }
    }

    if (missingEvidence.length > 0) {
        reasons.push(
            'Required release evidence is incomplete.'
        );
    }

    // Determine the decision.
    let status = recommendation;

    if (
        !VALID_DECISIONS.includes(recommendation) ||
        qualityGate !== 'PASSED' ||
        missingEvidence.length > 0
    ) {
        status = 'REVIEW REQUIRED';
    }

    // NO-GO is always blocked.
    if (recommendation === 'NO-GO') {
        status = 'NO-GO';
    }

    // Apply approval requirements.
    const approvalConfig =
        approvalPolicy[status] || {};

    const approvals =
        approvalConfig.requiredApprovals ||
        REQUIRED_APPROVALS[status] ||
        [];

    requiredApprovals.push(...approvals);

    // Validate conditional release exception.
    if (status === 'CONDITIONAL GO') {

        const exceptionPolicy =
            config.exceptionPolicy || {};

        const requiredFields = [
            'id',
            'description',
            'justification',
            'riskOwner',
            'mitigationPlan',
            'expirationDate'
        ];

        const invalidException =
            !exception ||
            requiredFields.some(field => {
                const value = exception[field];

                return typeof value !== 'string' ||
                    value.trim().length === 0;
            });

        if (
            invalidException &&
            approvalConfig.requiresDocumentedException !== false
        ) {
            status = 'REVIEW REQUIRED';

            reasons.push(
                'A complete documented exception is required.'
            );
        }

        if (
            exception &&
            exception.expirationDate
        ) {
            const expiration = new Date(
                `${exception.expirationDate}T23:59:59Z`
            );

            if (
                !Number.isFinite(expiration.getTime()) ||
                expiration < new Date()
            ) {
                status = 'REVIEW REQUIRED';

                reasons.push(
                    'The exception expiration date is invalid or expired.'
                );
            }
        }
    }

    // Recalculate approvals if status changed.
    const finalApprovalConfig =
        approvalPolicy[status] || {};

    const finalApprovals =
        finalApprovalConfig.requiredApprovals ||
        REQUIRED_APPROVALS[status] ||
        [];

    const blocked = [
        'NO-GO',
        'REVIEW REQUIRED'
    ].includes(status);

    if (blocked) {
        reasons.push(
            status === 'NO-GO'
                ? 'Release is blocked by NO-GO policy.'
                : 'Release requires further review.'
        );
    }

    if (status === 'GO' && reasons.length === 0) {
        reasons.push(
            'Release meets the standard governance requirements.'
        );
    }

    if (status === 'CONDITIONAL GO' && reasons.length === 0) {
        reasons.push(
            'Release is conditionally eligible after required approvals.'
        );
    }

    return {
        status,
        eligible: !blocked,
        blocked,
        requiredApprovals: finalApprovals,
        reasons,
        missingEvidence,
        exception: status === 'CONDITIONAL GO'
            ? exception
            : null,
        automaticDeployment: false,
        deploymentAuthorization: false,
        generatedAt: new Date().toISOString()
    };
}

module.exports = {
    evaluateReleaseGovernance,
    VALID_DECISIONS,
    REQUIRED_APPROVALS
};