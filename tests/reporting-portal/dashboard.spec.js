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
// Reporting Portal Data Source and Dashboard Debugging
// ==================================================

test.beforeEach(async ({ page }, testInfo) => {

    // ---------- Reporting Portal Data Source ----------

    // Identify this test as fixture-based.
    // Identify the controlled dashboard data source.
    identifyDataSource(
        testInfo,
        DATA_SOURCES.FIXTURE
    );

    // ---------- Independent Multi-Suite Dataset ----------

    await mockUnavailableMultiSuiteDashboard(page);

    // ---------- Dashboard Debugging ----------

    // Capture uncaught JavaScript errors.
    page.on('pageerror', error => {
        console.error(
            '[BROWSER ERROR]',
            error.stack || error.message
        );
    });

    // Capture browser console errors.
    page.on('console', message => {

        if (message.type() === 'error') {
            console.error(
                '[CONSOLE ERROR]',
                message.text()
            );
        }

    });

    // Capture failed network requests.
    page.on('requestfailed', request => {

        console.error(
            '[REQUEST FAILED]',
            request.url(),
            request.failure()?.errorText
        );

    });

});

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

        // Simulate a malformed reporting dataset.
        await page.route(
            '**/data/dashboard.json',
            async route => {

                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: '{ invalid json'
                });

            }
        );

        // Open the reporting portal.
        await page.goto('/');

        // Verify the dashboard enters the error state.
        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Dashboard Error');

        // Verify an error explanation is displayed.
        await expect(
            page.locator('#dashboard-message')
        ).toBeVisible();

        // Verify reporting content is hidden.
        await expect(
            page.locator('#dashboard-content')
        ).toBeHidden();

        // Verify unavailable metrics are not displayed
        // as valid execution results.
        await expect(
            page.locator('#total-tests')
        ).toHaveText('N/A');

        // Verify the retry action is available.
        await expect(
            page.locator('#dashboard-retry')
        ).toBeVisible();

        await expect(
            page.locator('#dashboard-retry')
        ).toBeEnabled();

        // Verify the loading indicator is removed.
        await expect(
            page.locator('#dashboard-loading')
        ).toBeHidden();

    });

    test('recovers from a failed request', async ({ page }) => {

        const data = createDashboardData();

        let requests = 0;

        // First request fails.
        // Second request returns valid reporting data.
        await page.route(
            '**/data/dashboard.json',
            route => {

                requests++;

                if (requests === 1) {

                    return route.fulfill({
                        status: 500
                    });

                }

                return route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify(data)
                });

            }
        );

        // Open the dashboard.
        await page.goto('/');

        // Verify the initial error state.
        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Dashboard Error');

        // Verify reporting content is hidden.
        await expect(
            page.locator('#dashboard-content')
        ).toBeHidden();

        // Verify retry functionality is available.
        const retryButton = page.locator('#dashboard-retry');

        await expect(retryButton).toBeVisible();

        await expect(retryButton).toBeEnabled();

        // Retry the failed request.
        await retryButton.click();

        // Verify reporting content is restored.
        await expect(
            page.locator('#dashboard-content')
        ).toBeVisible();

        // Verify execution metrics are restored.
        await expect(
            page.locator('#total-tests')
        ).toHaveText('100');

        await expect(
            page.locator('#passed-tests')
        ).toHaveText('88');

        // Verify loading has completed.
        await expect(
            page.locator('#dashboard-loading')
        ).toBeHidden();

        // Verify the error state has been resolved.
        await expect(
            page.locator('#dashboard-status')
        ).not.toHaveText('Dashboard Error');

        // Verify the retry button is hidden.
        await expect(retryButton).toBeHidden();

        // Verify exactly two requests occurred.
        expect(requests).toBe(2);

    });

    test('clears previous metrics after refresh failure', async ({ page }) => {

        const data = createDashboardData();

        let requests = 0;

        // Initial request succeeds.
        // Subsequent refresh request fails.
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
                    body: JSON.stringify(data)
                });

            }
        );

        // Open the dashboard.
        await page.goto('/');

        // Verify initial reporting content is visible.
        await expect(
            page.locator('#dashboard-content')
        ).toBeVisible();

        // Verify original metrics were loaded.
        await expect(
            page.locator('#total-tests')
        ).toHaveText('100');

        await expect(
            page.locator('#passed-tests')
        ).toHaveText('88');

        await expect(
            page.locator('#failed-tests')
        ).toHaveText('10');

        // Verify original module data exists.
        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(3);

        // Verify original release assessments exist.
        await expect(
            page.locator('#release-assessment article')
        ).toHaveCount(4);

        // Verify refresh action is available.
        const refreshButton =
            page.locator('#reload-dashboard');

        await expect(refreshButton).toBeVisible();

        await expect(refreshButton).toBeEnabled();

        // Trigger a failed refresh.
        await refreshButton.click();

        // Verify the updated error status.
        await expect(
            page.locator('#dashboard-status')
        ).toHaveText('Dashboard Error');

        // Verify previous reporting content is hidden.
        await expect(
            page.locator('#dashboard-content')
        ).toBeHidden();

        // Verify previous execution metrics are cleared.
        await expect(
            page.locator('#total-tests')
        ).toHaveText('N/A');

        await expect(
            page.locator('#passed-tests')
        ).toHaveText('N/A');

        await expect(
            page.locator('#failed-tests')
        ).toHaveText('N/A');

        await expect(
            page.locator('#pass-rate')
        ).toHaveText('N/A');

        // Verify previous module data is cleared.
        await expect(
            page.locator('#modules tbody tr')
        ).toHaveCount(0);

        // Verify previous risk data is cleared.
        await expect(
            page.locator('#risks tbody tr')
        ).toHaveCount(0);

        // Verify previous release assessments are cleared.
        await expect(
            page.locator('#release-assessment article')
        ).toHaveCount(0);

        // Verify module search is not accessible
        // while reporting content is hidden.
        await expect(
            page.locator('#module-search')
        ).toBeHidden();

        // Verify refresh action is hidden.
        await expect(refreshButton).toBeHidden();

        // Verify retry functionality is available.
        await expect(
            page.locator('#dashboard-retry')
        ).toBeVisible();

        await expect(
            page.locator('#dashboard-retry')
        ).toBeEnabled();

        // Verify loading has completed.
        await expect(
            page.locator('#dashboard-loading')
        ).toBeHidden();

        // Verify exactly two reporting requests occurred.
        expect(requests).toBe(2);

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