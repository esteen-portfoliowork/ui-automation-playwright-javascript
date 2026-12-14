// Centralized Reporting Publication Eligibility Policy

// ---------- Policy Version ----------

const POLICY_VERSION = '1.0.0';

// ---------- Execution Types ----------

const EXECUTION_TYPES = Object.freeze({
    PULL_REQUEST: 'PULL_REQUEST',
    PUSH: 'PUSH',
    MANUAL: 'MANUAL',
    SCHEDULED: 'SCHEDULED',
    RELEASE_TAG: 'RELEASE_TAG',
    UNKNOWN: 'UNKNOWN'
});

// ---------- Publication Status ----------

const PUBLICATION_STATUS = Object.freeze({
    ELIGIBLE: 'ELIGIBLE',
    INELIGIBLE: 'INELIGIBLE'
});

// ---------- Supported Official Execution Types ----------

const OFFICIAL_EXECUTION_TYPES = Object.freeze([
    EXECUTION_TYPES.SCHEDULED,
    EXECUTION_TYPES.RELEASE_TAG
]);

// ---------- Policy Reason Codes ----------

const REASON_CODES = Object.freeze({

    SCHEDULED_EXECUTION_ALLOWED:
        'SCHEDULED_EXECUTION_ALLOWED',

    RELEASE_TAG_EXECUTION_ALLOWED:
        'RELEASE_TAG_EXECUTION_ALLOWED',

    OFFICIAL_REPORTING_DISABLED:
        'OFFICIAL_REPORTING_DISABLED',

    INVALID_POLICY_CONFIGURATION:
        'INVALID_POLICY_CONFIGURATION',

    INVALID_EXECUTION_CONTEXT:
        'INVALID_EXECUTION_CONTEXT',

    UNKNOWN_EXECUTION_TYPE:
        'UNKNOWN_EXECUTION_TYPE',

    EXECUTION_TYPE_NOT_ALLOWED:
        'EXECUTION_TYPE_NOT_ALLOWED',

    SCHEDULED_EXECUTION_DISABLED:
        'SCHEDULED_EXECUTION_DISABLED',

    RELEASE_TAG_EXECUTION_DISABLED:
        'RELEASE_TAG_EXECUTION_DISABLED',

    INVALID_EXECUTION_EVENT:
        'INVALID_EXECUTION_EVENT',

    INVALID_RELEASE_TAG:
        'INVALID_RELEASE_TAG',

    RELEASE_TAG_DELETED:
        'RELEASE_TAG_DELETED',

    RELEASE_TAG_FORCE_UPDATED:
        'RELEASE_TAG_FORCE_UPDATED',

    RELEASE_TAG_NOT_NEW:
        'RELEASE_TAG_NOT_NEW'
});

// ---------- Release Version Pattern ----------

// Accept stable release versions only:
// vMAJOR.MINOR.PATCH

const RELEASE_VERSION_PATTERN =
    /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

// ---------- Object Validation ----------

function isObject(value) {

    return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
    );
}

// ---------- Validate Release Version ----------

function isValidReleaseTag(tag) {

    return (
        typeof tag === 'string' &&
        RELEASE_VERSION_PATTERN.test(tag) &&
        !/[\r\n]/.test(tag)
    );
}

// ---------- Resolve Release Tag ----------

function resolveReleaseTag(ref) {

    if (
        typeof ref !== 'string' ||
        !ref.startsWith('refs/tags/')
    ) {
        return null;
    }

    return ref.slice('refs/tags/'.length);
}

// ---------- Normalize Execution Type ----------

function normalizeExecutionType(executionType) {

    if (
        Object.values(EXECUTION_TYPES)
            .includes(executionType)
    ) {
        return executionType;
    }

    return EXECUTION_TYPES.UNKNOWN;
}

// ---------- Validate Policy Configuration ----------

