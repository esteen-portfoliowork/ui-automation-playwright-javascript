// Reporting Portal Regression Section Tests

const {

    test,

    expect

} = require('@playwright/test');

test.describe(

    'Reporting Portal Regression Section',

    () => {

        test(

            'RPD-001: displays unavailable portal results',

            async ({ page }) => {

                await page.goto('/');

                await page.evaluate(async () => {

                    const {

                        renderPortalRegression

                    } = await import(

                        '/assets/js/dashboard/portal-regression.js'
                    );

                    renderPortalRegression(

                        document.getElementById(
                            'portal-regression-content'
                        ),

                        null
                    );
                });

                const section = page.locator(

                    '#portal-regression-content'
                );

                await expect(section).toContainText(

                    'Reporting Portal regression results are unavailable.'
                );
            }
        );

        test(

            'RPD-002: displays independent portal metrics',

            async ({ page }, testInfo) => {

                testInfo.annotations.push({

                    type: 'data-source',

                    description: 'FIXTURE'
                });

                await page.goto('/');

                await page.evaluate(async () => {

                    const {

                        renderPortalRegression

                    } = await import(

                        '/assets/js/dashboard/portal-regression.js'
                    );

                    renderPortalRegression(

                        document.getElementById(
                            'portal-regression-content'
                        ),

                        {

                            suiteId: 'reporting-portal',

                            status: 'PASSED',

                            execution: {

                                dataSource: 'FIXTURE',

                                browser: 'chromium'
                            },

                            availability: {

                                metrics: true
                            },

                            metrics: {

                                total: 10,

                                passed: 10,

                                failed: 0,

                                flaky: 0,

                                skipped: 0,

                                passRate: 100
                            },

                            failedTests: []
                        }
                    );
                });

                const section = page.locator(

                    '#portal-regression-content'
                );

                await expect(section).toContainText(

                    'FIXTURE'
                );

                await expect(section).toContainText(

                    '100%'
                );

                await expect(section).toContainText(

                    'No failed dashboard tests found.'
                );
            }
        );
    }
);