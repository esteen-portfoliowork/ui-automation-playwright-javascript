// Multi-Suite Historical Trend Utilities

const assert = require('node:assert/strict');

const SUITE_IDS = [

    'end-to-end',

    'reporting-integration',

    'reporting-portal'
];

const EXECUTION_TYPES = [

    'SCHEDULED',

    'RELEASE_TAG'
];

const SCHEMA_VERSION = '1.0.0';

const METRIC_KEYS = [

    'total',

    'executed',

    'passed',

    'failed',

    'flaky',

    'skipped',

    'cancelled',

    'todo',

    'ordinaryFailed',

    'executionErrorCount',

    'passRate',

    'failureRate',

    'flakyRate',

    'skippedRate',

    'durationMs'
];

// ---------- Calculate Rate ----------

function calculateRate(numerator, denominator) {

    if (

        !Number.isFinite(numerator) ||

        !Number.isFinite(denominator) ||

        denominator <= 0
    ) {

        return null;
    }

    return Number(

        (
            numerator /
            denominator *
            100
        ).toFixed(2)
    );
}

// ---------- Resolve Execution Configuration ----------

function resolveExecutionConfiguration(summary) {

    const execution = summary.execution;

    return {

        runner:
            execution.runner ?? null,

        browser:
            execution.browser ?? null,

        environment:
            execution.environment ?? null,

        project:
            execution.project ?? null,

        executionMode:
            execution.executionMode ?? null,

        workers:
            execution.workers ?? null,

        retries:
            execution.retries ?? null,

        nodeVersion:
            execution.nodeVersion ?? null,

        dataSource:
            execution.dataSource ?? null,

        fixtureBased:
            execution.fixtureBased ?? null
    };
}

// ---------- Create Suite Historical Record ----------

function createSuiteHistoricalRecord(summary) {

    if (!SUITE_IDS.includes(summary?.suiteId)) {

        throw new Error(
            'Invalid historical suite identity.'
        );
    }

    if (

        summary.readyForReportingValidation !== true ||

        summary.availability?.metrics !== true ||

        summary.availability?.executionTiming !== true
    ) {

        throw new Error(
            'Suite reporting data is incomplete.'
        );
    }

    const execution = summary.execution;

    if (

        !EXECUTION_TYPES.includes(
            execution.executionType
        )
    ) {

        throw new Error(
            'Execution is not eligible for official history.'
        );
    }

    const metrics = Object.fromEntries(

        METRIC_KEYS.map(key => [

            key,

            summary.metrics?.[key] ?? null
        ])
    );

    metrics.durationMs =
        execution.durationMs;

    const record = {

        schemaVersion: SCHEMA_VERSION,

        suiteId: summary.suiteId,

        publicationId: execution.publicationId,

        repository: execution.repository,

        runId: execution.runId,

        runAttempt: execution.runAttempt,

        commitSha: execution.commitSha,

        executionType: execution.executionType,

        releaseTag: execution.releaseTag ?? null,

        status: summary.status,

        configuration:
            resolveExecutionConfiguration(summary),

        metrics,

        generatedAt: execution.completedAt
    };

    validateSuiteHistoricalRecord(record);

    return record;
}

// ---------- Validate Historical Record ----------

