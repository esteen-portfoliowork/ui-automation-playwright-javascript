// Centralized reporting integration configuration.

const path = require('node:path');

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

// Reporting generators in dependency order.
const GENERATORS = [

    'analytics/generate-analytics.js',

    'analytics/generate-risk-report.js',

    'analytics/evaluate-quality-gates.js',

    'analytics/generate-release-governance.js',

    'analytics/generate-quality-scoring-dashboard.js',

    'analytics/generate-breakdown.js',

    'reporting/generate-notification-data.js',

    'reporting/generate-dashboard-data.js'

];

// Required generated JSON artifacts.
const REQUIRED_ARTIFACTS = [

    'analytics.json',

    'risk-analysis.json',

    'application-health.json',

    'quality-scoring-dashboard.json',

    'notification-data.json',

    'quality-gates.json',

    'release-readiness.json',

    'release-recommendations.json',

    'release-governance.json',

    'site/data/dashboard.json'

];

// Generated files that must not be reused
// between independent reporting executions.
const GENERATED_ARTIFACTS = [

    ...REQUIRED_ARTIFACTS,

    'historical-trend.json',

    'quality-gate-evaluation.json',

    'quality-gate-enforcement.json'

];

// Map authoritative execution metrics
// to the normalized dashboard contract.
const EXECUTION_METRIC_MAPPING = {

    totalTests: 'total',

    executedTests: 'executed',

    passedTests: 'passed',

    failedTests: 'failed',

    flakyTests: 'flaky',

    skippedTests: 'skipped',

    passRate: 'passRate',

    failureRate: 'failureRate',

    flakyRate: 'flakyRate'

};

// Additional configuration paths required by
// your reporting generators.
//
// Add exact configuration paths from your
// current repository if necessary.
//
// Never include secrets or production
// release exception records.
const CONFIG_PATHS = [

    '.github/config/quality-gates.json',
    '.github/config/release-governance.json'

];

module.exports = {

    ROOT_DIR,

    GENERATORS,

    REQUIRED_ARTIFACTS,

    GENERATED_ARTIFACTS,

    EXECUTION_METRIC_MAPPING,

    CONFIG_PATHS

};