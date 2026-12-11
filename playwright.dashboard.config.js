const {
    defineConfig,
    devices
} = require('@playwright/test');

module.exports = defineConfig({

    // Execute reporting portal tests only.
    testDir: './tests/reporting-portal',

    fullyParallel: true,

    forbidOnly: !!process.env.CI,

    retries: process.env.CI ? 1 : 0,

    workers: process.env.CI ? 2 : undefined,

    timeout: 30000,

    reporter: [
        ['list'],
        [
            'html',
            {
                outputFolder: 'dashboard-test-report',
                open: 'never'
            }
        ]
    ],

    outputDir: 'dashboard-test-results',

    use: {

        baseURL: 'http://127.0.0.1:8081',

        trace: 'retain-on-failure',

        screenshot: 'only-on-failure'

    },

    projects: [

        {
            name: 'dashboard-chromium',

            use: {
                ...devices['Desktop Chrome']
            }
        }

    ],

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