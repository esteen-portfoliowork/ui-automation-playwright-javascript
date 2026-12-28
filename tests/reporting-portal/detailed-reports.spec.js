const { test, expect } = require('@playwright/test');
const { identifyDataSource, DATA_SOURCES } = require('./helpers/data-source');

const {

    mockUnavailableMultiSuiteDashboard

} = require('./helpers/multi-suite-route');

const catalog = {
    schemaVersion: '1.0.0', available: true,
    publicationId: 'qa-framework-123-1', repository: 'example/qa-framework',
    runId: '123', runAttempt: '1', commitSha: 'a'.repeat(40),
    executionType: 'RELEASE_TAG', releaseTag: 'v0.8.0',
    generatedAt: '2026-12-18T00:00:02Z', status: 'PASSED',
    reports: ['end-to-end', 'reporting-integration', 'reporting-portal'].map(suiteId => ({
        suiteId, format: suiteId === 'reporting-integration' ? 'NODE_HTML' : 'ALLURE',
        status: 'PASSED', completedAt: '2026-12-18T00:00:01Z',
        total: 10, failed: 0, url: 'reports/' + suiteId + '/index.html'
    }))
};

// ---------- Data Source Identification ----------

test.beforeEach(async ({ page }, testInfo) => {

    identifyDataSource(

        testInfo,

        DATA_SOURCES.FIXTURE
    );

    // ---------- Independent Multi-Suite Dataset ----------

    await mockUnavailableMultiSuiteDashboard(page);
});

test('DRP-001: three distinct report links show release execution identity', async ({ page }) => {
    await page.route('**/data/detailed-reports.json', route => route.fulfill({ json: catalog }));
    await page.goto('/');
    const section = page.locator('#detailed-report-content');
    await expect(section).toContainText('Release v0.8.0');
    await expect(section).toContainText('Run 123, attempt 1');
    const links = section.getByRole('link');
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveAttribute('href', 'reports/end-to-end/index.html');
    await expect(links.nth(1)).toHaveAttribute('href', 'reports/reporting-integration/index.html');
    await expect(links.nth(2)).toHaveAttribute('href', 'reports/reporting-portal/index.html');
    await expect(links.nth(0)).toHaveAttribute('rel', 'noopener noreferrer');
});

test('DRP-002: missing catalog does not render report links', async ({ page }) => {
    await page.route('**/data/detailed-reports.json', route => route.fulfill({ status: 404 }));
    await page.goto('/');
    const section = page.locator('#detailed-report-content');
    await expect(section).toContainText('Official detailed reports are unavailable.');
    await expect(section.getByRole('link')).toHaveCount(0);
});

test('DRP-003: invalid URL is rejected instead of rendering unsafe links', async ({ page }) => {
    const invalid = { ...catalog, reports: [
        { ...catalog.reports[0], url: 'javascript:alert(1)' },
        ...catalog.reports.slice(1)
    ] };
    await page.route('**/data/detailed-reports.json', route => route.fulfill({ json: invalid }));
    await page.goto('/');
    const section = page.locator('#detailed-report-content');
    await expect(section).toContainText('Official detailed reports are unavailable.');
    await expect(section.getByRole('link')).toHaveCount(0);
});

test(

    'DRP-004: displays historical report navigation',

    async ({ page }) => {

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                status: 200,

                contentType: 'application/json',

                body: JSON.stringify({

                    schemaVersion: '1.0.0',

                    entries: [

                        {
                            runId: '100',
                            runAttempt: '1'
                        }
                    ]
                })
            })
        );

        await page.goto('/');

        const link = page.locator(

            '#historical-reports-link'
        );

        await expect(link).toBeVisible();

        await expect(link).toHaveAttribute(

            'href',

            'reports/history/index.html'
        );
    }
);

test(

    'DRP-005: handles unavailable historical reports',

    async ({ page }) => {

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                status: 404,

                body: 'Not Found'
            })
        );

        await page.goto('/');

        await expect(

            page.locator(
                '#historical-reports-link'
            )

        ).toBeHidden();

        await expect(

            page.locator(
                '#historical-reports-unavailable'
            )

        ).toBeVisible();
    }
);