function validatePublicationPolicyConfig(config) {

    if (!isObject(config)) {

        return {
            valid: false,
            reason:
                'Publication policy configuration must be an object.'
        };
    }

    if (
        typeof config.enabled !== 'boolean'
    ) {

        return {
            valid: false,
            reason:
                'Official reporting enabled setting must be boolean.'
        };
    }

    const eligibleTypes =
        config.publication?.eligibleExecutionTypes;

    if (
        !Array.isArray(eligibleTypes)
    ) {

        return {
            valid: false,
            reason:
                'Eligible execution types must be an array.'
        };
    }

    if (
        eligibleTypes.some(
            type =>
                !OFFICIAL_EXECUTION_TYPES
                    .includes(type)
        )
    ) {

        return {
            valid: false,
            reason:
                'Publication policy contains unsupported execution types.'
        };
    }

    if (
        new Set(eligibleTypes).size !==
        eligibleTypes.length
    ) {

        return {
            valid: false,
            reason:
                'Publication policy contains duplicate execution types.'
        };
    }

    if (
        typeof config.scheduledExecution?.enabled !==
            'boolean' ||

        typeof config.releaseTagExecution?.enabled !==
            'boolean'
    ) {

        return {
            valid: false,
            reason:
                'Execution availability settings must be boolean.'
        };
    }

    if (
        config.releaseTagExecution.stableVersionsOnly !== true ||
        config.releaseTagExecution.requireNewTag !== true
    ) {

        return {
            valid: false,
            reason:
                'Official release publication requires stable, newly created version tags.'
        };
    }

    return {
        valid: true,
        reason:
            'Publication policy configuration is valid.'
    };
}

// ---------- Create Publication Decision ----------

function createPublicationDecision({
    executionType,
    eligible,
    reasonCode,
    reason
}) {

    const allowed = eligible === true;

    return {

        policyVersion: POLICY_VERSION,

        status: allowed
            ? PUBLICATION_STATUS.ELIGIBLE
            : PUBLICATION_STATUS.INELIGIBLE,

        executionType:
            normalizeExecutionType(executionType),

        officialReportingEligible:
            allowed,

        publicationEligible:
            allowed,

        historicalRetentionEligible:
            allowed,

        reasonCode,

        reason
    };
}

// ---------- Evaluate Publication Eligibility ----------

