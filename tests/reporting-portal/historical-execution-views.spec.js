const { test, expect } = require('@playwright/test');
const { identifyDataSource, DATA_SOURCES } = require('./helpers/data-source');
const { history } = require('./fixtures/historical-executions');
const {
    createSuiteResultViewsFixture
} = require('./fixtures/suite-result-views');

const {
    createDashboardData
} = require('./fixtures/dashboard-data');

test.beforeEach(async ({}, testInfo) => identifyDataSource(testInfo, DATA_SOURCES.FIXTURE));
async function open(page, data = history) {
    await page.route('**/data/historical-executions.json', route => route.fulfill({ json: data }));
    await page.goto('/');
    await expect(page.locator('#history-controls')).toBeVisible();
}
const rows = page => page.locator('#history-table tbody tr');
test(

    'HEP-001: scheduled and release history is displayed',

    async ({ page }) => {

        await open(page);

        await expect(rows(page)).toHaveCount(3);

        // ---------- Release Execution ----------

        const releaseRow = rows(page).first();

        await expect(releaseRow)
            .toHaveAttribute('data-run-id', '102');

        await expect(releaseRow)
            .toHaveAttribute(
                'data-execution-type',
                'RELEASE_TAG'
            );

        await expect(releaseRow)
            .toContainText('v0.8.0');

        await expect(releaseRow)
            .toContainText('PASSED');

        // ---------- Failed Scheduled Execution ----------

        const scheduledRow = rows(page).nth(1);

        await expect(scheduledRow)
            .toHaveAttribute('data-run-id', '101');

        await expect(scheduledRow)
            .toHaveAttribute(
                'data-execution-type',
                'SCHEDULED'
            );

        await expect(scheduledRow)
            .toContainText('FAILED');

        // ---------- Legacy Scheduled Execution ----------

        const legacyRow = rows(page).last();

        await expect(legacyRow)
            .toHaveAttribute('data-run-id', '100');

        await expect(legacyRow)
            .toHaveAttribute(
                'data-execution-type',
                'SCHEDULED'
            );

        await expect(legacyRow)
            .toContainText('PASSED');
    }
);
test('HEP-002: execution type filters scheduled and release rows', async ({ page }) => {
    await open(page);
    await page.locator('#history-type').selectOption('SCHEDULED');
    await expect(rows(page)).toHaveCount(2);
    await expect(page.locator('#history-release')).toBeDisabled();
    await page.locator('#history-type').selectOption('RELEASE_TAG');
    await expect(rows(page)).toHaveCount(1);
});
test('HEP-003: release selector filters version', async ({ page }) => {
    await open(page);
    await page.locator('#history-release').selectOption('v0.8.0');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText('v0.8.0');
});
test('HEP-004: suite selection shows missing legacy data without fabricated zero', async ({ page }) => {
    await open(page);
    await page.locator('#history-suite').selectOption('reporting-portal');
    await expect(rows(page).last()).toContainText('Unavailable');
    await expect(rows(page).last()).toContainText('N/A');
});
test('HEP-005: unsupported Node flaky rate has no misleading meter', async ({ page }) => {
    await open(page);
    await page.locator('#history-suite').selectOption('reporting-integration');
    await page.locator('#history-metric').selectOption('flakyRate');
    await expect(page.locator('#history-chart')).toContainText('No available metrics');
    await expect(page.locator('#history-chart meter')).toHaveCount(0);
});
test(

    'HEP-006: exact suite report link exists only for archived attempts',

    async ({ page }) => {

        await open(page);

        await page.locator('#history-suite')
            .selectOption('reporting-integration');

        // ---------- Release Archive ----------

        await expect(

            rows(page).first().getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveAttribute(

            'href',

            'reports/history/run-102-attempt-1/reporting-integration/index.html'
        );

        // ---------- Scheduled Archive ----------

        await expect(

            rows(page).nth(1).getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveAttribute(

            'href',

            'reports/history/run-101-attempt-1/reporting-integration/index.html'
        );

        // ---------- Unavailable Legacy Archive ----------

        const legacyRow = rows(page).last();

        await expect(legacyRow)
            .toContainText('Detailed archive unavailable');

        await expect(

            legacyRow.getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveCount(0);

        // Reject unexpected historical archive destinations.

        await expect(

            legacyRow.locator('a[href*="reports/history/"]')

        ).toHaveCount(0);

        // ---------- Verify Suite-Specific Navigation ----------

        await page.locator('#history-suite')
            .selectOption('reporting-portal');

        await expect(

            rows(page).first().getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveAttribute(

            'href',

            'reports/history/run-102-attempt-1/reporting-portal/index.html'
        );

        await expect(

            rows(page).nth(1).getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveAttribute(

            'href',

            'reports/history/run-101-attempt-1/reporting-portal/index.html'
        );

        await expect(legacyRow)
            .toContainText('Detailed archive unavailable');

        await expect(

            legacyRow.getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            )

        ).toHaveCount(0);

        await expect(

            legacyRow.locator('a[href*="reports/history/"]')

        ).toHaveCount(0);
    }
);
test(

    'HEP-007: empty dataset is not interpreted as zero tests',

    async ({ page }) => {

        await page.route(

            '**/data/historical-executions.json',

            route => route.fulfill({

                json: {

                    ...history,

                    executions: []
                }
            })
        );

        await page.goto('/');

        await expect(

            page.locator('#history-message')

        ).toContainText('No retained official executions');

        await expect(

            rows(page)

        ).toHaveCount(0);

        // Empty history must not produce fabricated metrics.

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(0);

        // Empty history must not expose archived report links.

        await expect(

            page.locator('#history-table a')

        ).toHaveCount(0);
    }
);
test('HEP-008: missing history affects only its own section', async ({ page }) => {
    await page.route('**/data/historical-executions.json', route => route.fulfill({ status: 404 }));
    await page.goto('/');
    await expect(page.locator('#history-message')).toContainText('currently unavailable');
    await expect(page.locator('#history-controls')).toBeHidden();
    await expect(page.locator('#release-archives')).toBeVisible();
});
test.describe(

    'HEP-009: malformed and unsafe historical data fails closed',

    () => {

        const invalidScenarios = [

            {

                name: 'JavaScript archive URL',

                mutate: data => {

                    data.executions[0].suites[0].reportUrl =
                        'javascript:alert(1)';
                }
            },

            {

                name: 'External archive URL',

                mutate: data => {

                    data.executions[0].suites[0].reportUrl =
                        'https://example.com/invalid-report.html';
                }
            },

            {

                name: 'Path traversal archive URL',

                mutate: data => {

                    data.executions[0].suites[0].reportUrl =
                        '../../private/index.html';
                }
            },

            {

                name: 'Incorrect archived attempt',

                mutate: data => {

                    data.executions[0].suites[0].reportUrl =
                        'reports/history/run-102-attempt-2/end-to-end/index.html';
                }
            },

            {

                name: 'Unsupported schema version',

                mutate: data => {

                    data.schemaVersion = '9.0.0';
                }
            },

            {

                name: 'Invalid execution collection',

                mutate: data => {

                    data.executions = {};
                }
            }

        ];

        for (const scenario of invalidScenarios) {

            test(

                scenario.name,

                async ({ page }) => {

                    const invalid =
                        structuredClone(history);

                    scenario.mutate(invalid);

                    await page.route(

                        '**/data/historical-executions.json',

                        route => route.fulfill({

                            json: invalid
                        })
                    );

                    await page.goto('/');

                    await expect(

                        page.locator('#history-message')

                    ).toContainText(

                        /currently unavailable|could not be loaded/i

                    );

                    await expect(

                        page.locator('#history-controls')

                    ).toBeHidden();

                    await expect(

                        rows(page)

                    ).toHaveCount(0);

                    await expect(

                        page.locator('#history-table a')

                    ).toHaveCount(0);

                    await expect(

                        page.locator('#history-chart meter')

                    ).toHaveCount(0);
                }
            );
        }
    }
);
test('HEP-010: measured zero is charted, not treated as unavailable', async ({ page }) => {
    await open(page);
    await page.locator('#history-metric').selectOption('failureRate');
    await expect(page.locator('#history-chart meter[value="0"]')).toHaveCount(2);
});

// ==================================================
// Independent Reporting Initialization Tests
// ==================================================

test(
    'HEP-011: historical reporting remains functional when application analytics fails',

    async ({ page }) => {

        // Simulate an Application Analytics dataset failure.

        await page.route(

            '**/data/dashboard.json',

            route => route.fulfill({

                status: 500,

                contentType: 'application/json',

                body: JSON.stringify({
                    error: 'Simulated dashboard reporting failure'
                })
            })
        );

        // Load valid historical execution data.

        await open(page);

        // ---------- Verify Application Analytics Failure ----------

        await expect(

            page.locator('#dashboard-state')

        ).toHaveAttribute('data-state', 'error');

        await expect(

            page.locator('#dashboard-content')

        ).toBeHidden();

        // ---------- Verify Historical Reporting Availability ----------

        await expect(

            page.locator('#history-controls')

        ).toBeVisible();

        await expect(

            rows(page)

        ).toHaveCount(3);

        await expect(

            rows(page).first()

        ).toContainText('v0.8.0');

        // ---------- Verify Historical Filter Functionality ----------

        await page.locator('#history-type')
            .selectOption('SCHEDULED');

        await expect(

            rows(page)

        ).toHaveCount(2);

        await page.locator('#history-type')
            .selectOption('RELEASE_TAG');

        await expect(

            rows(page)

        ).toHaveCount(1);

        await expect(

            rows(page).first()

        ).toContainText('v0.8.0');
    }
);

test(

    'HEP-012: latest official suite results remain functional when historical reporting fails',

    async ({ page }) => {

        // ---------- Create Synchronized Official Fixtures ----------

        const fixture =
            createSuiteResultViewsFixture();

        const multiSuiteDashboard =
            fixture.dashboard;

        const suiteResultViews =
            fixture.results;

        // ---------- Synchronize Official Dashboard Contract ----------

        const {
            readMultiSuiteDashboard,
            summarizeSuites
        } = await import(
            '../../site/assets/js/dashboard/multi-suite-contract.js'
        );

        // Use the same aggregation function as the official
        // multi-suite dashboard publication generator.

        const overall = summarizeSuites(
            multiSuiteDashboard.suites
        );

        expect(
            overall,
            'Official suite metrics must produce a valid overall summary'
        ).not.toBeNull();

        // ---------- Verify Expected Overall Fixture Metrics ----------

        expect(overall).toEqual({

            status: 'FAILED',

            total: 12,

            executed: 10,

            passed: 7,

            failed: 2,

            skipped: 1,

            successful: 8,

            playwrightFlaky: 1,

            nodeTodo: 1,

            nodeCancelled: 0,

            passRate: 66.67

        });

        // Replace the overall summary instead of merging
        // additional or outdated fixture properties.

        multiSuiteDashboard.overall = overall;

        // Derive the completion timestamp from the latest
        // completed official suite execution.

        multiSuiteDashboard.completedAt = new Date(

            Math.max(

                ...multiSuiteDashboard.suites.map(

                    suite => Date.parse(suite.completedAt)

                )
            )

        ).toISOString();

        // ---------- Validate Official Frontend Contract ----------

        const validatedDashboard =
            readMultiSuiteDashboard(multiSuiteDashboard);

        console.log(

            'Calculated Overall Metrics:',

            JSON.stringify(overall, null, 2)
        );

        console.log(

            'Official Dashboard Validation:',

            JSON.stringify({

                available: validatedDashboard.available,

                state: validatedDashboard.state,

                availableSuites: validatedDashboard.availableSuites,

                completedAt: validatedDashboard.completedAt,

                overall: validatedDashboard.overall

            }, null, 2)
        );

        expect(
            validatedDashboard.available
        ).toBe(true);

        expect(
            validatedDashboard.availableSuites
        ).toBe(3);

        expect(
            validatedDashboard.overall
        ).not.toBeNull();

        expect(
            validatedDashboard.completedAt
        ).toBe(multiSuiteDashboard.completedAt);

        expect(

            validatedDashboard.state,

            'Synchronized fixture must satisfy the official multi-suite frontend contract'

        ).toBe('COMPLETE');

        // ---------- Validate Regression Fixtures ----------

        expect(

            multiSuiteDashboard,

            'Official multi-suite dashboard fixture must be defined'

        ).toBeDefined();

        expect(
            multiSuiteDashboard.available
        ).toBe(true);

        expect(

            suiteResultViews,

            'Dedicated suite result views fixture must be defined'

        ).toBeDefined();

        expect(
            suiteResultViews.available
        ).toBe(true);

        expect(
            multiSuiteDashboard.suites
        ).toHaveLength(3);

        expect(
            suiteResultViews.suites
        ).toHaveLength(3);

        // ---------- Verify Shared Execution Identity ----------

        const identityFields = [

            'publicationId',

            'repository',

            'runId',

            'runAttempt',

            'commitSha',

            'executionType',

            'releaseTag'
        ];

        for (const field of identityFields) {

            expect(

                suiteResultViews.identity[field],

                `Official fixture identity mismatch: ${field}`

            ).toBe(

                multiSuiteDashboard.execution[field]
            );
        }

        // ---------- Provide Valid Application Analytics ----------

        await page.route(

            '**/data/dashboard.json',

            route => route.fulfill({

                json: createDashboardData()
            })
        );

        // ---------- Simulate Historical Reporting Failure ----------

        await page.route(

            '**/data/historical-executions.json',

            route => route.fulfill({

                status: 500,

                contentType: 'application/json',

                body: JSON.stringify({

                    error:
                        'Simulated historical reporting failure'
                })
            })
        );

        // ---------- Provide Valid Official Dashboard Data ----------

        await page.route(

            '**/data/multi-suite-dashboard.json',

            route => route.fulfill({

                json: multiSuiteDashboard
            })
        );

        // ---------- Provide Valid Dedicated Suite Results ----------

        await page.route(

            '**/data/suite-result-views.json',

            route => route.fulfill({

                json: suiteResultViews
            })
        );

        // ---------- Open QA Reporting Portal ----------

        const [

            dashboardResponse,

            suiteViewsResponse

        ] = await Promise.all([

            page.waitForResponse(response =>

                new URL(response.url()).pathname.endsWith(

                    '/data/multi-suite-dashboard.json'
                )
            ),

            page.waitForResponse(response =>

                new URL(response.url()).pathname.endsWith(

                    '/data/suite-result-views.json'
                )
            ),

            page.goto('/')
        ]);

        expect(
            dashboardResponse.status()
        ).toBe(200);

        expect(
            suiteViewsResponse.status()
        ).toBe(200);

        expect(

            await dashboardResponse.json()

        ).toEqual(multiSuiteDashboard);

        expect(

            await suiteViewsResponse.json()

        ).toEqual(suiteResultViews);

        // ---------- Verify Historical Reporting Failure ----------

        await expect(

            page.locator('#history-message')

        ).toContainText(

            /currently unavailable|could not be loaded/i
        );

        await expect(

            page.locator('#history-controls')

        ).toBeHidden();

        await expect(

            rows(page)

        ).toHaveCount(0);

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(0);

        await expect(

            page.locator('#history-table a')

        ).toHaveCount(0);

        // ---------- Verify Official Multi-Suite Dashboard ----------

        const officialDashboard =
            page.locator('#multi-suite-content');

        await expect(
            officialDashboard
        ).toBeVisible();

        await expect(

            officialDashboard

        ).toHaveAttribute(

            'data-state',

            'complete'
        );

        await expect(

            page.locator('#multi-suite-overall')

        ).toContainText(

            '3 of 3 suite summaries available'
        );

        // ---------- Verify Individual Official Suite Cards ----------

        const suiteIds = [

            'end-to-end',

            'reporting-integration',

            'reporting-portal'
        ];

        for (const suiteId of suiteIds) {

            const card = officialDashboard.locator(

                `.multi-suite-card[data-suite-id="${suiteId}"]`
            );

            await expect(card)
                .toBeVisible();

            await expect(card)
                .not.toContainText(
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

        // ---------- Verify Dedicated Test Suite Results ----------

        const suiteResults =

            page.locator(
                '#suite-result-views-content'
            );

        await expect(
            suiteResults
        ).toBeVisible();

        await expect(

            suiteResults

        ).toHaveAttribute(

            'data-state',

            'complete'
        );

        // ---------- Verify Actual Individual Test Results ----------

        const expectedSuiteCounts = {

            'end-to-end': 5,

            'reporting-integration': 4,

            'reporting-portal': 3
        };

        async function verifyDedicatedSuites() {

            for (const suiteId of suiteIds) {

                const suite = suiteResults.locator(

                    `#suite-${suiteId}`
                );

                await expect(suite)
                    .toBeVisible();

                await expect(suite)
                    .toHaveAttribute(

                        'data-state',

                        'available'
                    );

                await expect(

                    suite.locator(
                        '.suite-result-table tbody tr'
                    )

                ).toHaveCount(

                    expectedSuiteCounts[suiteId]
                );
            }
        }

        await verifyDedicatedSuites();

        // ---------- Verify Suite Filtering Still Works ----------

        const endToEndSuite = suiteResults.locator(

            '#suite-end-to-end'
        );

        const statusFilter = endToEndSuite.getByRole(

            'combobox',

            {
                name: 'Status',
                exact: true
            }
        );

        await statusFilter.selectOption('FAILED');

        await expect(

            endToEndSuite.locator(
                '.suite-result-table tbody tr'
            )

        ).toHaveCount(1);

        await expect(

            endToEndSuite.locator(
                '.suite-result-table tbody tr'
            ).first()

        ).toContainText('SD-002');

        // Restore the original suite filter.

        await statusFilter.selectOption('ALL');

        await expect(

            endToEndSuite.locator(
                '.suite-result-table tbody tr'
            )

        ).toHaveCount(5);

        // ---------- Verify Official Results Refresh Action ----------

        const refreshButton =

            page.locator('#refresh-multi-suite');

        await expect(
            refreshButton
        ).toBeEnabled();

        // Confirm that both official datasets are requested again.

        await Promise.all([

            page.waitForResponse(response =>

                new URL(response.url()).pathname.endsWith(

                    '/data/multi-suite-dashboard.json'

                ) && response.ok()
            ),

            page.waitForResponse(response =>

                new URL(response.url()).pathname.endsWith(

                    '/data/suite-result-views.json'

                ) && response.ok()
            ),

            refreshButton.click()
        ]);

        await expect(
            refreshButton
        ).toBeEnabled();

        // ---------- Verify Official Results After Refresh ----------

        await expect(

            officialDashboard

        ).toHaveAttribute(

            'data-state',

            'complete'
        );

        await expect(

            suiteResults

        ).toHaveAttribute(

            'data-state',

            'complete'
        );

        await verifyDedicatedSuites();

        // ---------- Verify Continued Historical Isolation ----------

        await expect(

            page.locator('#history-message')

        ).toContainText(

            /currently unavailable|could not be loaded/i
        );

        await expect(

            page.locator('#history-controls')

        ).toBeHidden();

        await expect(
            rows(page)
        ).toHaveCount(0);

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(0);

        await expect(

            page.locator('#history-table a')

        ).toHaveCount(0);
    }
);

// ==================================================
// Historical Reporting Responsive Layout
// and Accessibility Tests
// ==================================================

test(
    'HEP-013: historical filters use a single column on mobile',

    async ({ page }) => {

        await page.setViewportSize({

            width: 375,

            height: 812
        });

        await open(page);

        const controls =
            page.locator('#history-controls');

        await expect(controls).toBeVisible();

        const filters = [

            '#history-type',

            '#history-suite',

            '#history-release',

            '#history-metric'
        ];

        const boxes = [];

        for (const selector of filters) {

            const filter =
                page.locator(selector);

            await expect(filter).toBeVisible();

            const box =
                await filter.boundingBox();

            expect(box).not.toBeNull();

            boxes.push(box);
        }

        // All filters must share the same horizontal position
        // and appear vertically below one another.

        for (let index = 1; index < boxes.length; index++) {

            expect(

                Math.abs(boxes[index].x - boxes[0].x)

            ).toBeLessThanOrEqual(2);

            expect(

                boxes[index].y

            ).toBeGreaterThanOrEqual(

                boxes[index - 1].y +
                boxes[index - 1].height
            );
        }
    }
);


test(
    'HEP-014: historical execution table supports horizontal scrolling on mobile',

    async ({ page }) => {

        await page.setViewportSize({

            width: 375,

            height: 812
        });

        await open(page);

        const wrapper =
            page.locator('#history-table');

        await expect(wrapper).toBeVisible();

        await expect(

            wrapper.locator('table')

        ).toBeVisible();

        const dimensions = await wrapper.evaluate(element => ({

            clientWidth: element.clientWidth,

            scrollWidth: element.scrollWidth,

            overflowX:
                getComputedStyle(element).overflowX
        }));

        expect(

            dimensions.scrollWidth

        ).toBeGreaterThan(dimensions.clientWidth);

        expect(

            ['auto', 'scroll']

        ).toContain(dimensions.overflowX);

        // Verify that the table can actually scroll.

        const scrollPosition =
            await wrapper.evaluate(element => {

                element.scrollLeft =
                    element.scrollWidth;

                return element.scrollLeft;
            });

        expect(scrollPosition).toBeGreaterThan(0);
    }
);


test(

    'HEP-015: historical reporting filters are keyboard accessible',

    async ({ page }) => {

        await open(page);

        const executionType =
            page.locator('#history-type');

        const suiteFilter =
            page.locator('#history-suite');

        const releaseFilter =
            page.locator('#history-release');

        const metricFilter =
            page.locator('#history-metric');

        const table =
            page.locator('#history-table');

        // ---------- Verify Enabled Controls ----------

        await expect(executionType).toBeEnabled();

        await expect(suiteFilter).toBeEnabled();

        await expect(releaseFilter).toBeEnabled();

        await expect(metricFilter).toBeEnabled();

        // ---------- Verify Keyboard Navigation ----------

        await executionType.focus();

        await expect(executionType).toBeFocused();

        await page.keyboard.press('Tab');

        await expect(suiteFilter).toBeFocused();

        await page.keyboard.press('Tab');

        await expect(releaseFilter).toBeFocused();

        await page.keyboard.press('Tab');

        await expect(metricFilter).toBeFocused();

        // ---------- Verify Table Accessibility ----------

        await expect(table).toHaveAttribute(

            'tabindex',

            '0'

        );

        await page.keyboard.press('Tab');

        await expect(table).toBeFocused();

        // ---------- Verify Disabled Filter Is Skipped ----------

        await executionType.selectOption('SCHEDULED');

        await expect(releaseFilter).toBeDisabled();

        await executionType.focus();

        await page.keyboard.press('Tab');

        await expect(suiteFilter).toBeFocused();

        await page.keyboard.press('Tab');

        await expect(metricFilter).toBeFocused();
    }
);

test(
    'HEP-016: historical filter controls remain hidden when reporting is unavailable',

    async ({ page }) => {

        await page.route(

            '**/data/historical-executions.json',

            route => route.fulfill({

                status: 404
            })
        );

        await page.goto('/');

        await expect(

            page.locator('#history-message')

        ).toContainText(

            /currently unavailable|could not be loaded/i
        );

        const controls =
            page.locator('#history-controls');

        await expect(controls).toBeHidden();

        // Ensure CSS does not override the hidden attribute.

        await expect(controls).toHaveCSS(

            'display',

            'none'
        );

        expect(

            await controls.evaluate(element => element.hidden)

        ).toBe(true);
    }
);

// ==================================================
// Additional Historical Reporting Regression Tests
// ==================================================

test(

    'HEP-017: historical filters can return to all official executions',

    async ({ page }) => {

        await open(page);

        const type =
            page.locator('#history-type');

        const release =
            page.locator('#history-release');

        await type.selectOption('RELEASE_TAG');

        await release.selectOption('v0.8.0');

        await expect(rows(page)).toHaveCount(1);

        // Clear the release selection.

        await release.selectOption('ALL');

        // Return to all official executions.

        await type.selectOption('ALL');

        await expect(rows(page)).toHaveCount(3);

        await expect(

            rows(page).first()

        ).toContainText('v0.8.0');

        await expect(

            rows(page).nth(1)

        ).toContainText('FAILED');
    }
);

test(

    'HEP-018: all supported historical test suites can be selected',

    async ({ page }) => {

        await open(page);

        const suiteFilter =
            page.locator('#history-suite');

        const suites = [

            'end-to-end',

            'reporting-integration',

            'reporting-portal'

        ];

        for (const suiteId of suites) {

            await suiteFilter.selectOption(suiteId);

            await expect(suiteFilter).toHaveValue(suiteId);

            await expect(rows(page)).toHaveCount(3);

            await expect(

                rows(page).first().getByRole(

                    'link',

                    { name: 'Archived report' }

                )

            ).toHaveAttribute(

                'href',

                `reports/history/run-102-attempt-1/${suiteId}/index.html`

            );
        }
    }
);

test(

    'HEP-019: valid unavailable historical dataset does not fabricate results',

    async ({ page }) => {

        await page.route(

            '**/data/historical-executions.json',

            route => route.fulfill({

                json: {

                    schemaVersion: '1.0.0',

                    available: false,

                    execution: null,

                    historyUpdatedAt: null,

                    executions: []
                }
            })
        );

        await page.goto('/');

        await expect(

            page.locator('#history-message')

        ).toContainText(/unavailable/i);

        await expect(

            page.locator('#history-controls')

        ).toBeHidden();

        await expect(

            rows(page)

        ).toHaveCount(0);

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(0);

        await expect(

            page.locator('#history-table a')

        ).toHaveCount(0);
    }
);

test(

    'HEP-020: malformed historical JSON is handled safely',

    async ({ page }) => {

        await page.route(

            '**/data/historical-executions.json',

            route => route.fulfill({

                status: 200,

                contentType: 'application/json',

                body: '{ invalid historical JSON'
            })
        );

        await page.goto('/');

        await expect(

            page.locator('#history-message')

        ).toContainText(

            /currently unavailable|could not be loaded/i

        );

        await expect(

            page.locator('#history-controls')

        ).toBeHidden();

        await expect(

            rows(page)

        ).toHaveCount(0);

        await expect(

            page.locator('#history-table a')

        ).toHaveCount(0);

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(0);
    }
);

test(

    'HEP-021: archived historical suite report can be opened',

    async ({ page, context }) => {

        const archivePath =

            'reports/history/run-102-attempt-1/reporting-integration/index.html';

        // ---------- Synthetic Archive Destination ----------

        await context.route(

            `**/${archivePath}`,

            route => route.fulfill({

                status: 200,

                contentType: 'text/html; charset=utf-8',

                body: `
                    <!DOCTYPE html>
                    <html lang="en">
                        <head>
                            <meta charset="UTF-8">
                            <title>Archived Integration Report</title>
                        </head>
                        <body>
                            <h1>Archived Integration Report</h1>

                            <p
                                id="archive-identity"
                                data-run-id="102"
                                data-run-attempt="1"
                                data-suite-id="reporting-integration"
                            >
                                Run 102 - Attempt 1
                            </p>
                        </body>
                    </html>
                `
            })
        );

        // ---------- Open Historical Reporting ----------

        await open(page);

        await page.locator('#history-suite')
            .selectOption('reporting-integration');

        const link = rows(page)

            .first()

            .getByRole(

                'link',

                {
                    name: 'Archived report',
                    exact: true
                }
            );

        await expect(link).toHaveAttribute(

            'href',

            archivePath
        );

        // ---------- Open Archived Report ----------

        const target =
            await link.getAttribute('target');

        let reportPage;

        if (target === '_blank') {

            [reportPage] = await Promise.all([

                page.waitForEvent('popup'),

                link.click()
            ]);

        } else {

            await link.click();

            reportPage = page;
        }

        // ---------- Verify Archive Navigation ----------

        await expect(reportPage).toHaveURL(

            url => url.pathname.endsWith(

                `/${archivePath}`
            )
        );

        await expect(reportPage)
            .toHaveTitle('Archived Integration Report');

        await expect(

            reportPage.getByRole(

                'heading',

                {
                    name: 'Archived Integration Report'
                }
            )

        ).toBeVisible();

        // ---------- Verify Exact Archive Identity ----------

        const archiveIdentity =

            reportPage.locator('#archive-identity');

        await expect(archiveIdentity)
            .toBeVisible();

        await expect(archiveIdentity)
            .toHaveText('Run 102 - Attempt 1');

        await expect(archiveIdentity)
            .toHaveAttribute('data-run-id', '102');

        await expect(archiveIdentity)
            .toHaveAttribute('data-run-attempt', '1');

        await expect(archiveIdentity)
            .toHaveAttribute(
                'data-suite-id',
                'reporting-integration'
            );

        // ---------- Close Archived Report ----------

        if (reportPage !== page) {

            await reportPage.close();
        }
    }
);

test(

    'HEP-022: historical chart is limited to 30 matching executions',

    async ({ page }) => {

        const expanded = structuredClone(history);

        const template = history.executions[0];

        expanded.executions = Array.from(

            { length: 35 },

            (_, index) => {

                const record =
                    structuredClone(template);

                const runId =
                    String(500 - index);

                record.runId = runId;

                record.runAttempt = '1';

                record.publicationId =
                    `repo-${runId}-1`;

                record.executionType = 'SCHEDULED';

                record.releaseTag = null;

                record.generatedAt = new Date(

                    Date.UTC(2026, 11, 24) -

                    index * 86400000

                ).toISOString();

                for (const suite of record.suites) {

                    suite.reportUrl = null;
                }

                return record;
            }
        );

        const latest = expanded.executions[0];

        expanded.execution = {

            repository: latest.repository,

            publicationId: latest.publicationId,

            runId: latest.runId,

            runAttempt: latest.runAttempt,

            commitSha: latest.commitSha,

            executionType: latest.executionType,

            releaseTag: latest.releaseTag
        };

        await open(page, expanded);

        await page.locator('#history-suite')
            .selectOption('end-to-end');

        await page.locator('#history-metric')
            .selectOption('failureRate');

        // The historical table retains all matching records.

        await expect(

            rows(page)

        ).toHaveCount(35);

        // The chart displays only the latest 30 records.

        await expect(

            page.locator('#history-chart meter')

        ).toHaveCount(30);
    }
);