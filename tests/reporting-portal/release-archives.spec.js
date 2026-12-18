// Release Archive Portal Regression Tests

const {

    test,

    expect

} = require('@playwright/test');

// ---------- Data Source Identification ----------

const {
    DATA_SOURCES,
    identifyDataSource
} = require('./helpers/data-source');

// ---------- Portal Catalog Fixture ----------

function createCatalog() {

    const suites = [

        'end-to-end',

        'reporting-integration',

        'reporting-portal'
    ].map(suiteId => ({

        suiteId,

        status: 'PASSED',

        metrics: {

            total: 10,

            passed: 10,

            failed: 0,

            flaky:

                suiteId === 'reporting-integration'

                    ? null

                    : 0,

            skipped: 0,

            passRate: 100,

            failureRate: 0,

            flakyRate:

                suiteId === 'reporting-integration'

                    ? null

                    : 0,

            skippedRate: 0,

            durationMs: 10000
        }
    }));

    return {

        schemaVersion: '1.0.0',

        repository: 'owner/repo',

        generatedAt: '2026-12-17T12:00:00Z',

        available: true,

        totalReleases: 2,

        releases: [

            {

                releaseTag: 'v0.8.1',

                commitSha: 'b'.repeat(40),

                runId: '124',

                runAttempt: '1',

                generatedAt: '2026-12-17T01:00:00Z',

                status: 'PASSED',

                suites
            },

            {

                releaseTag: 'v0.8.0',

                commitSha: 'a'.repeat(40),

                runId: '123',

                runAttempt: '1',

                generatedAt: '2026-12-16T01:00:00Z',

                status: 'PASSED',

                suites
            }
        ]
    };
}

async function mockCatalog(page, data) {

    await page.route(

        '**/data/release-archives.json',

        route => route.fulfill({

            status: 200,

            contentType: 'application/json',

            body: JSON.stringify(data)
        })
    );
}

test.describe('Release QA Archives', () => {

    // ---------- Data Source Identification ----------

    test.beforeEach(async ({}, testInfo) => {

        identifyDataSource(
            testInfo,
            DATA_SOURCES.FIXTURE
        );
    });

    test('RAP-001 displays archived release versions', async ({ page }) => {

        await mockCatalog(page, createCatalog());

        await page.goto('/');

        await expect(

            page.locator('#release-archive-selector option')

        ).toHaveCount(2);
    });

    test('RAP-002 displays all three suite results', async ({ page }) => {

        await mockCatalog(page, createCatalog());

        await page.goto('/');

        await expect(

            page.locator('.release-suite-card')

        ).toHaveCount(3);
    });

    test('RAP-003 changes archived release selection', async ({ page }) => {

        await mockCatalog(page, createCatalog());

        await page.goto('/');

        await page.locator(

            '#release-archive-selector'

        ).selectOption('v0.8.0');

        await expect(

            page.locator('#release-archive-content')

        ).toContainText('v0.8.0');

        await expect(

            page.locator('.release-archive-sha')

        ).toContainText('a'.repeat(40));
    });

    test('RAP-004 handles empty release history', async ({ page }) => {

        const data = createCatalog();

        data.releases = [];

        data.totalReleases = 0;

        await mockCatalog(page, data);

        await page.goto('/');

        await expect(

            page.locator('#release-archive-message')

        ).toContainText(

            'No release QA archives have been retained yet.'
        );

        await expect(

            page.locator('#release-archive-controls')

        ).toBeHidden();
    });

    test('RAP-005 handles unavailable archive dataset', async ({ page }) => {

        await page.route(

            '**/data/release-archives.json',

            route => route.fulfill({

                status: 404,

                body: 'Not found'
            })
        );

        await page.goto('/');

        await expect(

            page.locator('#release-archive-message')

        ).toContainText(

            'Release archive data is currently unavailable.'
        );
    });

    test('RAP-006 handles malformed archive dataset', async ({ page }) => {

        await mockCatalog(page, {

            invalid: true
        });

        await page.goto('/');

        await expect(

            page.locator('#release-archive-message')

        ).toContainText(

            'Release archive data is currently unavailable.'
        );
    });

    test('RAP-007 preserves unsupported metric display', async ({ page }) => {

        await mockCatalog(page, createCatalog());

        await page.goto('/');

        const integration = page.locator(

            '.release-suite-card'

        ).filter({

            hasText: 'Reporting Integration'
        });

        await expect(integration).toContainText('N/A');
    });

    test('RAP-008 preserves original workflow link', async ({ page }) => {

        await mockCatalog(page, createCatalog());

        await page.goto('/');

        await expect(

            page.getByRole('link', {

                name: 'View Original Workflow Run'
            })

        ).toHaveAttribute(

            'href',

            'https://github.com/owner/repo/actions/runs/124'
        );
    });
});