function validateSuiteHistoricalRecord(record) {

    if (

        !record ||

        record.schemaVersion !== SCHEMA_VERSION ||

        !SUITE_IDS.includes(record.suiteId) ||

        !EXECUTION_TYPES.includes(record.executionType) ||

        !['PASSED', 'FAILED'].includes(record.status)
    ) {

        throw new Error(
            'Invalid suite historical record.'
        );
    }

    for (const field of [

        'publicationId',

        'repository',

        'runId',

        'runAttempt',

        'commitSha'

    ]) {

        if (

            typeof record[field] !== 'string' ||

            !record[field].trim()
        ) {

            throw new Error(
                `Invalid historical identity: ${field}`
            );
        }
    }

    if (

        !Number.isFinite(
            Date.parse(record.generatedAt)
        )
    ) {

        throw new Error(
            'Invalid historical timestamp.'
        );
    }

    if (

        record.executionType === 'SCHEDULED' &&

        record.releaseTag !== null
    ) {

        throw new Error(
            'Scheduled history cannot contain a release tag.'
        );
    }

    if (

        record.executionType === 'RELEASE_TAG' &&

        !require('./reporting-publication-policy')
            .isValidReleaseTag(record.releaseTag)
    ) {

        throw new Error(
            'Invalid historical release tag.'
        );
    }

    const configuration = record.configuration;

    if (

        !configuration ||

        typeof configuration !== 'object' ||

        Array.isArray(configuration)
    ) {

        throw new Error(
            'Invalid historical execution configuration.'
        );
    }

    const metrics = record.metrics;

    if (!metrics || typeof metrics !== 'object') {

        throw new Error(
            'Historical metrics are unavailable.'
        );
    }

    const nodeSuite =
        record.suiteId === 'reporting-integration';

    const requiredCounts = [

        'total',

        'executed',

        'passed',

        'failed',

        'skipped',

        ...(nodeSuite

            ? [
                'cancelled',
                'todo',
                'ordinaryFailed',
                'executionErrorCount'
            ]

            : ['flaky'])
    ];

    for (const field of requiredCounts) {

        if (

            !Number.isSafeInteger(metrics[field]) ||

            metrics[field] < 0
        ) {

            throw new Error(
                `Invalid historical metric: ${field}`
            );
        }
    }

    const unsupported = nodeSuite

        ? ['flaky', 'flakyRate']

        : [
            'cancelled',
            'todo',
            'ordinaryFailed',
            'executionErrorCount'
        ];

    for (const field of unsupported) {

        if (metrics[field] !== null) {

            throw new Error(
                `Unsupported historical metric: ${field}`
            );
        }
    }

    if (

        metrics.executed <= 0 ||

        metrics.executed !==

            metrics.passed +

            metrics.failed +

            (metrics.flaky ?? 0) ||

        metrics.total !==

            metrics.executed +

            metrics.skipped +

            (metrics.cancelled ?? 0) +

            (metrics.todo ?? 0)
    ) {

        throw new Error(
            'Historical metric totals are inconsistent.'
        );
    }

    if (

        (record.status === 'PASSED') !==

        (metrics.failed === 0)
    ) {

        throw new Error(
            'Historical status is inconsistent.'
        );
    }

    const expectedRates = {

        passRate: calculateRate(

            metrics.passed +
                (metrics.flaky ?? 0),

            metrics.total
        ),

        failureRate: calculateRate(

            metrics.failed,

            metrics.total
        ),

        flakyRate: nodeSuite

            ? null

            : calculateRate(
                metrics.flaky,
                metrics.total
            ),

        skippedRate: calculateRate(

            metrics.skipped,

            metrics.total
        )
    };

    for (const [field, expected] of
        Object.entries(expectedRates)) {

        assert.equal(

            metrics[field],

            expected,

            `Historical rate mismatch: ${field}`
        );
    }

    if (

        !Number.isFinite(metrics.durationMs) ||

        metrics.durationMs < 0
    ) {

        throw new Error(
            'Invalid historical duration.'
        );
    }

    return true;
}

// ---------- Configuration Compatibility ----------

function resolveComparableProject(record) {

    const configuration = record?.configuration;

    if (!configuration) {

        return undefined;
    }

    // Preserve explicitly recorded project identities.

    if (
        configuration.project !== null &&
        configuration.project !== undefined
    ) {

        return configuration.project;
    }

    // Compatibility with legacy official End-to-End
    // records generated before project metadata
    // was included in the standardized summary.
    //
    // This relies on the approved framework convention
    // that End-to-End project names match browser names.

    if (

        record.suiteId === 'end-to-end' &&

        configuration.runner === 'playwright' &&

        configuration.project === null &&

        ['chromium', 'firefox', 'webkit']
            .includes(configuration.browser)

    ) {

        return configuration.browser;
    }

    return configuration.project;
}

