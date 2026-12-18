// Branch validation only. Never changes the release Quality Gate or governance decision.
const { isDeepStrictEqual } = require('node:util');
const { calculateTestStabilityIndex } = require('./quality-scoring');
const {
    resolveStabilityHistoryFromRecords
} = require('./stability-history');
const {

    extractHistoricalSuiteRecords

} = require('./historical-data');
const { validateStore, validateLegacyHistory } = require('./persistent-history');
const { evaluateGovernanceEnforcement } = require('./release-governance-enforcement');

const REQUIRED_IDS = [
    'minimumTestCount', 'minimumPassRate', 'maximumFailureRate',
    'maximumFlakyRate', 'minimumTestStabilityIndex', 'minimumModuleHealthScore',
    'minimumReleaseQualityScore', 'criticalModuleRestriction', 'requiredReportingData'
];

function isBootstrapBranch(env, config) {
    return config?.policy?.allowHistoryBootstrapForBranchValidation === true &&
        env.GITHUB_ACTIONS === 'true' &&
        env.GITHUB_WORKFLOW === '🎭 Playwright Validation' &&
        env.QA_HISTORY_SNAPSHOT_VALIDATED === 'true' &&
        /^[^/\s]+\/[^/\s]+$/.test(env.GITHUB_REPOSITORY || '') &&
        (env.GITHUB_EVENT_NAME === 'pull_request' && /^refs\/pull\/\d+\/merge$/.test(env.GITHUB_REF || '') ||
         env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === 'refs/heads/main');
}

function evaluateHistoryBootstrap({config, gates, risk, governance, governanceConfig, history, resultsFile, env, strict}) {
    // Return the original fail-closed decision unless every narrow precondition is satisfied.
    if (!isBootstrapBranch(env, config) ||
        strict?.status !== 'FAILED' || strict.enforced !== true ||
        gates?.status !== 'FAILED' || gates.configured !== true ||
        config.policy.failOnUnavailable !== true ||
        !Array.isArray(gates.results) || gates.results.length !== REQUIRED_IDS.length ||
        !REQUIRED_IDS.every(id => gates.results.filter(row => row?.id === id).length === 1)) {
        return strict;
    }

    const tsi = gates.results.find(row => row.id === 'minimumTestStabilityIndex');
    if (tsi.status !== 'UNAVAILABLE' || tsi.actual !== null ||
        config.thresholds?.minimumTestStabilityIndex?.enabled !== true ||
        !Number.isFinite(tsi.expected) || tsi.expected !== config.thresholds.minimumTestStabilityIndex.value ||
        !gates.results.every(row => row === tsi || row.status === 'PASSED') ||
        gates.results.find(row => row.id === 'maximumFailureRate')?.actual !== 0) return strict;

    try {
        // Do not treat a missing, corrupt, cross-repository or malformed snapshot as bootstrap.
        if (history?.schemaVersion !== undefined) {
            validateStore(history, env.GITHUB_REPOSITORY);
        } else {
            validateLegacyHistory(history, env.GITHUB_REPOSITORY);
        }
    } catch {
        return strict;
    }

    // ---------- Extract Validated Historical Suite Records ----------

    let suiteRecords;

    try {

        const extracted =
            extractHistoricalSuiteRecords(history);

        suiteRecords = extracted.records;

    } catch {

        // Invalid historical records must not qualify
        // for a bootstrap warning.

        return strict;
    }

    // ---------- Resolve Compatible Historical Executions ----------

    const stabilityHistory =
        resolveStabilityHistoryFromRecords({

            records: suiteRecords,

            resultsFile,

            env
        });

    // Invalid or unavailable historical evidence
    // must not qualify for a bootstrap warning.

    if (

        stabilityHistory.available !== true ||

        !Array.isArray(stabilityHistory.runs)

    ) {

        return strict;
    }

    // ---------- Calculate Configuration-Aware TSI ----------

    const stability = calculateTestStabilityIndex(

        stabilityHistory.runs
    );

    // ---------- Validate Historical Bootstrap Eligibility ----------

    if (

        stability.reason !==
            'Insufficient historical execution data.' ||

        stability.available !== false ||

        stability.score !== null ||

        !isDeepStrictEqual(

            stability,

            risk?.testStabilityIndex
        )

    ) {

        return strict;
    }

    const readiness = risk.releaseReadiness;
    const recommendation = risk.releaseRecommendation;
    if (readiness?.available !== true || readiness.status !== 'GO' ||
        readiness.metrics?.failedTests !== 0 || !(readiness.metrics.executedTests > 0) ||
        recommendation?.recommendation !== 'REVIEW REQUIRED' ||
        !isDeepStrictEqual(recommendation.reasons, ['Test Stability Index is unavailable or insufficient.'])) {
        return strict;
    }
    // A warning allows branch validation, not release authorization. Require the
    // existing governance report to be structurally valid and explicitly blocked.
    const decision = evaluateGovernanceEnforcement(governance, governanceConfig);
    if (!decision.valid || !decision.blocked ||
        governanceConfig?.enabled !== true ||
        governance.status !== 'REVIEW REQUIRED' || governance.recommendation !== 'REVIEW REQUIRED' ||
        governance.qualityGate !== 'FAILED' || governance.missingEvidence.length !== 0 ||
        governance.deploymentAuthorization !== false || governance.automaticDeployment !== false ||
        !isDeepStrictEqual(governance.reasons, [
            'Quality Gates have failed. A release exception cannot override this result.',
            'Release requires further review.'
        ])) return strict;

    // ---------- Branch Validation Bootstrap Decision ----------

    return {

        enforced: true,

        status: 'WARNING',

        exitCode: 0,

        reason:
            'Branch validation only: insufficient verified ' +
            'compatible official End-to-End history ' +
            `(${stability.runsAnalyzed} run(s)). ` +
            'Release Quality Gate and Release Governance ' +
            'remain blocked.'
    };
}

module.exports = { isBootstrapBranch, evaluateHistoryBootstrap };
