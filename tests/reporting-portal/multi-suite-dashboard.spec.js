const { test, expect } = require('@playwright/test');

const { identifyDataSource, DATA_SOURCES } = require('./helpers/data-source');

const { createDashboardData } = require('./fixtures/dashboard-data');

const { createMultiSuiteData } = require('./fixtures/multi-suite-dashboard');

// ---------- Test Setup ----------

test.beforeEach(async ({ page }, testInfo) => {

    identifyDataSource(testInfo, DATA_SOURCES.FIXTURE);

    await page.route(
        '**/data/dashboard.json',
        route => route.fulfill({
            json: createDashboardData()
        })
    );
});

// ---------- Test Helpers ----------

async function open(page, data = createMultiSuiteData()) {

    await page.route(
        '**/data/multi-suite-dashboard.json',
        route => route.fulfill({
            json: data
        })
    );

    await page.goto('/');

    return page.locator('#multi-suite-content');
}

function suite(page, id) {

    return page.locator(

        `#multi-suite-content .multi-suite-card[data-suite-id="${id}"]`

    );
}

test('MSP-001: overall summary displays weighted pass rate and failed status', async ({ page }) => {
    const content = await open(page);
    await expect(content).toHaveAttribute('data-state', 'complete');
    const overall = page.locator('#multi-suite-overall');
    await expect(overall).toContainText('3 of 3 suite summaries available');
    await expect(overall).toContainText('FAILED');
    await expect(overall).toContainText('88.57%');
    await expect(overall.locator('dd').filter({ hasText: /^35$/ })).toHaveCount(1);
});

test('MSP-002: independent suites show correct runner, status and rate', async ({ page }) => {
    await open(page);
    await expect(suite(page, 'end-to-end')).toContainText('80.00%');
    await expect(suite(page, 'end-to-end')).toContainText('FAILED');
    await expect(suite(page, 'reporting-integration')).toContainText('60.00%');
    await expect(suite(page, 'reporting-integration')).toContainText('node:test');
    await expect(suite(page, 'reporting-integration')).not.toContainText('Flaky');
    await expect(suite(page, 'reporting-portal')).toContainText('100.00%');
    await expect(suite(page, 'reporting-portal')).toContainText('PASSED');
    await expect(suite(page, 'reporting-portal')).not.toContainText('Todo');
});

test('MSP-003: release type, version, completion date and attempt are displayed', async ({ page }) => {
    const content = await open(page, createMultiSuiteData({ release: true }));
    await expect(content).toContainText('Release-tag execution');
    await expect(content).toContainText('Release version');
    await expect(content).toContainText('v0.8.0');
    await expect(content).toContainText('2026-12-20 01:00:10 UTC');
    await expect(content).toContainText('Run 123 · Attempt 2');
});

test('MSP-004: scheduled execution identifies reachable stable release tag', async ({ page }) => {
    const content = await open(page);
    await expect(content).toContainText('Scheduled execution');
    await expect(content).toContainText('Latest reachable stable tag');
    await expect(content).toContainText('v0.7.1');
});

test('MSP-005: missing suite does not fabricate aggregate or zero metrics', async ({ page }) => {
    const data = createMultiSuiteData();
    data.suites.pop();
    const content = await open(page, data);
    await expect(content).toHaveAttribute('data-state', 'partial');
    await expect(page.locator('#multi-suite-overall')).toContainText('2 of 3 suite summaries available');
    await expect(page.locator('#multi-suite-overall')).toContainText('Overall execution metrics unavailable');
    await expect(page.locator('#multi-suite-overall')).not.toContainText('88.57%');
    await expect(suite(page, 'reporting-portal')).toContainText('Suite results unavailable.');
    await expect(suite(page, 'reporting-portal').locator('dd')).toHaveCount(0);
    await expect(suite(page, 'end-to-end')).toContainText('80.00%');
});

test('MSP-006: absent dataset does not hide existing application analytics', async ({ page }) => {
    await page.route('**/data/multi-suite-dashboard.json', route => route.fulfill({ status: 404 }));
    await page.goto('/');
    await expect(page.locator('#multi-suite-content')).toHaveAttribute('data-state', 'unavailable');
    await expect(page.locator('#multi-suite-content')).toContainText('Official multi-suite reporting data is unavailable.');
    await expect(page.locator('#dashboard-content')).toBeVisible();
    await expect(page.locator('#applications')).toContainText('SauceDemo');
    await expect(page.locator('#total-tests')).toHaveText('100');
});

