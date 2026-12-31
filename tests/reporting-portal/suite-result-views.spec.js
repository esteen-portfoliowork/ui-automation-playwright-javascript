// Dedicated Test Suite Result Views Regression Tests

const {
    test,
    expect
} = require('@playwright/test');

const {
    identifyDataSource,
    DATA_SOURCES
} = require('./helpers/data-source');

const {
    createDashboardData
} = require('./fixtures/dashboard-data');

const {
    createSuiteResultViewsFixture
} = require('./fixtures/suite-result-views');

// ==================================================
// 1. Test Setup
// ==================================================

test.beforeEach(async ({ page }, testInfo) => {

    identifyDataSource(
        testInfo,
        DATA_SOURCES.FIXTURE
    );

    await page.route(

        '**/data/dashboard.json',

        route => route.fulfill({

            json: createDashboardData()
        })
    );
});

// ==================================================
// 2. Test Helpers
// ==================================================

const SUITE_IDS = [

    'end-to-end',

    'reporting-integration',

    'reporting-portal'
];

function content(page) {

    return page.locator(
        '#suite-result-views-content'
    );
}

function suiteView(page, suiteId = 'end-to-end') {

    return content(page).locator(
        `#suite-${suiteId}`
    );
}

function rows(page, suiteId = 'end-to-end') {

    return suiteView(page, suiteId).locator(
        '.suite-result-table tbody tr'
    );
}

function search(page, suiteId = 'end-to-end') {

    return suiteView(page, suiteId).getByRole(

        'searchbox',

        { name: 'Search test results' }
    );
}

function statusFilter(page, suiteId = 'end-to-end') {

    return suiteView(page, suiteId).getByRole(

        'combobox',

        { name: 'Status', exact: true }
    );
}

function moduleFilter(page, suiteId = 'end-to-end') {

    return suiteView(page, suiteId).getByRole(

        'combobox',

        { name: 'Module', exact: true }
    );
}

function refreshButton(page) {

    return page.locator(
        '#refresh-multi-suite'
    );
}

async function mockDashboard(page, dashboard) {

    await page.route(

        '**/data/multi-suite-dashboard.json',

        route => route.fulfill({

            json: dashboard
        })
    );
}

async function open(
    page,
    fixture = createSuiteResultViewsFixture(),
    expectedState = 'complete'
) {

    await mockDashboard(
        page,
        fixture.dashboard
    );

    await page.route(

        '**/data/suite-result-views.json',

        route => route.fulfill({

            json: fixture.results
        })
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        expectedState
    );

    return content(page);
}

function createRequestGate() {

    let release;

    const promise = new Promise(resolve => {

        release = resolve;
    });

    return {

        promise,

        release
    };
}

// ==================================================
// 3. Dedicated Suite Views
// ==================================================

test('SVP-001: displays dedicated End-to-End results', async ({ page }) => {

    await open(page);

    const view = suiteView(page, 'end-to-end');

    await expect(view).toBeVisible();

    await expect(view).toHaveAttribute(
        'data-state',
        'available'
    );

    await expect(view.getByRole('heading', {

        name: 'End-to-End Results'

    })).toBeVisible();

    await expect(view).toContainText(
        'Runner: playwright'
    );

    await expect(rows(page)).toHaveCount(5);
});

test('SVP-002: displays dedicated Reporting Integration results', async ({ page }) => {

    await open(page);

    const view = suiteView(
        page,
        'reporting-integration'
    );

    await expect(view).toBeVisible();

    await expect(view).toHaveAttribute(
        'data-state',
        'available'
    );

    await expect(view).toContainText(
        'Runner: node:test'
    );

    await expect(
        rows(page, 'reporting-integration')
    ).toHaveCount(4);
});

test('SVP-003: displays dedicated Reporting Portal results', async ({ page }) => {

    await open(page);

    const view = suiteView(
        page,
        'reporting-portal'
    );

    await expect(view).toBeVisible();

    await expect(view).toHaveAttribute(
        'data-state',
        'available'
    );

    await expect(view).toContainText(
        'Execution status: PASSED'
    );

    await expect(
        rows(page, 'reporting-portal')
    ).toHaveCount(3);
});

