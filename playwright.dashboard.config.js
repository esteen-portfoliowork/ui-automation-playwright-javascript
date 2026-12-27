// Playwright Reporting Portal Configuration

const {
    defineConfig,
    devices
} = require('@playwright/test');

const isPublicReporting =
    process.env.QA_PUBLIC_REPORTING === 'true';

module.exports = defineConfig({

    // ---------- Test Discovery ----------

    // Execute reporting portal tests only.
    testDir: './tests/reporting-portal',

    // ---------- Execution Configuration ----------
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    workers: process.env.CI ? 2 : undefined,
    timeout: 30000,

    // ---------- Dashboard Reporters ----------

    reporter: [
        ['list'],
        ['html', { outputFolder: process.env.QA_HTML_REPORT_DIR || 'dashboard-test-report', open: 'never' }],
        ['json', { outputFile: process.env.QA_JSON_REPORT_FILE || 'dashboard-test-report/results.json' }],
        ['allure-playwright', { resultsDir: process.env.QA_ALLURE_RESULTS_DIR || 'dashboard-allure-results', detail: !isPublicReporting }]
    ],

    // ---------- Test Evidence Directory ----------

    outputDir:
        process.env.QA_TEST_OUTPUT_DIR ||
        'dashboard-test-results',

    // ---------- Shared Browser Settings ----------

    use: {
        baseURL: 'http://127.0.0.1:8081',
        headless: true,
        screenshot: isPublicReporting
            ? 'off'
            : 'only-on-failure',
        video: isPublicReporting
            ? 'off'
            : 'retain-on-failure',
        trace: isPublicReporting
            ? 'off'
            : 'on-first-retry'
    },

    // ---------- Browser Projects ----------

    projects: [
        {
            name: 'dashboard-chromium',
            use: {
                ...devices['Desktop Chrome']
            }
        }
    ],

    // ---------- Local Reporting Portal Web Server ----------

    webServer: {
        command:
            'npx http-server site -a 127.0.0.1 -p 8081 -c-1',
        url:
            'http://127.0.0.1:8081',
        reuseExistingServer:
            !process.env.CI,
        timeout: 30000
    }

});