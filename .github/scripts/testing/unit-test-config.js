// Defines approved unit test suites


// Centralized Unit Test Execution Configuration

// ---------- Approved Unit Test Suites ----------

const UNIT_TEST_SUITES = [

    // ---------- Core Framework ----------

    {
        name: 'Core Framework',
        files: [
            '.github/scripts/core/metrics.test.js',
            '.github/scripts/core/test-aggregation.test.js',
            '.github/scripts/core/test-data.test.js'
        ]
    },

    // ---------- Quality Intelligence ----------

    {
        name: 'Quality Intelligence',
        files: [
            '.github/scripts/core/module-risk-classification.test.js',
            '.github/scripts/core/release-quality.test.js',
            '.github/scripts/core/release-recommendations.test.js'
        ]
    },

    // ---------- Quality Gates ----------

    {
        name: 'Quality Gates',
        files: [
            '.github/scripts/core/quality-gates.test.js',
            '.github/scripts/core/quality-gate-enforcement.test.js'
        ]
    },

    // ---------- Release Governance ----------

    {
        name: 'Release Governance',
        files: [
            '.github/scripts/core/release-governance.test.js',
            '.github/scripts/core/release-governance-enforcement.test.js',
            '.github/scripts/core/release-exception-file.test.js'
        ]
    },

    // ---------- Historical Reporting ----------

    {
        name: 'Historical Reporting',
        files: [
            '.github/scripts/core/historical-data.test.js',
            '.github/scripts/tests/generate-historical-trend.test.js',
            '.github/scripts/analytics/generate-historical-trend.test.js',
            '.github/scripts/tests/official-history.test.js',
            '.github/scripts/tests/persistent-history.test.js',
            '.github/scripts/tests/suite-history.test.js',
            '.github/scripts/tests/allure-history.test.js'
        ]
    },

    // ---------- Historical Stability ----------

    {
        name: 'Historical Stability',

        files: [

            '.github/scripts/core/suite-history.test.js',

            '.github/scripts/core/stability-history.test.js',

            '.github/scripts/tests/stability-history.test.js',
        ]
    },

    // ---------- Release Management ----------

    {
        name: 'Release Management',
        files: [
            '.github/scripts/tests/release-archive.test.js'
        ]
    },

    // ---------- Notification Policy ----------

    {
        name: 'Notification Policy',

        files: [

            '.github/scripts/tests/slack-notification-policy.test.js'

        ]
    },

    // ---------- Reporting ----------

    {
        name: 'Reporting',
        files: [
            '.github/scripts/reporting/generate-dashboard-data.test.js',
            '.github/scripts/tests/detailed-suite-reports.test.js',
            '.github/scripts/tests/generate-notification-data.test.js',
            '.github/scripts/tests/individual-results-workflow.test.js',
            '.github/scripts/tests/individual-test-results.test.js',
            '.github/scripts/tests/multi-suite-dashboard.test.mjs',
            '.github/scripts/tests/suite-result-views.test.js',
            '.github/scripts/tests/validate-report-completeness.test.js'
        ]
    },

    // ---------- Official Reporting Execution ----------

    {
        name: 'Official Reporting Execution',

        files: [
            '.github/scripts/tests/execution-context.test.js',
            '.github/scripts/tests/generate-official-execution.test.js'
        ]
    },

    // ---------- Reporting Publication Governance ----------

    {
        name: 'Reporting Publication Governance',

        files: [

            '.github/scripts/tests/reporting-publication-policy.test.js',

            '.github/scripts/tests/pages-deployment-ownership.test.js',

            '.github/scripts/tests/validate-pages-publication.test.js',

            '.github/scripts/tests/validate-publication-evidence.test.js'

        ]
    },

    // ---------- Maintenance ----------

    {
        name: 'Maintenance',
        files: [
            '.github/scripts/tests/cleanup-generated-reports.test.js'
        ]
    },

    // ---------- Repository Validation ----------

    {
    name: 'Repository Validation',
        files: [
            '.github/scripts/tests/validate-repository.test.js',
            '.github/scripts/tests/validate-frontend-contract.test.mjs'
        ]
    },

    // ---------- Unit Test Runner ----------

    {
        name: 'Unit Test Runner',
        files: [
            '.github/scripts/tests/run-unit-tests.test.js'
        ]
    },

    // ---------- Multi-Suite Reporting ----------

    {
        name: 'Unified Multi-Suite Reporting',

        files: [
            '.github/scripts/tests/multi-suite-manifest.test.js',
            '.github/scripts/tests/run-official-suite.test.js',
            '.github/scripts/tests/suite-execution.test.js'
        ]
    },

    // ---------- End-to-End Reporting ----------

    {
        name: 'Standardized End-to-End Reporting',

        files: [

            '.github/scripts/tests/end-to-end-reporting.test.js',

            '.github/scripts/tests/generate-end-to-end-report.test.js'
        ]
    },

    // ---------- Structured Reporting Integration ----------

    {
        name: 'Structured Reporting Integration',

        files: [

            '.github/scripts/tests/reporting-integration-results.test.js',

            '.github/scripts/tests/node-test-json-reporter.test.js',

            '.github/scripts/tests/generate-reporting-integration-report.test.js'
        ]
    },

    // ---------- Standardized Reporting Portal ----------

    {

        name: 'Standardized Reporting Portal',

        files: [

            '.github/scripts/tests/reporting-portal-results.test.js',

            '.github/scripts/tests/generate-reporting-portal-report.test.js'
        ]
    },

    // ---------- Unified Suite Reporting Contract ----------
    {
        name: 'Unified Suite Reporting Contract',
        files: [
            '.github/scripts/tests/suite-reporting-contract.test.js'
        ]
    },

    // ---------- Publication Security ----------

    {
        name: 'Publication Security',

        files: [

            '.github/scripts/tests/publication-security.test.js'
        ]
    },

];

// ---------- Excluded Test Directories ----------

const EXCLUDED_TEST_DIRECTORIES = [
    'tests',
    'node_modules',
    'playwright-report',
    'test-results',
    'allure-results',
    'allure-report',
    'dashboard-test-report',
    'dashboard-test-results',
    'reporting-integration-results',
    'local-validation-results',
    'history',
    'site'
];

// ---------- Unit Test Execution Settings ----------

const UNIT_TEST_TIMEOUT_MS = 120000;

// ---------- Exports ----------

module.exports = {
    UNIT_TEST_SUITES,
    EXCLUDED_TEST_DIRECTORIES,
    UNIT_TEST_TIMEOUT_MS,
    discoverIntegrationTests,
    buildSuiteCommand,
    executeProcess,
    verifyWorkflowIdentity,
    createIndividualResultIdentity,
    validateIndividualResultCounts,
    runOfficialSuite
};