test('SVP-004: individual failed test can be reviewed', async ({ page }) => {

    await open(page);

    const failed = suiteView(page).locator(

        'tr[data-test-status="FAILED"]'
    );

    await expect(failed).toHaveCount(1);

    await expect(failed).toContainText('SD-002');

    await expect(failed).toContainText(

        'Test failure — review detailed report'
    );

    await expect(failed).toContainText('2.10 s');
});

// ==================================================
// 4. Suite-Specific Filtering
// ==================================================

test('SVP-005: filters individual tests by status', async ({ page }) => {

    await open(page);

    await statusFilter(page).selectOption(
        'FAILED'
    );

    await expect(rows(page)).toHaveCount(1);

    await expect(rows(page).first()).toHaveAttribute(

        'data-test-status',

        'FAILED'
    );

    await expect(
        suiteView(page).locator('.suite-result-count')
    ).toHaveText('1 of 5 tests');
});

test('SVP-006: searches individual tests by test ID', async ({ page }) => {

    await open(page);

    await search(page).fill('sd-001');

    await expect(rows(page)).toHaveCount(1);

    await expect(rows(page).first()).toContainText(
        'SD-001'
    );
});

test('SVP-007: filters individual tests by module', async ({ page }) => {

    await open(page);

    await moduleFilter(page).selectOption(
        'Inventory'
    );

    await expect(rows(page)).toHaveCount(2);

    for (const row of await rows(page).all()) {

        await expect(row).toContainText('Inventory');
    }
});

test('SVP-008: reset filters restores all suite results', async ({ page }) => {

    await open(page);

    await search(page).fill('SD-002');

    await statusFilter(page).selectOption('FAILED');

    await moduleFilter(page).selectOption(
        'Authentication'
    );

    await expect(rows(page)).toHaveCount(1);

    await suiteView(page).getByRole('button', {

        name: 'Reset filters'

    }).click();

    await expect(search(page)).toHaveValue('');

    await expect(statusFilter(page)).toHaveValue(
        'ALL'
    );

    await expect(moduleFilter(page)).toHaveValue(
        'ALL'
    );

    await expect(rows(page)).toHaveCount(5);
});

test('SVP-009: suite filters operate independently', async ({ page }) => {

    await open(page);

    await statusFilter(page).selectOption(
        'FAILED'
    );

    await expect(rows(page)).toHaveCount(1);

    await expect(
        rows(page, 'reporting-integration')
    ).toHaveCount(4);

    await expect(
        rows(page, 'reporting-portal')
    ).toHaveCount(3);

    await expect(

        statusFilter(
            page,
            'reporting-integration'
        )

    ).toHaveValue('ALL');
});

test('SVP-010: displays no matching results message', async ({ page }) => {

    await open(page);

    await search(page).fill('UNKNOWN-999');

    await expect(rows(page)).toHaveCount(0);

    await expect(

        suiteView(page).getByText(

            'No matching test results.',

            { exact: true }
        )

    ).toBeVisible();

    await expect(

        suiteView(page).locator(
            '.suite-result-count'
        )

    ).toHaveText('0 of 5 tests');
});

// ==================================================
// 5. Detailed Reports and Evidence
// ==================================================

test('SVP-011: Playwright suites link to Allure detailed reports', async ({ page }) => {

    await open(page);

    for (const suiteId of [

        'end-to-end',

        'reporting-portal'
    ]) {

        const link = suiteView(page, suiteId)
            .getByRole('link', {

                name: 'View Allure Detailed Report'
            });

        await expect(link).toBeVisible();

        await expect(link).toHaveAttribute(

            'href',

            `reports/${suiteId}/index.html`
        );

        await expect(link).toHaveAttribute(
            'target',
            '_blank'
        );

        await expect(link).toHaveAttribute(
            'rel',
            'noopener noreferrer'
        );
    }
});