test(

    'DRP-006: handles malformed historical catalogs',

    async ({ page }) => {

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                status: 200,

                contentType: 'application/json',

                body: '{invalid-json'
            })
        );

        await page.goto('/');

        await expect(

            page.locator(
                '#historical-reports-link'
            )

        ).toBeHidden();

        await expect(

            page.locator(
                '#historical-reports-unavailable'
            )

        ).toBeVisible();
    }
);

// ---------- Empty Historical Catalog ----------

test(

    'DRP-007: handles empty historical report catalogs',

    async ({ page }) => {

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                json: {

                    schemaVersion: '1.0.0',

                    entries: []
                }
            })
        );

        await page.goto('/');

        await expect(

            page.locator(
                '#historical-reports-link'
            )

        ).toBeHidden();

        await expect(

            page.locator(
                '#historical-reports-unavailable'
            )

        ).toBeVisible();
    }
);

// ---------- Historical Catalog Schema Validation ----------

test(

    'DRP-008: rejects unsupported historical catalog versions',

    async ({ page }) => {

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                json: {

                    schemaVersion: '99.0.0',

                    entries: [

                        {
                            runId: '100',
                            runAttempt: '1'
                        }
                    ]
                }
            })
        );

        await page.goto('/');

        await expect(

            page.locator(
                '#historical-reports-link'
            )

        ).toBeHidden();

        await expect(

            page.locator(
                '#historical-reports-unavailable'
            )

        ).toBeVisible();
    }
);

// ---------- Independent Detailed Report Availability ----------

test(

    'DRP-009: latest reports remain available when historical reports are unavailable',

    async ({ page }) => {

        await page.route(

            '**/data/detailed-reports.json',

            route => route.fulfill({

                json: catalog
            })
        );

        await page.route(

            '**/reports/history/archive-catalog.json',

            route => route.fulfill({

                status: 404,

                body: 'Not Found'
            })
        );

        await page.goto('/');

        const section = page.locator(

            '#detailed-report-content'
        );

        const links = section.getByRole('link');

        // Latest detailed reports remain available.

        await expect(links).toHaveCount(3);

        await expect(links.nth(0)).toHaveAttribute(

            'href',

            'reports/end-to-end/index.html'
        );

        await expect(links.nth(1)).toHaveAttribute(

            'href',

            'reports/reporting-integration/index.html'
        );

        await expect(links.nth(2)).toHaveAttribute(

            'href',

            'reports/reporting-portal/index.html'
        );

        // Historical reports remain unavailable.

        await expect(

            page.locator(
                '#historical-reports-link'
            )

        ).toBeHidden();

        await expect(

            page.locator(
                '#historical-reports-unavailable'
            )

        ).toBeVisible();
    }
);

// ---------- Failed Test Evidence ----------

test(

    'DRP-010: valid failed test evidence remains visible',

    async ({ page }) => {

        const failedCatalog = {

            ...catalog,

            status: 'FAILED',

            reports: catalog.reports.map(report =>

                report.suiteId === 'reporting-integration'

                    ? {

                        ...report,

                        status: 'FAILED',

                        total: 10,

                        failed: 2

                    }

                    : { ...report }
            )
        };

        await page.route(

            '**/data/detailed-reports.json',

            route => route.fulfill({

                json: failedCatalog
            })
        );

        await page.goto('/');

        const section = page.locator(

            '#detailed-report-content'
        );

        await expect(section).toContainText(

            'FAILED'
        );

        await expect(section).toContainText(

            '2 failed'
        );

        const links = section.getByRole('link');

        await expect(links).toHaveCount(3);

        await expect(links.nth(1)).toHaveAttribute(

            'href',

            'reports/reporting-integration/index.html'
        );
    }
);

// ---------- Missing Test Evidence ----------

test(

    'DRP-011: missing test counts are not displayed as zero',

    async ({ page }) => {

        const invalidCatalog = {

            ...catalog,

            reports: catalog.reports.map(report =>

                report.suiteId === 'reporting-integration'

                    ? {

                        ...report,

                        total: null,

                        failed: null

                    }

                    : { ...report }
            )
        };

        await page.route(

            '**/data/detailed-reports.json',

            route => route.fulfill({

                json: invalidCatalog
            })
        );

        await page.goto('/');

        const section = page.locator(

            '#detailed-report-content'
        );

        await expect(section).toContainText(

            'Official detailed reports are unavailable.'
        );

        await expect(section).not.toContainText(

            '0 tests'
        );

        await expect(

            section.getByRole('link')

        ).toHaveCount(0);
    }
);