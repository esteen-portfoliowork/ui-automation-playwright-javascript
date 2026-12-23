
/**
 * Local Generated Reporting Artifact Allowlist
 *
 * Only explicitly approved generated artifacts
 * may be removed during local cleanup.
 *
 * Never add source-controlled configuration,
 * documentation, or official historical records.
 */

// ---------- Generated Markdown Files ----------

const GENERATED_MARKDOWN_FILES = [
    'application-health-dashboard.md',
    'module-breakdown.md',
    'tag-execution-summary.md',
    'top-risk-modules.md',
    'failed-modules.md',
    'failed-tests.md',
    'flaky-tests.md',
    'slowest-module.md',
    'historical-test-trend.md',
    'release-readiness.md',
    'quality-scoring-dashboard.md',
    'release-recommendations.md',
    'quality-gates.md',
    'release-governance.md',
    'report-links.md'
];

// ---------- Generated JSON Files ----------

const GENERATED_JSON_FILES = [
    'results.json',
    'analytics.json',
    'risk-analysis.json',
    'historical-trend.json',
    'quality-scoring-dashboard.json',
    'release-recommendations.json',
    'quality-gate-evaluation.json',
    'quality-gate-enforcement.json',
    'release-governance.json',
    'release-governance-enforcement.json',
    'notification-data.json'
];

// ---------- Generated Report Directories ----------

const GENERATED_DIRECTORIES = [
    'playwright-report',
    'test-results',
    'allure-results',
    'allure-report',
    'dashboard-allure-results',
    'dashboard-allure-report',
    'local-validation-results',
    'official-reporting-results',
    'official-reporting-results',
    'dashboard-test-report',
    'dashboard-test-results'
];

// ---------- Protected Files ----------

const PROTECTED_FILES = [
    'package.json',
    'package-lock.json',
    'playwright.config.js',
    'quality-gates.json',
    'release-exceptions.json',
    'README.md',
    'CHANGELOG.md',
    'architecture.md',
    'release-summary.md'
];

// ---------- Protected Directories ----------

const PROTECTED_DIRECTORIES = [
    '.git',
    '.github',
    'node_modules',
    'docs',
    'config',
    'configs',
    'history',
    'historical-data',
    'historical-records',
    'allure-history-store',
    'site',
    'src',
    'tests'
];

// ---------- Protected Nested Directory Names ----------

// Prevent recursive deletion of generated directories
// that contain potentially persistent historical data.

const PROTECTED_NESTED_DIRECTORIES = [
    'history',
    'historical-data',
    'historical-records',
    'allure-history-store',
    'archive',
    'archives'
];

// ---------- Consolidated Generated Files ----------

const GENERATED_FILES = [
    ...GENERATED_MARKDOWN_FILES,
    ...GENERATED_JSON_FILES
];

// ---------- Exports ----------

module.exports = {
    GENERATED_MARKDOWN_FILES,
    GENERATED_JSON_FILES,
    GENERATED_FILES,
    GENERATED_DIRECTORIES,
    PROTECTED_FILES,
    PROTECTED_DIRECTORIES,
    PROTECTED_NESTED_DIRECTORIES
};