test('SVP-012: Integration suite links to Node.js HTML report', async ({ page }) => {

    await open(page);

    const link = suiteView(

        page,

        'reporting-integration'

    ).getByRole('link', {

        name: 'View Node.js HTML Report'
    });

    await expect(link).toBeVisible();

    await expect(link).toHaveAttribute(

        'href',

        'reports/reporting-integration/index.html'
    );

    await expect(link).toHaveAttribute(
        'rel',
        'noopener noreferrer'
    );
});

// ==================================================
// 6. Data Availability and Integrity
// ==================================================

test('SVP-013: missing suite produces partial availability', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    fixture.results.suites.pop();

    await open(page, fixture, 'partial');

    await expect(

        suiteView(page, 'reporting-portal')

    ).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(

        suiteView(page, 'reporting-portal')

    ).toContainText(

        'Individual test results unavailable.'
    );

    await expect(rows(page)).toHaveCount(5);
});

test('SVP-014: unavailable dataset preserves all suite sections', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    fixture.results.available = false;

    await open(page, fixture, 'unavailable');

    for (const suiteId of SUITE_IDS) {

        const view = suiteView(page, suiteId);

        await expect(view).toBeVisible();

        await expect(view).toHaveAttribute(
            'data-state',
            'unavailable'
        );

        await expect(view.locator('table'))
            .toHaveCount(0);
    }
});

test('SVP-015: mismatched publication identity is rejected', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    fixture.results.identity.runAttempt =

        String(

            Number(
                fixture.results.identity.runAttempt
            ) + 1
        );

    await open(page, fixture, 'unavailable');

    await expect(
        content(page).locator('tbody tr')
    ).toHaveCount(0);
});

test('SVP-016: displays accurate individual execution metrics', async ({ page }) => {

    await open(page);

    const metrics = suiteView(page).locator(
        '.suite-view-metric'
    );

    const expected = [

        ['Total', '5'],

        ['Passed', '2'],

        ['Failed', '1'],

        ['Skipped', '1'],

        ['Flaky', '1'],

        ['Cancelled', 'N/A'],

        ['Todo', 'N/A'],

        ['Pass rate', '60.00%']
    ];

    for (const [label, value] of expected) {

        const metric = metrics.filter({

            has: page.locator('span').filter({

                hasText: new RegExp(
                    `^${label}$`
                )
            })
        });

        await expect(metric).toHaveCount(1);

        await expect(metric.locator('strong'))
            .toHaveText(value);
    }
});

test('SVP-017: untrusted test title is rendered as safe text', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    const payload =

        '<img src=x onerror="window.__suiteXss=true">';

    fixture.results.suites[0].tests[0].title =
        payload;

    await open(page, fixture);

    await expect(rows(page).first()).toContainText(
        payload
    );

    await expect(
        suiteView(page).locator('img')
    ).toHaveCount(0);

    const executed = await page.evaluate(

        () => window.__suiteXss === true
    );

    expect(executed).toBe(false);
});

test('SVP-018: untrusted detailed report URL is rejected', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    fixture.results.suites[0].reportUrl =
        'javascript:alert(1)';

    await open(page, fixture);

    await expect(

        suiteView(page).getByRole('link', {

            name: 'View Allure Detailed Report'
        })

    ).toHaveCount(0);

    await expect(suiteView(page)).toContainText(

        'Detailed report unavailable.'
    );
});

// ==================================================
// 7. Responsive Layout and Accessibility
// ==================================================

test('SVP-019: desktop layout does not overflow the page', async ({ page }) => {

    await page.setViewportSize({

        width: 1440,

        height: 900
    });

    await open(page);

    const dimensions = await page.evaluate(() => ({

        width:
            document.documentElement.clientWidth,

        scrollWidth:
            document.documentElement.scrollWidth
    }));

    expect(dimensions.scrollWidth)
        .toBeLessThanOrEqual(dimensions.width + 1);
});

