function evaluateQualityGateEnforcement({
    config,
    gates
}) {
    if (!config || typeof config !== 'object') {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason: 'Quality Gate configuration is unavailable.'
        };
    }

    // Explicitly disabled evaluation means enforcement is skipped.
    if (
        config.enabled !== true ||
        config.enforcement?.enabled === false
    ) {
        return {
            enforced: false,
            status: 'SKIPPED',
            exitCode: 0,
            reason: 'Quality Gate enforcement is disabled.'
        };
    }

    // Fail closed if evaluation output is missing or invalid.
    if (
        !gates ||
        gates.configured !== true ||
        !Array.isArray(gates.results) ||
        !['PASSED', 'FAILED'].includes(gates.status)
    ) {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason:
                'Quality Gate evaluation is missing or invalid.'
        };
    }

    const validStatuses = [
        'PASSED',
        'FAILED',
        'UNAVAILABLE',
        'SKIPPED'
    ];

    const invalidResults = gates.results.filter(
        result => !validStatuses.includes(result.status)
    );

    if (invalidResults.length > 0) {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason:
                'Quality Gate contains invalid criterion statuses.'
        };
    }

    const failedResults = gates.results.filter(
        result => result.status === 'FAILED'
    );

    const unavailableResults = gates.results.filter(
        result => result.status === 'UNAVAILABLE'
    );

    // ---------- Failed Criteria ----------

    if (failedResults.length > 0) {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason:
                `${failedResults.length} Quality Gate criterion(s) failed. ` +
                `${unavailableResults.length} criterion(s) unavailable.`
        };
    }

    // ---------- Unavailable Criteria ----------

    if (
        config.policy?.failOnUnavailable !== false &&
        unavailableResults.length > 0
    ) {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason:
                `${unavailableResults.length} required Quality Gate ` +
                'criterion(s) could not be evaluated.'
        };
    }

    // ---------- Overall Evaluation Consistency ----------

    if (gates.status === 'FAILED') {
        return {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason:
                'Quality Gate evaluation reports failure without ' +
                'a matching enforcement reason.'
        };
    }

    return {
        enforced: true,
        status: 'PASSED',
        exitCode: 0,
        reason: 'All enforced Quality Gates passed.'
    };
}

module.exports = {
    evaluateQualityGateEnforcement
};