const {
    test,
    expect
} = require('@playwright/test');

const {
    createDashboardData
} = require('./fixtures/dashboard-data');


// ==================================================
// Shared dashboard loading helper
// ==================================================

async function openDashboard(
    page,
    data = createDashboardData()
) {

    await page.route(
        '**/data/dashboard.json',
        route => route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(data)
        })
    );

    await page.goto('/');

    await expect(
        page.locator('#dashboard-status')
    ).not.toHaveText('Loading');
}


// ==================================================
// Execution metrics
// ==================================================

test.describe('QA Dashboard - Execution Metrics', () => {

    test('displays execution metrics', async ({ page }) => {

        await openDashboard(page);

        await expect(
            page.locator('#total-tests')
        ).toHaveText('100');

        await expect(
            page.locator('#passed-tests')
        ).toHaveText('88');

        await expect(
            page.locator('#failed-tests')
        ).toHaveText('10');

        await expect(
            page.locator('#skipped-tests')
        ).toHaveText('2');

        await expect(
            page.locator('#pass-rate')
        ).toHaveText('88%');
    });

    test('preserves zero values', async ({ page }) => {

        await openDashboard(page);

        await expect(
            page.locator('#flaky-tests')
        ).toHaveText('0');
    });

    test('displays unavailable scores', async ({ page }) => {

        await openDashboard(page);

        await expect(
            page.locator('#test-stability')
        ).toHaveText('N/A');

        await expect(
            page.locator('#test-stability-reason')
        ).toHaveText(
            'Insufficient historical data.'
        );
    });

    test('switches distribution display mode', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#distribution-mode')
            .selectOption('percentage');

        await expect(
            page.locator('#distribution')
        ).toContainText('88.00%');

        await expect(
            page.locator('#distribution')
        ).toContainText('0.00%');
    });

    test('rejects inconsistent distribution counts', async ({ page }) => {

        const data = createDashboardData();

        data.metrics.total = 200;

        await openDashboard(page, data);

        await expect(
            page.locator('#distribution')
        ).toContainText(
            'Test counts do not match'
        );
    });

    test('handles empty execution distribution', async ({ page }) => {

        const data = createDashboardData();

        for (const key of [
            'total',
            'executed',
            'passed',
            'failed',
            'flaky',
            'skipped'
        ]) {
            data.metrics[key] = 0;
        }

        await openDashboard(page, data);

        await expect(
            page.locator('#distribution')
        ).toContainText(
            'No tests were reported.'
        );
    });
});


// ==================================================
// Application and module health
// ==================================================

test.describe('QA Dashboard - Module Health', () => {

    test('filters modules by application', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#application-filter')
            .selectOption('SauceDemo');

        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(2);

        await expect(
            page.locator('#modules')
        ).not.toContainText('Orange HRM');
    });

    test('filters modules by health status', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#health-filter')
            .selectOption('Healthy');

        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(1);

        await expect(
            page.locator('#modules')
        ).toContainText('Authentication');
    });

    test('searches module names', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#module-search')
            .fill('Inventory');

        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(1);

        await expect(
            page.locator('#modules')
        ).toContainText('Inventory');
    });

    test('sorts modules by lowest health', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#module-sort')
            .selectOption('health-asc');

        await expect(
            page.locator('#modules tbody tr').first()
        ).toContainText(
            'Employee Management'
        );
    });

    test('displays no-match state', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#module-search')
            .fill('nonexistent-module');

        await expect(
            page.locator('#modules')
        ).toContainText(
            'No modules match'
        );
    });

    test('resets module filters', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#module-search')
            .fill('Inventory');

        await page
            .locator('#reset-module-filters')
            .click();

        await expect(
            page.locator('#module-search')
        ).toHaveValue('');

        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(3);
    });

    test('switches module chart to risk scores', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#score-mode')
            .selectOption('riskScore');

        await expect(
            page.locator('#module-chart')
        ).toContainText('32 / 100');
    });
});


// ==================================================
// Risk and release governance
// ==================================================