test('SVP-020: tablet filters remain within suite container', async ({ page }) => {

    await page.setViewportSize({

        width: 768,

        height: 1024
    });

    await open(page);

    const view = suiteView(page);

    const bounds = await view.boundingBox();

    const filters = await view.locator(

        '.suite-result-filters'

    ).boundingBox();

    expect(bounds).not.toBeNull();

    expect(filters).not.toBeNull();

    expect(filters.x)
        .toBeGreaterThanOrEqual(bounds.x);

    expect(filters.x + filters.width)
        .toBeLessThanOrEqual(

            bounds.x + bounds.width + 1
        );
});

test('SVP-021: mobile suite navigation stacks vertically', async ({ page }) => {

    await page.setViewportSize({

        width: 390,

        height: 844
    });

    await open(page);

    const navigation = page.locator(

        '.suite-result-navigation'
    );

    await expect(navigation).toHaveCSS(

        'flex-direction',

        'column'
    );

    await expect(

        navigation.getByRole('link')

    ).toHaveCount(3);
});

test('SVP-022: mobile filters use a single-column layout', async ({ page }) => {

    await page.setViewportSize({

        width: 390,

        height: 844
    });

    await open(page);

    const columns = await suiteView(page)
        .locator('.suite-result-filters')
        .evaluate(element =>

            getComputedStyle(element)
                .gridTemplateColumns
        );

    expect(columns.trim().split(/\s+/))
        .toHaveLength(1);
});

test('SVP-023: mobile results table scrolls horizontally', async ({ page }) => {

    await page.setViewportSize({

        width: 390,

        height: 844
    });

    await open(page);

    const wrapper = suiteView(page).locator(

        '.suite-result-table-wrapper'
    );

    await expect(wrapper).toHaveCSS(

        'overflow-x',

        'auto'
    );

    const dimensions = await wrapper.evaluate(

        element => ({

            width: element.clientWidth,

            scrollWidth: element.scrollWidth
        })
    );

    expect(dimensions.scrollWidth)
        .toBeGreaterThan(dimensions.width);

    const scrollPosition = await wrapper.evaluate(

        element => {

            element.scrollLeft = 100;

            return element.scrollLeft;
        }
    );

    expect(scrollPosition).toBeGreaterThan(0);
});

test('SVP-024: mobile detailed report link remains accessible', async ({ page }) => {

    await page.setViewportSize({

        width: 390,

        height: 844
    });

    await open(page);

    const link = suiteView(page).getByRole('link', {

        name: 'View Allure Detailed Report'
    });

    await expect(link).toBeVisible();

    const bounds = await link.boundingBox();

    expect(bounds).not.toBeNull();

    expect(bounds.height)
        .toBeGreaterThanOrEqual(44);

    expect(bounds.x)
        .toBeGreaterThanOrEqual(0);

    expect(bounds.x + bounds.width)
        .toBeLessThanOrEqual(391);
});

test('SVP-025: keyboard focus is visible on scrollable table', async ({ page }) => {

    await open(page);

    const wrapper = suiteView(page).locator(

        '.suite-result-table-wrapper'
    );

    await expect(wrapper).toHaveAttribute(

        'tabindex',

        '0'
    );

    await expect(wrapper).toHaveAttribute(

        'aria-label',

        'Scrollable individual test results'
    );

    // Reset button immediately precedes the
    // scrollable table in keyboard tab order.

    await suiteView(page).getByRole('button', {

        name: 'Reset filters'

    }).focus();

    await page.keyboard.press('Tab');

    await expect(wrapper).toBeFocused();

    await expect(wrapper).toHaveCSS(

        'outline-style',

        'solid'
    );
});

test('SVP-026: empty filtered table remains hidden', async ({ page }) => {

    await open(page);

    const wrapper = suiteView(page).locator(

        '.suite-result-table-wrapper'
    );

    await search(page).fill('UNKNOWN-999');

    await expect(wrapper).toBeHidden();

    await expect(wrapper).toHaveAttribute(

        'hidden',

        ''
    );

    await search(page).fill('');

    await expect(wrapper).toBeVisible();

    await expect(rows(page)).toHaveCount(5);
});

