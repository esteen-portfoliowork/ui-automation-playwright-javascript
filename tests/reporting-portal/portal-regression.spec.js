// Reporting Portal Regression Section Tests

const {
    test,
    expect
} = require('@playwright/test');

const {
    createDashboardData
} = require('./fixtures/dashboard-data');

const {
    DATA_SOURCES,
    identifyDataSource
} = require('./helpers/data-source');

const {

    mockUnavailableMultiSuiteDashboard

} = require('./helpers/multi-suite-route');

// ==================================================
// Reporting Portal Regression Section
// ==================================================

test.describe('Reporting Portal Regression Section', () => {

    // ---------- Data Source Identification ----------

    test.beforeEach(async ({ page }, testInfo) => {

        identifyDataSource(

            testInfo,

            DATA_SOURCES.FIXTURE
        );

        // ---------- Independent Multi-Suite Dataset ----------

        await mockUnavailableMultiSuiteDashboard(page);
    });

    // ---------- Shared Dashboard Loading ----------

    async function openDashboard(page, data) {

        await page.route(

            '**/data/dashboard.json',

            route => route.fulfill({

                status: 200,

                contentType: 'application/json',

                body: JSON.stringify(data)
            })
        );

        await page.goto('/');

        // Wait for dashboard loading to complete.

        await expect(

            page.locator('#dashboard-status')

        ).not.toHaveText('Loading');

        // Verify that the application dashboard loaded.

        await expect(

            page.locator('#dashboard-content')

        ).toBeVisible();
    }


    // ==================================================
    // RPD-001: Unavailable Portal Results
    // ==================================================

    test(

        'RPD-001: displays unavailable portal results',

        async ({ page }) => {

            const data = createDashboardData();

            // Simulate a dashboard without Portal results.

            data.reportingSuites = {

                ...data.reportingSuites,

                reportingPortal: null
            };

            await openDashboard(page, data);

            const section = page.locator(

                '#portal-regression-content'
            );

            // Verify the rendering container is unique.

            await expect(section).toHaveCount(1);

            await expect(section).toBeVisible();

            // Verify the unavailable state.

            await expect(section).toContainText(

                'Reporting Portal regression results are unavailable.'
            );
        }
    );


    // ==================================================
    // RPD-002: Independent Portal Metrics
    // ==================================================

    test(

        'RPD-002: displays independent portal metrics',

        async ({ page }) => {

            const data = createDashboardData();

            // Preserve the original application metrics.

            const applicationTotal =
                data.metrics.total;

            const applicationPassed =
                data.metrics.passed;

            // Introduce controlled Portal reporting data.

            data.reportingSuites = {

                ...data.reportingSuites,

                reportingPortal: {

                    schemaVersion: '1.0.0',

                    suiteId: 'reporting-portal',

                    suiteName: 'Reporting Portal',

                    status: 'PASSED',

                    execution: {

                        dataSource: 'FIXTURE',

                        fixtureBased: true,

                        browser: 'chromium',

                        project: 'dashboard-chromium'
                    },

                    availability: {

                        results: true,

                        metrics: true,

                        testDetails: true,

                        dataSource: true
                    },

                    metrics: {

                        total: 10,

                        executed: 10,

                        passed: 10,

                        failed: 0,

                        flaky: 0,

                        skipped: 0,

                        passRate: 100
                    },

                    failedTests: [],

                    flakyTests: [],

                    reports: {

                        html: {

                            available: false,

                            url: null
                        },

                        json: {

                            available: false,

                            url: null
                        }
                    },

                    readyForReportingValidation: true,

                    issues: []
                }
            };

            await openDashboard(page, data);

            const section = page.locator(

                '#portal-regression-content'
            );

            // Verify the rendering container is unique.

            await expect(section).toHaveCount(1);

            await expect(section).toBeVisible();

            // Verify Portal execution metadata.

            await expect(section).toContainText(

                'FIXTURE'
            );

            // Verify Portal execution metrics.

            await expect(section).toContainText(

                '100%'
            );

            // Verify failed test empty-state handling.

            await expect(section).toContainText(

                'No failed dashboard tests found.'
            );

            // Verify original application metrics remain
            // independent of the Portal regression results.

            await expect(

                page.locator('#total-tests')

            ).toHaveText(String(applicationTotal));

            await expect(

                page.locator('#passed-tests')

            ).toHaveText(String(applicationPassed));
        }
    );

});