test.describe('QA Dashboard - Risk and Governance', () => {

    test('filters modules by risk level', async ({ page }) => {

        await openDashboard(page);

        await page
            .locator('#risk-level-filter')
            .selectOption('High');

        await expect(
            page.locator('#risks tbody tr')
        ).toHaveCount(1);
    });

    test('preserves distinct release assessments', async ({ page }) => {

        await openDashboard(page);

        const assessment =
            page.locator('#release-assessment');

        await expect(assessment)
            .toContainText('CONDITIONAL GO');

        await expect(assessment)
            .toContainText('FAILED');

        await expect(assessment)
            .toContainText('NO-GO');

        await expect(
            assessment.locator('article')
        ).toHaveCount(4);
    });

    test('displays recommendation reasons and actions', async ({ page }) => {

        await openDashboard(page);

        await expect(
            page.locator('#recommendation-reasons')
        ).toContainText(
            'Minimum pass rate was not achieved.'
        );

        await expect(
            page.locator('#recommendation-actions')
        ).toContainText(
            'Investigate failed tests.'
        );
    });

    test('does not authorize deployment', async ({ page }) => {

        await openDashboard(page);

        await expect(
            page.locator('#deployment-authorization')
        ).toHaveText('Disabled');

        await expect(
            page.locator('#automatic-deployment')
        ).toHaveText('Disabled');
    });

    test('warns about invalid authorization flags', async ({ page }) => {

        const data = createDashboardData();

        data.releaseGovernance
            .deploymentAuthorization = true;

        await openDashboard(page, data);

        await expect(
            page.locator('#governance-warning')
        ).toBeVisible();

        await expect(
            page.locator('#deployment-authorization')
        ).toHaveText('Disabled');
    });
});


// ==================================================
// Availability and recovery
// ==================================================

test.describe('QA Dashboard - Availability', () => {

    test('displays partially available reporting data', async ({ page }) => {

        const data = createDashboardData();

        data.availability.riskAnalysis = false;

        data.riskAnalysis = null;

        data.metrics.moduleRiskScore = null;

        data.metricAvailability.moduleRiskScore = false;

        await openDashboard(page, data);

        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Partially Available');

        await expect(
            page.locator('#module-risk')
        ).toHaveText('N/A');
    });

    test('handles malformed JSON', async ({ page }) => {

        await page.route(
            '**/data/dashboard.json',
            route => route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: '{invalid-json'
            })
        );

        await page.goto('/');

        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Error');

        await expect(
            page.locator('#total-tests')
        ).toHaveText('N/A');
    });

    test('recovers from a failed request', async ({ page }) => {

        let requests = 0;

        await page.route(
            '**/data/dashboard.json',
            route => {

                requests++;

                if (requests === 1) {

                    return route.fulfill({
                        status: 500,
                        body: 'Server error'
                    });
                }

                return route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify(
                        createDashboardData()
                    )
                });
            }
        );

        await page.goto('/');

        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Error');

        await page
            .locator('#reload-dashboard')
            .click();

        await expect(
            page.locator('#dashboard-status')
        ).toHaveText(
            'Reporting Data Available'
        );

        await expect(
            page.locator('#total-tests')
        ).toHaveText('100');
    });

    test('clears previous metrics after refresh failure', async ({ page }) => {

        let requests = 0;

        await page.route(
            '**/data/dashboard.json',
            route => {

                requests++;

                if (requests > 1) {

                    return route.fulfill({
                        status: 500
                    });
                }

                return route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify(
                        createDashboardData()
                    )
                });
            }
        );

        await page.goto('/');

        await expect(
            page.locator('#total-tests')
        ).toHaveText('100');

        await page
            .locator('#reload-dashboard')
            .click();

        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Error');

        await expect(
            page.locator('#total-tests')
        ).toHaveText('N/A');

        await page
            .locator('#module-search')
            .fill('Inventory');

        await expect(
            page.locator('#modules')
        ).toContainText(
            'Reporting data unavailable.'
        );
    });
});


// ==================================================
// Responsive presentation
// ==================================================

test.describe('QA Dashboard - Responsive Layout', () => {

    test('renders dashboard at mobile viewport', async ({ page }) => {

        await page.setViewportSize({
            width: 390,
            height: 844
        });

        await openDashboard(page);

        await expect(
            page.locator('#total-tests')
        ).toBeVisible();

        await expect(
            page.locator('#application-filter')
        ).toBeVisible();

        const horizontalOverflow =
            await page.evaluate(() =>
                document.documentElement.scrollWidth >
                window.innerWidth + 1
            );

        expect(horizontalOverflow).toBe(false);
    });
});