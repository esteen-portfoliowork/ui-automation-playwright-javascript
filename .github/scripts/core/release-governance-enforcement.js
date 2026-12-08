const fs = require('node:fs');

const {
    validateException,
    getRequiredApprovals,
    VALID_DECISIONS,
    DEFAULT_REQUIRED_EVIDENCE
} = require('./release-governance');

function sameStringArray(actual, expected) {
    return Array.isArray(actual) &&
        actual.length === expected.length &&
        actual.every((value, index) => value === expected[index]);
}

function readGovernanceReport(filePath) {
    if (!fs.existsSync(filePath)) {
        return {
            valid: false,
            report: null,
            error: 'Governance report is missing.'
        };
    }

    try {
        const report = JSON.parse(
            fs.readFileSync(filePath, 'utf8')
        );

        return {
            valid: true,
            report,
            error: null
        };
    } catch (error) {
        return {
            valid: false,
            report: null,
            error: `Governance report contains invalid JSON: ${error.message}`
        };
    }
}

// Validates report fields and consistency
function validateGovernanceReport(
    report,
    config = {},
    now = new Date().toISOString()
) {
    const errors = [];

    if (
        !report ||
        typeof report !== 'object' ||
        Array.isArray(report)
    ) {
        return {
            valid: false,
            errors: ['Governance report must be a JSON object.']
        };
    }

    if (!VALID_DECISIONS.includes(report.status)) {
        errors.push('Governance decision is missing or invalid.');
        return { valid: false, errors };
    }

    const expectedEligible = [
        'GO',
        'CONDITIONAL GO'
    ].includes(report.status);

    const expectedBlocked = [
        'NO-GO',
        'REVIEW REQUIRED'
    ].includes(report.status);

    if (report.eligible !== expectedEligible) {
        errors.push('Eligibility does not match the governance decision.');
    }

    if (report.blocked !== expectedBlocked) {
        errors.push('Blocked state does not match the governance decision.');
    }

    if (report.conditionallyEligible !== (report.status === 'CONDITIONAL GO')) {
        errors.push('Conditional eligibility does not match the governance decision.');
    }

    if (report.governanceDecision !== report.status) {
        errors.push('Governance decision summary does not match report status.');
    }

    const expectedReleaseEligibility =
        report.status === 'GO'
            ? 'Eligible'
            : report.status === 'CONDITIONAL GO'
                ? 'Pending Required Approvals'
                : 'Blocked';

    if (report.releaseEligibility !== expectedReleaseEligibility) {
        errors.push('Release eligibility summary does not match the governance decision.');
    }

    if (report.qualityGateOverrideAllowed !== false) {
        errors.push('Quality Gate override must remain disabled.');
    }

    if (report.deploymentAuthorization !== false) {
        errors.push('Deployment authorization must remain false.');
    }

    if (report.automaticDeployment !== false) {
        errors.push('Automatic deployment must remain false.');
    }

    if (!Array.isArray(report.reasons)) {
        errors.push('Governance reasons must be an array.');
    }

    if (
        !Array.isArray(report.requiredApprovals) ||
        !Array.isArray(report.approvalRequired)
    ) {
        errors.push('Required approval roles must be arrays.');
    } else {
        const expectedApprovals = getRequiredApprovals(
            report.status,
            config
        );

        if (!sameStringArray(report.requiredApprovals, expectedApprovals)) {
            errors.push('Required approval roles do not match the configured policy.');
        }

        if (!sameStringArray(report.approvalRequired, expectedApprovals)) {
            errors.push('Approval-required roles do not match the configured policy.');
        }
    }

    const requiredEvidence =
        Array.isArray(config?.evidencePolicy?.required)
            ? config.evidencePolicy.required
            : DEFAULT_REQUIRED_EVIDENCE;

    if (
        !report.evidence ||
        typeof report.evidence !== 'object' ||
        Array.isArray(report.evidence)
    ) {
        errors.push('Release evidence must be an object.');
    } else {
        for (const evidenceName of requiredEvidence) {
            if (typeof report.evidence[evidenceName] !== 'boolean') {
                errors.push(`Required evidence "${evidenceName}" is missing or invalid.`);
            }
        }

        const expectedMissingEvidence = requiredEvidence.filter(
            evidenceName => report.evidence[evidenceName] !== true
        );

        if (!sameStringArray(report.missingEvidence, expectedMissingEvidence)) {
            errors.push('Missing evidence list does not match the evidence status.');
        }
    }

    if (!Array.isArray(report.missingEvidence)) {
        errors.push('Missing evidence must be an array.');
    }

    const recommendation = report.recommendation;
    const validRecommendation = VALID_DECISIONS.includes(recommendation);

    if (!validRecommendation) {
        errors.push('Release recommendation is missing or invalid.');
    }

    if (
        ['GO', 'CONDITIONAL GO', 'NO-GO'].includes(report.status) &&
        recommendation !== report.status
    ) {
        errors.push('Release recommendation conflicts with the governance decision.');
    }

    if (typeof report.qualityGate !== 'string' || !report.qualityGate.trim()) {
        errors.push('Quality Gate status is missing or invalid.');
    }

    if (
        ['GO', 'CONDITIONAL GO'].includes(report.status) &&
        report.qualityGate !== 'PASSED'
    ) {
        errors.push('GO and CONDITIONAL GO require a PASSED Quality Gate.');
    }

    if (
        ['GO', 'CONDITIONAL GO'].includes(report.status) &&
        Array.isArray(report.missingEvidence) &&
        report.missingEvidence.length > 0
    ) {
        errors.push('GO and CONDITIONAL GO cannot have missing required evidence.');
    }

    if (typeof report.exceptionAccepted !== 'boolean') {
        errors.push('Exception acceptance state must be a boolean.');
    }

    if (report.status === 'CONDITIONAL GO') {
        if (report.exceptionAccepted !== true) {
            errors.push('CONDITIONAL GO requires an accepted exception.');
        }

        if (
            !report.acceptedExceptionDetails ||
            typeof report.acceptedExceptionDetails !== 'object' ||
            Array.isArray(report.acceptedExceptionDetails)
        ) {
            errors.push('CONDITIONAL GO requires accepted exception details.');
        } else {
            const validation = validateException(
                report.acceptedExceptionDetails,
                config,
                now
            );

            if (!validation.valid) {
                errors.push(`Accepted exception is invalid: ${validation.reason}`);
            }
        }

        if (
            Array.isArray(report.requiredApprovals) &&
            report.requiredApprovals.length === 0
        ) {
            errors.push('CONDITIONAL GO must define required approval roles.');
        }
    } else {
        if (report.exceptionAccepted !== false) {
            errors.push('Only CONDITIONAL GO may mark an exception as accepted.');
        }

        if (report.acceptedExceptionDetails !== null) {
            errors.push('Accepted exception details must be null unless the decision is CONDITIONAL GO.');
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

// // Determines whether the decision blocks normal release progression
// function evaluateGovernanceEnforcement(report, config = {}, now) {
//     const validation = validateGovernanceReport(
//         report,
//         config,
//         now || new Date().toISOString()
//     );

//     if (!validation.valid) {
//         return {
//             valid: false,
//             blocked: true,
//             errors: validation.errors
//         };
//     }

//     const blocked = [
//         'NO-GO',
//         'REVIEW REQUIRED'
//     ].includes(report.status);

//     return {
//         valid: true,
//         blocked,
//         errors: []
//     };
// }


// Determines whether the decision blocks normal release progression
function evaluateGovernanceEnforcement(report, config = {}, now) {
    const validation = validateGovernanceReport(
        report,
        config,
        now || new Date().toISOString()
    );

    if (!validation.valid) {
        return {
            valid: false,
            blocked: true,
            deploymentAuthorization: false,
            automaticDeployment: false,
            errors: validation.errors
        };
    }

    const blocked = [
        'NO-GO',
        'REVIEW REQUIRED'
    ].includes(report.status);

    return {
        valid: true,
        blocked,
        deploymentAuthorization: false,
        automaticDeployment: false,
        errors: []
    };
}

module.exports = {
    readGovernanceReport,
    validateGovernanceReport,
    evaluateGovernanceEnforcement
};