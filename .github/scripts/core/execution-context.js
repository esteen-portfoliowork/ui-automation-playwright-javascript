// Official Reporting Execution Context

// ---------- Imports ----------

const {

    EXECUTION_TYPES,

    RELEASE_VERSION_PATTERN,

    isValidReleaseTag,

    resolveReleaseTag,

    evaluatePublicationEligibility

} = require('./reporting-publication-policy');

// ---------- Resolve Execution Type ----------

function resolveExecutionType({
    eventName,
    ref
} = {}) {

    switch (eventName) {

        case 'schedule':

            return EXECUTION_TYPES.SCHEDULED;

        case 'pull_request':

            return EXECUTION_TYPES.PULL_REQUEST;

        case 'workflow_dispatch':

            return EXECUTION_TYPES.MANUAL;

        case 'push': {

            const releaseTag =
                resolveReleaseTag(ref);

            if (releaseTag !== null) {

                return isValidReleaseTag(releaseTag)
                    ? EXECUTION_TYPES.RELEASE_TAG
                    : EXECUTION_TYPES.UNKNOWN;
            }

            if (
                typeof ref === 'string' &&
                ref.startsWith('refs/heads/')
            ) {

                return EXECUTION_TYPES.PUSH;
            }

            return EXECUTION_TYPES.UNKNOWN;
        }

        default:

            return EXECUTION_TYPES.UNKNOWN;
    }
}

// ---------- Backward-Compatible Eligibility Function ----------

// Retains the Ticket 01 function interface.
//
// All eligibility rules are now delegated
// to the centralized publication policy.

function evaluateOfficialEligibility({
    executionType,
    eventName,
    ref,
    releaseTag,
    eventPayload = {},
    config = {}
} = {}) {

    const decision =
        evaluatePublicationEligibility({

            executionContext: {
                executionType,
                eventName,
                ref,
                releaseTag,
                eventPayload
            },

            config
        });

    return {
        eligible:
            decision.officialReportingEligible,

        reason:
            decision.reason
    };
}

// ---------- Create Execution Context ----------

function createExecutionContext({
    eventName,
    ref,
    sha,
    repository,
    runId,
    runNumber,
    runAttempt,
    workflow,
    eventPayload = {},
    config = {},
    generatedAt = new Date().toISOString()
} = {}) {

    // ---------- Execution Classification ----------

    const executionType =
        resolveExecutionType({
            eventName,
            ref
        });

    const releaseTag =
        resolveReleaseTag(ref);

    // ---------- Publication Policy ----------

    const publicationPolicy =
        evaluatePublicationEligibility({

            executionContext: {

                executionType,

                eventName,

                ref,

                releaseTag,

                eventPayload
            },

            config
        });

    // ---------- Execution Metadata ----------

    return {

        schemaVersion: '1.1.0',

        generatedAt,

        executionType,

        // Backward-compatible Ticket 01 fields.

        officialReportingEligible:
            publicationPolicy
                .officialReportingEligible,

        eligibilityReason:
            publicationPolicy.reason,

        // Ticket 02 publication fields.

        publicationEligible:
            publicationPolicy
                .publicationEligible,

        historicalRetentionEligible:
            publicationPolicy
                .historicalRetentionEligible,

        publicationPolicy,

        eventName:
            eventName || null,

        repository:
            repository || null,

        workflow:
            workflow || null,

        runId:
            runId ? String(runId) : null,

        runNumber:
            runNumber ? String(runNumber) : null,

        runAttempt:
            runAttempt ? String(runAttempt) : null,

        ref:
            ref || null,

        commitSha:
            sha || null,

        releaseTag,

        releaseVersion:
            isValidReleaseTag(releaseTag)
                ? releaseTag.slice(1)
                : null,

        scheduled:
            executionType ===
            EXECUTION_TYPES.SCHEDULED,

        release:
            executionType ===
            EXECUTION_TYPES.RELEASE_TAG,

        // Minimal event evidence for audit purposes.

        eventEvidence: {

            created:
                eventPayload?.created ?? null,

            deleted:
                eventPayload?.deleted ?? null,

            forced:
                eventPayload?.forced ?? null
        }
    };
}

// ---------- Exports ----------

module.exports = {
    EXECUTION_TYPES,
    RELEASE_VERSION_PATTERN,
    isValidReleaseTag,
    resolveReleaseTag,
    resolveExecutionType,
    evaluateOfficialEligibility,
    createExecutionContext
};