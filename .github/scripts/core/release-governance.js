const VALID_DECISIONS = [
    'GO',
    'CONDITIONAL GO',
    'NO-GO',
    'REVIEW REQUIRED'
];

const REQUIRED_APPROVALS = Object.freeze({
    'GO': ['RELEASE_MANAGER'],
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
});

const DEFAULT_REQUIRED_EVIDENCE = [
    'playwright-results',
    'analytics',
    'risk-analysis',
    'release-readiness',
    'quality-gates',
    'release-recommendations'
];

function getRequiredApprovals(status, config) {
    const configured =
        config?.approvalPolicy?.[status]?.requiredApprovals;

    if (Array.isArray(configured)) {
        return configured;
    }

    return REQUIRED_APPROVALS[status] || [];
}

function validateException(exception, config = {}, now = new Date().toISOString()) {
    const exceptionPolicy = config.exceptionPolicy || {};

    const requiredFields =
        Array.isArray(exceptionPolicy.requiredFields)
            ? exceptionPolicy.requiredFields
            : [
                'id',
                'description',
                'justification',
                'riskOwner',
                'riskLevel',
                'mitigationPlan',
                'expirationDate'
            ];

    if (
        !exception ||
        typeof exception !== 'object' ||
        Array.isArray(exception)
    ) {
        return {
            valid: false,
            reason: 'A documented release exception is required.'
        };
    }

    for (const field of requiredFields) {
        const value = exception[field];

        if (
            typeof value !== 'string' ||
            value.trim().length === 0
        ) {
            return {
                valid: false,
                reason: `Release exception field "${field}" is missing or invalid.`
            };
        }
    }

    // Validate the date format.
    if (
        typeof exception.expirationDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(
            exception.expirationDate
        )
    ) {
        return {
            valid: false,
            reason: 'Exception expiration date must use YYYY-MM-DD.'
        };
    }

    // Validate that the date is a real calendar date.
    const [year, month, day] =
        exception.expirationDate.split('-').map(Number);

    const calendarDate = new Date(
        Date.UTC(year, month - 1, day)
    );

    const validCalendarDate =
        calendarDate.getUTCFullYear() === year &&
        calendarDate.getUTCMonth() === month - 1 &&
        calendarDate.getUTCDate() === day;

    if (!validCalendarDate) {
        return {
            valid: false,
            reason: 'Exception expiration date is invalid.'
        };
    }

    const expiration = new Date(
        `${exception.expirationDate}T23:59:59.999Z`
    );

    const currentTime = new Date(now);

    if (
        !Number.isFinite(currentTime.getTime()) ||
        !Number.isFinite(expiration.getTime()) ||
        expiration < currentTime
    ) {
        return {
            valid: false,
            reason: 'The release exception is expired or has an invalid expiration date.'
        };
    }

    return {
        valid: true,
        reason: null
    };
}

function evaluateReleaseGovernance(input, config = {}) {
    const now = input?.now || new Date().toISOString();

    const recommendation =
        input?.recommendation?.status;

    const qualityGate =
        input?.qualityGate?.status;

    const evidence = input?.evidence || {};
    const exception = input?.exception || null;

    const reasons = [];

    const requiredEvidence =
        config?.evidencePolicy?.required ||
        DEFAULT_REQUIRED_EVIDENCE;

    const missingEvidence = requiredEvidence.filter(
        item => evidence[item] !== true
    );

    const enabled = config.enabled !== false;

    if (!enabled) {
        return createResult({
            status: 'REVIEW REQUIRED',
            reasons: ['Release governance is disabled.'],
            missingEvidence,
            config,
            exception: null,
            generatedAt: now
        });
    }

    if (!VALID_DECISIONS.includes(recommendation)) {
        reasons.push(
            'Release recommendation is missing or invalid.'
        );
    }

    // A Quality Gate must pass for a release to be
    // considered GO or CONDITIONAL GO.
    // Exceptions must never bypass this requirement.
    if (qualityGate !== 'PASSED') {
        reasons.push(
            qualityGate === 'FAILED'
                ? 'Quality Gates have failed. A release exception cannot override this result.'
                : 'Quality Gate results are unavailable or incomplete.'
        );
    }

    if (missingEvidence.length > 0) {
        reasons.push(
            'Required release evidence is incomplete.'
        );
    }

    // NO-GO is an unconditional block in the normal
    // release process. An exception cannot convert it.
    if (recommendation === 'NO-GO') {
        return createResult({
            status: 'NO-GO',
            reasons: [
                ...reasons,
                'Release is blocked by NO-GO policy.'
            ],
            missingEvidence,
            config,
            exception: null,
            generatedAt: now
        });
    }

    // Missing or invalid inputs fail closed.
    if (
        !VALID_DECISIONS.includes(recommendation) ||
        qualityGate !== 'PASSED' ||
        missingEvidence.length > 0
    ) {
        return createResult({
            status: 'REVIEW REQUIRED',
            reasons: [
                ...reasons,
                'Release requires further review.'
            ],
            missingEvidence,
            config,
            exception: null,
            generatedAt: now
        });
    }

    let status = recommendation;
    let acceptedException = null;

    if (status === 'CONDITIONAL GO') {
        const validation = validateException(
            exception,
            config,
            now
        );

        if (!validation.valid) {
            return createResult({
                status: 'REVIEW REQUIRED',
                reasons: [
                    validation.reason,
                    'Conditional release approval cannot proceed without a valid exception.'
                ],
                missingEvidence,
                config,
                exception: null,
                generatedAt: now
            });
        }

        acceptedException = exception;
        reasons.push(
            'A valid documented release exception is available.'
        );
        reasons.push(
            'Required conditional release approvals must still be obtained.'
        );
    } else {
        reasons.push(
            'Release meets the standard governance requirements.'
        );
    }

    return createResult({
        status,
        reasons,
        missingEvidence,
        config,
        exception: acceptedException,
        generatedAt: now
    });
}

function createResult({
    status,
    reasons,
    missingEvidence,
    config,
    exception,
    generatedAt
}) {
    const blocked = [
        'NO-GO',
        'REVIEW REQUIRED'
    ].includes(status);

    const conditionallyEligible =
        status === 'CONDITIONAL GO';

    return {
        status,

        // Policy eligibility does not mean that approval
        // has been granted or deployment is authorized.
        eligible: !blocked,

        conditionallyEligible,

        blocked,

        approvalRequired:
            getRequiredApprovals(status, config),

        requiredApprovals:
            getRequiredApprovals(status, config),

        reasons,

        missingEvidence,

        exception,

        qualityGateOverrideAllowed: false,

        deploymentAuthorization: false,

        automaticDeployment: false,

        generatedAt
    };
}

module.exports = {
    evaluateReleaseGovernance,
    validateException,
    getRequiredApprovals,
    VALID_DECISIONS,
    REQUIRED_APPROVALS,
    DEFAULT_REQUIRED_EVIDENCE
};