// ==================================================
// 8. Multiple Test Case IDs
// ==================================================

test('SVP-027: multiple test IDs remain one execution record', async ({ page }) => {

    await open(page);

    const combined = rows(page).filter({

        hasText: 'SD-007, SD-008'
    });

    await expect(combined).toHaveCount(1);

    await expect(rows(page)).toHaveCount(5);
});

test('SVP-028: secondary test case ID is searchable', async ({ page }) => {

    await open(page);

    await search(page).fill('SD-008');

    await expect(rows(page)).toHaveCount(1);

    await expect(rows(page).first()).toContainText(

        'SD-007, SD-008'
    );
});

// ==================================================
// 9. Initialization and Shared Refresh
// ==================================================

test('SVP-029: shared refresh reloads dedicated and centralized results', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    let dashboardRequests = 0;

    let resultRequests = 0;

    await page.route(

        '**/data/multi-suite-dashboard.json',

        route => {

            dashboardRequests++;

            return route.fulfill({

                json: fixture.dashboard
            });
        }
    );

    await page.route(

        '**/data/suite-result-views.json',

        route => {

            resultRequests++;

            return route.fulfill({

                json: fixture.results
            });
        }
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(refreshButton(page)).toBeEnabled();

    const previousDashboardRequests =
        dashboardRequests;

    const previousResultRequests =
        resultRequests;

    fixture.results.suites[0].tests[0].title =
        'Updated official test result';

    await refreshButton(page).click();

    await expect(rows(page).first()).toContainText(

        'Updated official test result'
    );

    expect(dashboardRequests)
        .toBeGreaterThan(previousDashboardRequests);

    expect(resultRequests)
        .toBeGreaterThan(previousResultRequests);

    await expect(refreshButton(page)).toBeEnabled();
});

test('SVP-030: stale individual results are removed during refresh', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    const gate = createRequestGate();

    let refreshing = false;

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        async route => {

            if (refreshing) {

                await gate.promise;
            }

            await route.fulfill({

                json: fixture.results
            });
        }
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(refreshButton(page)).toBeEnabled();

    refreshing = true;

    try {

        await refreshButton(page).click();

        await expect(content(page)).toHaveAttribute(

            'data-state',

            'loading'
        );

        await expect(
            content(page).locator('tbody tr')
        ).toHaveCount(0);

        await expect(content(page)).toContainText(

            'Loading individual test suite results'
        );

    } finally {

        gate.release();
    }

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );
});

test('SVP-031: refresh button remains disabled while results are loading', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    const gate = createRequestGate();

    let refreshing = false;

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        async route => {

            if (refreshing) {

                await gate.promise;
            }

            await route.fulfill({

                json: fixture.results
            });
        }
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(refreshButton(page)).toBeEnabled();

    refreshing = true;

    try {

        await refreshButton(page).click();

        await expect(refreshButton(page))
            .toBeDisabled();

        await expect(content(page)).toHaveAttribute(

            'data-state',

            'loading'
        );

    } finally {

        gate.release();
    }

    await expect(refreshButton(page)).toBeEnabled();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );
});

test('SVP-032: refresh button is restored after loading failure', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    let available = true;

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        route => available

            ? route.fulfill({

                json: fixture.results
            })

            : route.fulfill({

                status: 503
            })
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(refreshButton(page)).toBeEnabled();

    available = false;

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(refreshButton(page)).toBeEnabled();

    await expect(
        content(page).locator('tbody tr')
    ).toHaveCount(0);

    available = true;

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );
});

test('SVP-033: dedicated results remain independent of Application Analytics', async ({ page }) => {

    await page.route(

        '**/data/dashboard.json',

        route => route.fulfill({

            status: 404
        })
    );

    await open(page);

    await expect(
        page.locator('#dashboard-content')
    ).toBeHidden();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(rows(page)).toHaveCount(5);
});

