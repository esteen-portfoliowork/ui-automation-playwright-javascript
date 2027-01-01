// Centralized Repository Validation Configuration

// ---------- Source Directories ----------

const SOURCE_DIRECTORIES = [
    '.github/scripts',
    '.github/config',
    'tests',
    'site/assets/js',
    'config',
    'src',
    'utils',
    'pages',
    'fixtures',
    'helpers'
];

// ---------- Supported JavaScript Extensions ----------

const JAVASCRIPT_EXTENSIONS = [
    '.js',
    '.cjs',
    '.mjs'
];

// ---------- ES Module Directories ----------

const ES_MODULE_DIRECTORIES = [
    'site/assets/js',
    'pages',
    'tests/sauce-demo'
];

// ---------- Explicit ES Module Files ----------

const ES_MODULE_FILES = [
    'playwright.config.js',
    'config/app.urls.js'
];

// ---------- Excluded Directories ----------

const EXCLUDED_DIRECTORIES = [
    '.git',
    'node_modules',
    'playwright-report',
    'test-results',
    'allure-results',
    'allure-report',
    'dashboard-allure-results',
    'dashboard-allure-report',
    'dashboard-test-report',
    'dashboard-test-results',
    'reporting-integration-results',
    'official-reporting-results',
    'local-validation-results',
    'allure-history-store',
    'coverage',
    'dist',
    'build',
    'artifacts',
    'history',
    'historical-data',
    'historical-records',
    'archive',
    'archives',
    'vendor',
    '.cache',
    '.nyc_output'
];

// ---------- Required JSON Configuration ----------

const REQUIRED_JSON_FILES = [
    'package.json',
    'package-lock.json',
    '.github/config/historical-retention.json',
    '.github/config/official-reporting.json',
    '.github/config/public-test-catalog.json',
    '.github/config/quality-gates.json',
    '.github/config/release-archives.json',
    '.github/config/release-governance.json',
    '.github/config/reporting-suites.json',
    'site/assets/js/package.json',
    'site/data/historical-executions.json',
    'site/data/multi-suite-dashboard.json',
    'site/data/release-archives.json',
    'site/data/suite-result-views.json'
];

// ---------- JSON Configuration Directories ----------

const JSON_CONFIG_DIRECTORIES = [
    '.github/config',
    'config'
];

// ---------- Default Module Type ----------

const DEFAULT_MODULE_TYPE = 'commonjs';

// ---------- Exports ----------

module.exports = {
    SOURCE_DIRECTORIES,
    JAVASCRIPT_EXTENSIONS,
    ES_MODULE_DIRECTORIES,
    ES_MODULE_FILES,
    EXCLUDED_DIRECTORIES,
    REQUIRED_JSON_FILES,
    JSON_CONFIG_DIRECTORIES,
    DEFAULT_MODULE_TYPE
};