function areConfigurationsCompatible(
    previous,
    current
) {

    if (

        !previous ||
        !current ||

        !previous.configuration ||
        !current.configuration ||

        previous.suiteId !== current.suiteId ||

        previous.repository !== current.repository

    ) {

        return false;
    }

    const fields = [

        'runner',

        'browser',

        'environment',

        'executionMode',

        'workers',

        'retries',

        'nodeVersion',

        'dataSource',

        'fixtureBased'
    ];

    const configurationMatches = fields.every(

        field =>

            previous.configuration[field] ===

            current.configuration[field]
    );

    if (!configurationMatches) {

        return false;
    }

    // Compare project identities after narrowly
    // scoped legacy End-to-End normalization.

    return (

        resolveComparableProject(previous) ===

        resolveComparableProject(current)
    );
}

// ---------- Select Historical Series ----------

function selectHistoricalSeries({

    records,

    suiteId,

    executionType = 'ALL',

    current = null,

    limit = 30

}) {

    if (!SUITE_IDS.includes(suiteId)) {

        throw new Error(
            'Unsupported historical suite.'
        );
    }

    if (

        executionType !== 'ALL' &&

        !EXECUTION_TYPES.includes(executionType)
    ) {

        throw new Error(
            'Unsupported historical execution filter.'
        );
    }

    if (!Number.isSafeInteger(limit) || limit < 1) {

        throw new Error(
            'Invalid historical series limit.'
        );
    }

    const seen = new Set();

    for (const record of records) {

        validateSuiteHistoricalRecord(record);

        const key = [

            record.repository,

            record.runId,

            record.suiteId

        ].join(':');

        if (seen.has(key)) {

            throw new Error(
                `Duplicate suite historical record: ${key}`
            );
        }

        seen.add(key);
    }

    return records

        .filter(record =>

            record.suiteId === suiteId
        )

        .filter(record =>

            executionType === 'ALL' ||

            record.executionType === executionType
        )

        .filter(record =>

            !current ||

            (

                record.runId !== current.runId &&

                Date.parse(record.generatedAt) <

                    Date.parse(current.generatedAt) &&

                areConfigurationsCompatible(
                    record,
                    current
                )
            )
        )

        .sort((a, b) =>

            Date.parse(a.generatedAt) -

            Date.parse(b.generatedAt) ||

            a.runId.localeCompare(b.runId)
        )

        .slice(-limit);
}

// ---------- Calculate Metric Change ----------

function calculateMetricChange(
    current,
    previous
) {

    if (

        !Number.isFinite(current) ||

        !Number.isFinite(previous)
    ) {

        return null;
    }

    return Number(

        (current - previous).toFixed(2)
    );
}

// ---------- Build Historical Comparison ----------

function buildHistoricalComparison(
    current,
    baseline
) {

    return Object.fromEntries(

        METRIC_KEYS.map(key => [

            key,

            {

                current:
                    current.metrics[key] ?? null,

                previous:
                    baseline?.metrics[key] ?? null,

                change:
                    calculateMetricChange(

                        current.metrics[key],

                        baseline?.metrics[key]
                    ),

                unit:

                    key.endsWith('Rate')

                        ? 'percentage-points'

                        : key === 'durationMs'

                            ? 'milliseconds'

                            : 'count'
            }
        ])
    );
}

// ---------- Select End-to-End Stability History ----------

function selectEndToEndStabilityHistory({

    records,

    current,

    limit = 30

}) {

    if (

        !current ||

        current.suiteId !== 'end-to-end'
    ) {

        throw new Error(

            'End-to-End execution configuration is required.'
        );
    }

    const eligible = selectHistoricalSeries({

        records,

        suiteId: 'end-to-end',

        executionType: 'ALL',

        current,

        limit
    });

    return eligible.map(record => ({

        total: record.metrics.total,

        passed: record.metrics.passed,

        failed: record.metrics.failed,

        flaky: record.metrics.flaky,

        skipped: record.metrics.skipped,

        successful: record.status === 'PASSED',

        durationSeconds:

            record.metrics.durationMs / 1000,

        generatedAt: record.generatedAt
    }));
}

// ---------- Exports ----------

module.exports = {

    SUITE_IDS,

    EXECUTION_TYPES,

    SCHEMA_VERSION,

    METRIC_KEYS,

    createSuiteHistoricalRecord,

    validateSuiteHistoricalRecord,

    resolveComparableProject,

    areConfigurationsCompatible,

    selectHistoricalSeries,

    buildHistoricalComparison,

    selectEndToEndStabilityHistory
};