test('SVP-034: centralized cards navigate to dedicated suite views', async ({ page }) => {

    await open(page);

    for (const suiteId of SUITE_IDS) {

        const card = page.locator(

            '#multi-suite-content ' +

            `.multi-suite-card[data-suite-id="${suiteId}"]`
        );

        const link = card.getByRole('link', {

            name: /View Test Results/
        });

        await link.click();

        await expect(page).toHaveURL(

            new RegExp(`#suite-${suiteId}$`)
        );

        await expect(

            suiteView(page, suiteId)

        ).toBeVisible();
    }
});

// ==================================================
// 10. Additional Contract Validation
// ==================================================

test('SVP-035: invalid multiple test ID contract is rejected', async ({ page }) => {

    const fixture = createSuiteResultViewsFixture();

    fixture.results.suites[0].tests[0].testCaseIds = [

        'SD-001',

        'SD-001'
    ];

    await open(page, fixture, 'partial');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);

    await expect(

        suiteView(page, 'reporting-integration')

    ).toHaveAttribute(

        'data-state',

        'available'
    );
});

test('SVP-036: request timeout restores unavailable state and refresh button', async ({ page }) => {

    test.setTimeout(45000);

    // ---------- Simulate Abortable Network Request ----------

    await page.addInitScript(() => {

        const originalFetch =
            window.fetch.bind(window);

        window.__simulateSuiteTimeout = false;

        window.__suiteRequestAborted = false;

        window.fetch = function (input, options = {}) {

            const url = typeof input === 'string'
                ? input
                : input instanceof Request
                    ? input.url
                    : String(input);

            if (

                window.__simulateSuiteTimeout &&

                url.includes('suite-result-views.json')

            ) {

                return new Promise((resolve, reject) => {

                    const signal = options.signal;

                    const abortRequest = () => {

                        window.__suiteRequestAborted = true;

                        reject(

                            new DOMException(

                                'Request aborted',

                                'AbortError'
                            )
                        );
                    };

                    if (signal?.aborted) {

                        abortRequest();

                        return;
                    }

                    signal?.addEventListener(

                        'abort',

                        abortRequest,

                        { once: true }
                    );
                });
            }

            return originalFetch(input, options);
        };
    });

    // ---------- Initial Successful Load ----------

    await open(page);

    await expect(refreshButton(page))
        .toBeEnabled();

    // ---------- Simulate Timeout ----------

    await page.evaluate(() => {

        window.__simulateSuiteTimeout = true;
    });

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'loading'
    );

    await expect(refreshButton(page))
        .toBeDisabled();

    // ---------- Verify Timeout Recovery ----------

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'unavailable',

        { timeout: 22000 }
    );

    expect(

        await page.evaluate(

            () => window.__suiteRequestAborted
        )

    ).toBe(true);

    await expect(refreshButton(page))
        .toBeEnabled();

    await expect(

        content(page).locator('tbody tr')

    ).toHaveCount(0);

    // ---------- Restore Successful Network Response ----------

    await page.evaluate(() => {

        window.__simulateSuiteTimeout = false;
    });

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(rows(page)).toHaveCount(5);

    await expect(refreshButton(page))
        .toBeEnabled();
});

// ==================================================
// 11. Official Evidence Reconciliation
// ==================================================

test('SVP-037: rejects inconsistent individual test counts', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    // Remove a test without updating official metrics.

    fixture.results.suites[0].tests.pop();

    await open(page, fixture, 'partial');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);

    await expect(

        rows(page, 'reporting-integration')

    ).toHaveCount(4);

    await expect(

        rows(page, 'reporting-portal')

    ).toHaveCount(3);
});

