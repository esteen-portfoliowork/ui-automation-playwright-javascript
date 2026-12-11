// ==================================================
// Dashboard Data Contract Validation
// ==================================================

// ---------- Supported Reporting Sources ----------

export const REPORTING_SOURCES = Object.freeze({

    analytics: 'Execution Analytics',

    applicationHealth: 'Application Health',

    qualityScoring: 'Quality Scoring Dashboard',

    riskAnalysis: 'Risk Analysis',

    notificationData: 'Notification Data',

    releaseRecommendations: 'Release Recommendations',

    qualityGates: 'Quality Gates',

    releaseReadiness: 'Release Readiness',

    releaseGovernance: 'Release Governance'
});


// ---------- Required Dashboard Metrics ----------

const COUNT_METRICS = [

    'total',
    'executed',
    'passed',
    'failed',
    'flaky',
    'skipped'
];


const RATE_METRICS = [

    'passRate',
    'failureRate',
    'flakyRate'
];


const SCORE_METRICS = [

    'qualityScore',
    'testStabilityIndex',
    'moduleHealthScore',
    'moduleRiskScore',
    'releaseQualityScore'
];


// ==================================================
// 1. Validation Utilities
// ==================================================

function isObject(value) {

    return value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value);
}


function isNullableCount(value) {

    return value === null ||
        (
            Number.isInteger(value) &&
            value >= 0
        );
}


function isNullableScore(value) {

    return value === null ||
        (
            typeof value === 'number' &&
            Number.isFinite(value) &&
            value >= 0 &&
            value <= 100
        );
}


// ==================================================
// 2. Validate Dashboard Structure
// ==================================================

export function validateDashboardData(data) {

    const errors = [];
    const warnings = [];


    // ---------- Root Object ----------

    if (!isObject(data)) {

        return {

            valid: false,

            errors: [
                'Dashboard data must be a JSON object.'
            ],

            warnings
        };
    }


    // ---------- Schema Version ----------

    if (data.schemaVersion !== '1.0.0') {

        errors.push(
            'Unsupported or missing dashboard schema version.'
        );
    }


    // ---------- Required Objects ----------

    const requiredObjects = [

        'metrics',
        'availability',
        'execution',
        'metricAvailability'
    ];

    for (const key of requiredObjects) {

        if (!isObject(data[key])) {

            errors.push(
                `Invalid or missing dashboard object: ${key}`
            );
        }
    }


    // ---------- Generated Timestamp ----------

    if (
        typeof data.generatedAt !== 'string' ||
        !Number.isFinite(
            Date.parse(data.generatedAt)
        )
    ) {

        errors.push(
            'Invalid dashboard generation timestamp.'
        );
    }


    // Stop deeper validation if the root
    // structure is invalid.

    if (errors.length > 0) {

        return {

            valid: false,
            errors,
            warnings
        };
    }


    // ==================================================
    // 3. Validate Execution Metrics
    // ==================================================

    const metrics = data.metrics;


    for (const key of COUNT_METRICS) {

        if (!isNullableCount(metrics[key])) {

            errors.push(
                `Invalid count metric: ${key}`
            );
        }
    }


    // ==================================================
    // 4. Validate Rates and Quality Scores
    // ==================================================

    for (const key of [

        ...RATE_METRICS,
        ...SCORE_METRICS

    ]) {

        if (!isNullableScore(metrics[key])) {

            errors.push(
                `Invalid rate or score metric: ${key}`
            );
        }
    }


    // ==================================================
    // 5. Validate Metric Availability
    // ==================================================

    for (const key of [

        ...COUNT_METRICS,
        ...RATE_METRICS,
        ...SCORE_METRICS

    ]) {

        const available =
            data.metricAvailability[key];

        if (typeof available !== 'boolean') {

            errors.push(
                `Invalid metric availability flag: ${key}`
            );

            continue;
        }

        if (
            available === true &&
            metrics[key] === null
        ) {

            errors.push(
                `Available metric contains null: ${key}`
            );
        }

        if (
            available === false &&
            metrics[key] !== null
        ) {

            errors.push(
                `Unavailable metric contains a value: ${key}`
            );
        }
    }


    // ==================================================
    // 6. Validate Reporting Source Availability
    // ==================================================

    for (
        const key of Object.keys(REPORTING_SOURCES)
    ) {

        if (
            typeof data.availability[key] !== 'boolean'
        ) {

            errors.push(
                `Invalid reporting source availability: ${key}`
            );
        }
    }


    // ==================================================
    // 7. Validate Optional Reporting Sections
    // ==================================================

    const optionalObjects = [

        'applicationHealth',
        'qualityIntelligence',
        'riskAnalysis',
        'releaseReadiness',
        'releaseRecommendations',
        'qualityGates',
        'releaseGovernance'
    ];

    for (const key of optionalObjects) {

        const value = data[key];

        if (
            value !== undefined &&
            value !== null &&
            !isObject(value)
        ) {

            errors.push(
                `Invalid reporting section: ${key}`
            );
        }
    }


    // ==================================================
    // 8. Governance Safety Validation
    // ==================================================
    // Report contract violations.
    // Never calculate or authorize deployment.

    const governance = data.releaseGovernance;

    if (isObject(governance)) {

        if (
            governance.deploymentAuthorization !== false ||
            governance.automaticDeployment !== false
        ) {

            warnings.push(
                'Invalid or missing governance authorization flags.'
            );
        }
    }


    // ==================================================
    // 9. Return Validation Result
    // ==================================================

    return {

        valid: errors.length === 0,

        errors,

        warnings
    };
}