function evaluatePublicationEligibility({
    executionContext,
    config
} = {}) {

    const executionType =
        normalizeExecutionType(
            executionContext?.executionType
        );

    const reject = (reasonCode, reason) =>
        createPublicationDecision({
            executionType,
            eligible: false,
            reasonCode,
            reason
        });

    const allow = (reasonCode, reason) =>
        createPublicationDecision({
            executionType,
            eligible: true,
            reasonCode,
            reason
        });

    // ---------- Validate Execution Context ----------

    if (!isObject(executionContext)) {

        return reject(

            REASON_CODES.INVALID_EXECUTION_CONTEXT,

            'Execution context is missing or invalid.'
        );
    }

    // ---------- Validate Policy Configuration ----------

    const configValidation =
        validatePublicationPolicyConfig(config);

    if (!configValidation.valid) {

        return reject(

            REASON_CODES.INVALID_POLICY_CONFIGURATION,

            configValidation.reason
        );
    }

    // ---------- Global Availability ----------

    if (config.enabled !== true) {

        return reject(

            REASON_CODES.OFFICIAL_REPORTING_DISABLED,

            'Official reporting is disabled.'
        );
    }

    // ---------- Unknown Execution Type ----------

    if (
        executionType === EXECUTION_TYPES.UNKNOWN
    ) {

        return reject(

            REASON_CODES.UNKNOWN_EXECUTION_TYPE,

            'Unknown execution types are not eligible for official reporting.'
        );
    }

    // ---------- Fixed Publication Restrictions ----------

    if (
        !OFFICIAL_EXECUTION_TYPES.includes(
            executionType
        )
    ) {

        return reject(

            REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED,

            `Execution type ${executionType} is not eligible for official reporting.`
        );
    }

    // ---------- Configured Publication Restrictions ----------

    if (
        !config.publication
            .eligibleExecutionTypes
            .includes(executionType)
    ) {

        return reject(

            REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED,

            `Execution type ${executionType} is not eligible for official reporting.`
        );
    }

    // ---------- Scheduled Execution ----------

    if (
        executionType === EXECUTION_TYPES.SCHEDULED
    ) {

        if (
            executionContext.eventName !== 'schedule' ||

            typeof executionContext.ref !== 'string' ||

            !executionContext.ref.startsWith('refs/heads/')
        ) {

            return reject(

                REASON_CODES.INVALID_EXECUTION_EVENT,

                'Invalid scheduled execution event.'
            );
        }

        if (
            config.scheduledExecution.enabled !== true
        ) {

            return reject(

                REASON_CODES.SCHEDULED_EXECUTION_DISABLED,

                'Scheduled reporting execution is disabled.'
            );
        }

        return allow(

            REASON_CODES.SCHEDULED_EXECUTION_ALLOWED,

            'Scheduled execution is eligible for official reporting.'
        );
    }

    // ---------- Release Tag Execution ----------

    if (
        executionType === EXECUTION_TYPES.RELEASE_TAG
    ) {

        if (
            executionContext.eventName !== 'push'
        ) {

            return reject(

                REASON_CODES.INVALID_EXECUTION_EVENT,

                'Invalid release tag execution event.'
            );
        }

        if (
            config.releaseTagExecution.enabled !== true
        ) {

            return reject(

                REASON_CODES.RELEASE_TAG_EXECUTION_DISABLED,

                'Release tag execution is disabled.'
            );
        }

        const releaseTag = resolveReleaseTag(
            executionContext.ref
        );

        if (!isValidReleaseTag(releaseTag)) {

            return reject(

                REASON_CODES.INVALID_RELEASE_TAG,

                'Invalid release version tag.'
            );
        }

        // Reject conflicting release metadata.

        if (
            executionContext.releaseTag != null &&
            executionContext.releaseTag !== releaseTag
        ) {

            return reject(

                REASON_CODES.INVALID_RELEASE_TAG,

                'Release tag does not match the execution Git reference.'
            );
        }

        const eventPayload =
            executionContext.eventPayload;

        if (!isObject(eventPayload)) {

            return reject(

                REASON_CODES.INVALID_EXECUTION_CONTEXT,

                'Release tag event payload is missing or invalid.'
            );
        }

        if (eventPayload.deleted === true) {

            return reject(

                REASON_CODES.RELEASE_TAG_DELETED,

                'Deleted release tags are not eligible.'
            );
        }

        if (eventPayload.forced === true) {

            return reject(

                REASON_CODES.RELEASE_TAG_FORCE_UPDATED,

                'Force-updated release tags are not eligible.'
            );
        }

        if (
            eventPayload.created !== true ||
            eventPayload.deleted !== false ||
            eventPayload.forced !== false
        ) {

            return reject(

                REASON_CODES.RELEASE_TAG_NOT_NEW,

                'Only newly created release tags are eligible.'
            );
        }

        return allow(

            REASON_CODES.RELEASE_TAG_EXECUTION_ALLOWED,

            `Release tag ${releaseTag} is eligible for official reporting.`
        );
    }

    // ---------- Fail Closed ----------

    return reject(

        REASON_CODES.UNKNOWN_EXECUTION_TYPE,

        'Unsupported official reporting execution.'
    );
}

// ---------- Exports ----------

module.exports = {
    POLICY_VERSION,
    EXECUTION_TYPES,
    PUBLICATION_STATUS,
    OFFICIAL_EXECUTION_TYPES,
    REASON_CODES,
    RELEASE_VERSION_PATTERN,
    isValidReleaseTag,
    resolveReleaseTag,
    normalizeExecutionType,
    validatePublicationPolicyConfig,
    createPublicationDecision,
    evaluatePublicationEligibility
};