test('SVP-038: rejects inconsistent official suite summary metrics', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const summary = fixture.dashboard.suites.find(

        suite => suite.suiteId === 'end-to-end'
    );

    summary.metrics.passRate = 99;

    await open(page, fixture, 'partial');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);

    await expect(

        suiteView(page, 'reporting-integration')

    ).toHaveAttribute(

        'data-state',

        'available'
    );
});

test('SVP-039: rejects stale suite summary execution identity', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const summary = fixture.dashboard.suites.find(

        suite => suite.suiteId === 'end-to-end'
    );

    summary.execution.runAttempt = String(

        Number(summary.execution.runAttempt) + 1
    );

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        route => route.fulfill({

            json: fixture.results
        })
    );

    await page.goto('/');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);
});

// ==================================================
// 12. Duplicate Evidence Protection
// ==================================================

test('SVP-040: rejects duplicate individual result IDs', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const tests =
        fixture.results.suites[0].tests;

    tests[1].resultId =
        tests[0].resultId;

    await open(page, fixture, 'partial');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);

    await expect(

        rows(page, 'reporting-portal')

    ).toHaveCount(3);
});

test('SVP-041: rejects duplicate dedicated suite evidence', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    fixture.results.suites.push(

        structuredClone(

            fixture.results.suites[0]
        )
    );

    await open(page, fixture, 'partial');

    await expect(suiteView(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(rows(page)).toHaveCount(0);

    await expect(

        suiteView(page, 'reporting-integration')

    ).toHaveAttribute(

        'data-state',

        'available'
    );

    await expect(

        suiteView(page, 'reporting-portal')

    ).toHaveAttribute(

        'data-state',

        'available'
    );
});

// ==================================================
// 13. Frontend Dataset Contract Validation
// ==================================================

test('SVP-042: rejects unsupported dedicated dataset schema', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    fixture.results.schemaVersion =
        '99.0.0';

    await open(page, fixture, 'unavailable');

    for (const suiteId of SUITE_IDS) {

        await expect(

            suiteView(page, suiteId)

        ).toHaveAttribute(

            'data-state',

            'unavailable'
        );

        await expect(

            rows(page, suiteId)

        ).toHaveCount(0);
    }
});

test('SVP-043: rejects unsupported runner-specific test status', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const integration = fixture.results.suites.find(

        suite => suite.suiteId === 'reporting-integration'
    );

    // Node.js test runner does not support FLAKY.

    integration.tests[0].status =
        'FLAKY';

    await open(page, fixture, 'partial');

    await expect(

        suiteView(page, 'reporting-integration')

    ).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(

        rows(page, 'reporting-integration')

    ).toHaveCount(0);

    await expect(rows(page)).toHaveCount(5);

    await expect(

        rows(page, 'reporting-portal')

    ).toHaveCount(3);
});

test('SVP-044: rejects cancelled official suite execution', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const integration = fixture.results.suites.find(

        suite => suite.suiteId === 'reporting-integration'
    );

    const summary = fixture.dashboard.suites.find(

        suite => suite.suiteId === 'reporting-integration'
    );

    const passedTest = integration.tests.find(

        record => record.status === 'PASSED'
    );

    passedTest.status = 'CANCELLED';

    integration.metrics.passed -= 1;

    integration.metrics.cancelled += 1;

    integration.metrics.passRate = Number(

        (

            integration.metrics.passed /

            integration.metrics.total * 100

        ).toFixed(2)
    );

    summary.metrics = {

        ...summary.metrics,

        ...integration.metrics,

        executed:

            integration.metrics.passed +

            integration.metrics.failed
    };

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        route => route.fulfill({

            json: fixture.results
        })
    );

    await page.goto('/');

    await expect(

        suiteView(page, 'reporting-integration')

    ).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(

        rows(page, 'reporting-integration')

    ).toHaveCount(0);
});

// ==================================================
// 14. Runner-Specific Metrics and Public Metadata
// ==================================================

