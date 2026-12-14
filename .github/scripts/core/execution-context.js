// Official Reporting Execution Context

// ---------- Execution Types ----------

const EXECUTION_TYPES = Object.freeze({
    PULL_REQUEST: 'PULL_REQUEST',
    PUSH: 'PUSH',
    MANUAL: 'MANUAL',
    SCHEDULED: 'SCHEDULED',
    RELEASE_TAG: 'RELEASE_TAG',
    UNKNOWN: 'UNKNOWN'
});

// ---------- Release Version Pattern ----------

const RELEASE_VERSION_PATTERN =
    /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

// ---------- Validate Release Version Tag ----------

function isValidReleaseTag(tag) {

    return (
        typeof tag === 'string' &&
        RELEASE_VERSION_PATTERN.test(tag)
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

// ---------- Evaluate Official Execution Eligibility ----------

function evaluateOfficialEligibility({
    executionType,
    eventName,
    ref,
    eventPayload = {},
    config = {}
} = {}) {

    const reject = reason => ({
        eligible: false,
        reason
    });

    if (config.enabled !== true) {

        return reject(
            'Official reporting is disabled.'
        );
    }

    const eligibleTypes =
        config.publication?.eligibleExecutionTypes;

    if (
        !Array.isArray(eligibleTypes) ||
        !eligibleTypes.includes(executionType)
    ) {

        return reject(
            `Execution type ${executionType} is not eligible for official reporting.`
        );
    }

    // ---------- Scheduled Execution ----------

    if (
        executionType === EXECUTION_TYPES.SCHEDULED
    ) {

        if (eventName !== 'schedule') {

            return reject(
                'Invalid scheduled execution event.'
            );
        }

        if (
            config.scheduledExecution?.enabled !== true
        ) {

            return reject(
                'Scheduled reporting execution is disabled.'
            );
        }

        return {
            eligible: true,
            reason:
                'Scheduled execution is eligible for official reporting.'
        };
    }

    // ---------- Release Tag Execution ----------

    if (
        executionType === EXECUTION_TYPES.RELEASE_TAG
    ) {

        if (eventName !== 'push') {

            return reject(
                'Invalid release tag execution event.'
            );
        }

        if (
            config.releaseTagExecution?.enabled !== true
        ) {

            return reject(
                'Release tag execution is disabled.'
            );
        }

        const releaseTag =
            resolveReleaseTag(ref);

        if (!isValidReleaseTag(releaseTag)) {

            return reject(
                'Invalid release version tag.'
            );
        }

        if (eventPayload.deleted === true) {

            return reject(
                'Deleted release tags are not eligible.'
            );
        }

        if (eventPayload.forced === true) {

            return reject(
                'Force-updated release tags are not eligible.'
            );
        }

        if (
            config.releaseTagExecution.requireNewTag === true &&
            eventPayload.created !== true
        ) {

            return reject(
                'Only newly created release tags are eligible.'
            );
        }

        return {
            eligible: true,
            reason:
                `Release tag ${releaseTag} is eligible for official reporting.`
        };
    }

    return reject(
        'Unsupported official reporting execution.'
    );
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

    const executionType =
        resolveExecutionType({
            eventName,
            ref
        });

    const releaseTag =
        resolveReleaseTag(ref);

    const eligibility =
        evaluateOfficialEligibility({
            executionType,
            eventName,
            ref,
            eventPayload,
            config
        });

    return {

        schemaVersion: '1.0.0',

        generatedAt,

        executionType,

        officialReportingEligible:
            eligibility.eligible,

        eligibilityReason:
            eligibility.reason,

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
            EXECUTION_TYPES.RELEASE_TAG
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