test('MSP-007: malformed dataset renders unavailable without browser error', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    await page.route('**/data/multi-suite-dashboard.json', route => route.fulfill({
        status: 200, contentType: 'application/json', body: '{invalid'
    }));
    await page.goto('/');
    await expect(page.locator('#multi-suite-content')).toHaveAttribute('data-state', 'unavailable');
    expect(errors).toEqual([]);
});

test('MSP-008: refresh clears stale official values if request fails', async ({ page }) => {
    let available = true;
    await page.route('**/data/multi-suite-dashboard.json', route =>
        available ? route.fulfill({ json: createMultiSuiteData() }) : route.fulfill({ status: 503 }));
    await page.goto('/');
    const content = page.locator('#multi-suite-content');
    await expect(content).toHaveAttribute('data-state', 'complete');
    available = false;
    await page.getByRole('button', { name: 'Refresh official results' }).click();
    await expect(content).toHaveAttribute('data-state', 'unavailable');
    await expect(content).not.toContainText('88.57%');
    await expect(page.locator('#applications')).toContainText('SauceDemo');
});

test('MSP-009: suite card cannot show counts from another execution', async ({ page }) => {
    const data = createMultiSuiteData();
    data.suites[1].execution.runAttempt = '1';
    const content = await open(page, data);
    await expect(content).toHaveAttribute('data-state', 'partial');
    await expect(suite(page, 'reporting-integration')).toContainText('Suite results unavailable.');
    await expect(suite(page, 'reporting-integration')).not.toContainText('60.00%');
});

test('MSP-010: application analytics and unified totals remain separate', async ({ page }) => {
    await open(page);
    await expect(page.locator('#multi-suite-overall')).toContainText('88.57%');
    await expect(page.locator('#total-tests')).toHaveText('100');
    await expect(page.locator('#applications')).toContainText('SauceDemo');
    await expect(page.locator('#application-health')).toBeVisible();
});

test('MSP-011: official suite results stay visible when legacy analytics fails', async ({ page }) => {
    await page.route('**/data/dashboard.json', route => route.fulfill({ status: 404 }));
    const content = await open(page);
    await expect(content).toHaveAttribute('data-state', 'complete');
    await expect(page.locator('#multi-suite-overall')).toContainText('88.57%');
    await expect(page.locator('#dashboard-content')).toBeHidden();
});

test('MSP-012: scheduled version unavailable is not fabricated', async ({ page }) => {
    const data = createMultiSuiteData();
    data.version = { value: null, source: 'UNAVAILABLE' };
    const content = await open(page, data);
    await expect(content).toHaveAttribute('data-state', 'complete');
    await expect(content).toContainText('Latest reachable stable tag');
    await expect(content.locator('dd').filter({ hasText: /^N\/A$/ })).toHaveCount(1);
});

// ---------- Dedicated Suite Result Navigation ----------

test('MSP-013: End-to-End card links to dedicated results', async ({ page }) => {

    await open(page);

    const link = suite(page, 'end-to-end').getByRole('link', {

        name: /View Test Results/
    });

    await expect(link).toBeVisible();

    await expect(link).toHaveAttribute(

        'href',

        '#suite-end-to-end'
    );
});

test('MSP-014: Reporting Integration card links to dedicated results', async ({ page }) => {

    await open(page);

    const link = suite(page, 'reporting-integration').getByRole('link', {

        name: /View Test Results/
    });

    await expect(link).toBeVisible();

    await expect(link).toHaveAttribute(

        'href',

        '#suite-reporting-integration'
    );
});

test('MSP-015: Reporting Portal card links to dedicated results', async ({ page }) => {

    await open(page);

    const link = suite(page, 'reporting-portal').getByRole('link', {

        name: /View Test Results/
    });

    await expect(link).toBeVisible();

    await expect(link).toHaveAttribute(

        'href',

        '#suite-reporting-portal'
    );
});

test('MSP-016: unavailable suite cards retain dedicated navigation', async ({ page }) => {

    await page.route(

        '**/data/multi-suite-dashboard.json',

        route => route.fulfill({

            status: 404,

            contentType: 'application/json',

            body: '{}'
        })
    );

    await page.goto('/');

    const cards = page.locator(

        '#multi-suite-content .multi-suite-card'
    );

    await expect(cards).toHaveCount(3);

    for (const suiteId of [

        'end-to-end',

        'reporting-integration',

        'reporting-portal'
    ]) {

        const card = suite(page, suiteId);

        await expect(card).toContainText(

            'Suite results unavailable.'
        );

        await expect(

            card.getByRole('link', {

                name: /View Test Results/
            })

        ).toHaveAttribute(

            'href',

            `#suite-${suiteId}`
        );
    }
});