test('SVP-045: displays accurate Node.js execution metrics', async ({ page }) => {

    await open(page);

    const metrics = suiteView(

        page,

        'reporting-integration'

    ).locator('.suite-view-metric');

    const expected = [

        ['Total', '4'],

        ['Passed', '2'],

        ['Failed', '1'],

        ['Skipped', '0'],

        ['Flaky', 'N/A'],

        ['Cancelled', '0'],

        ['Todo', '1'],

        ['Pass rate', '50.00%']
    ];

    for (const [label, value] of expected) {

        const metric = metrics.filter({

            has: page.locator('span').filter({

                hasText: new RegExp(
                    `^${label}$`
                )
            })
        });

        await expect(metric).toHaveCount(1);

        await expect(

            metric.locator('strong')

        ).toHaveText(value);
    }

    await statusFilter(

        page,

        'reporting-integration'

    ).selectOption('TODO');

    await expect(

        rows(page, 'reporting-integration')

    ).toHaveCount(1);

    await expect(

        rows(page, 'reporting-integration').first()

    ).toHaveAttribute(

        'data-test-status',

        'TODO'
    );
});

test('SVP-046: displays unclassified tests without approved test IDs', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    const record =
        fixture.results.suites[0].tests[0];

    record.testCaseId = null;

    record.testCaseIds = [];

    record.title = 'Test case 1';

    record.module = 'Unclassified';

    await open(page, fixture);

    await expect(rows(page)).toHaveCount(5);

    await search(page).fill('Test case 1');

    await expect(rows(page)).toHaveCount(1);

    await expect(rows(page).first()).toContainText(

        'Test case 1'
    );

    await expect(rows(page).first()).toContainText(

        'Unclassified'
    );

    await expect(rows(page).first()).not.toContainText(

        'SD-001'
    );

    await expect(rows(page).first()).toHaveAttribute(

        'data-test-status',

        'PASSED'
    );
});

// ==================================================
// 15. Network and Dataset Failure Recovery
// ==================================================

test('SVP-047: malformed JSON response is handled gracefully', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    let malformed = true;

    await mockDashboard(page, fixture.dashboard);

    await page.route(

        '**/data/suite-result-views.json',

        route => {

            if (malformed) {

                return route.fulfill({

                    status: 200,

                    contentType: 'application/json',

                    body: '{"schemaVersion":'
                });
            }

            return route.fulfill({

                json: fixture.results
            });
        }
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    await expect(

        content(page).locator('tbody tr')

    ).toHaveCount(0);

    await expect(refreshButton(page))
        .toBeEnabled();

    // ---------- Restore Valid JSON ----------

    malformed = false;

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(rows(page)).toHaveCount(5);

    await expect(refreshButton(page))
        .toBeEnabled();
});

test('SVP-048: rejects dedicated results without centralized dashboard evidence', async ({ page }) => {

    const fixture =
        createSuiteResultViewsFixture();

    let dashboardAvailable = false;

    await page.route(

        '**/data/multi-suite-dashboard.json',

        route => {

            if (!dashboardAvailable) {

                return route.fulfill({

                    status: 503
                });
            }

            return route.fulfill({

                json: fixture.dashboard
            });
        }
    );

    await page.route(

        '**/data/suite-result-views.json',

        route => route.fulfill({

            json: fixture.results
        })
    );

    await page.goto('/');

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'unavailable'
    );

    for (const suiteId of SUITE_IDS) {

        await expect(

            suiteView(page, suiteId)

        ).toHaveAttribute(

            'data-state',

            'unavailable'
        );

        await expect(

            rows(page, suiteId)

        ).toHaveCount(0);
    }

    await expect(refreshButton(page))
        .toBeEnabled();

    // ---------- Restore Official Dashboard Evidence ----------

    dashboardAvailable = true;

    await refreshButton(page).click();

    await expect(content(page)).toHaveAttribute(

        'data-state',

        'complete'
    );

    await expect(rows(page)).toHaveCount(5);

    await expect(

        rows(page, 'reporting-integration')

    ).toHaveCount(4);

    await expect(

        rows(page, 'reporting-portal')

    ).toHaveCount(3);
});