// Dedicated Test Suite Result Views

import {

    readMultiSuiteDashboard

} from './multi-suite-contract.js';

const SUITES = [

    {
        id: 'end-to-end',
        title: 'End-to-End'
    },

    {
        id: 'reporting-integration',
        title: 'Reporting Integration'
    },

    {
        id: 'reporting-portal',
        title: 'Reporting Portal'
    }
];

const STATUSES = [

    'PASSED',
    'FAILED',
    'FLAKY',
    'SKIPPED',
    'CANCELLED',
    'TODO'

];

// ---------- DOM Utilities ----------

function element(tag, text, className) {

    const node =
        document.createElement(tag);

    if (text !== undefined) {

        node.textContent =
            String(text);
    }

    if (className) {

        node.className =
            className;
    }

    return node;
}

function formatDuration(value) {

    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value < 0
    ) {
        return 'N/A';
    }

    return `${(value / 1000).toFixed(2)} s`;
}

function formatRate(value) {

    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100
    ) {
        return 'N/A';
    }

    return `${value.toFixed(2)}%`;
}

// ---------- Identity Validation ----------

function sameIdentity(first, second) {

    const fields = [

        'publicationId',

        'repository',

        'runId',

        'runAttempt',

        'commitSha',

        'executionType',

        'releaseTag'
    ];

    return Boolean(

        first &&

        second &&

        fields.every(

            field =>

                first[field] !== undefined &&

                first[field] === second[field]

        )

    );
}

// ---------- Frontend Result Validation ----------

function validSuite(suite, suiteId) {

    if (

        suite?.suiteId !== suiteId ||

        suite.available !== true ||

        !Array.isArray(suite.tests) ||

        !suite.metrics ||

        !['PASSED', 'FAILED'].includes(suite.status) ||

        suite.metrics.total !== suite.tests.length

    ) {
        return false;
    }

    const expectedRunner =

        suiteId === 'reporting-integration'

            ? 'node:test'

            : 'playwright';

    if (suite.runner !== expectedRunner) {

        return false;
    }

    const counts = {

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0
    };

    const ids = new Set();

    for (const test of suite.tests) {

        if (

            !test ||

            typeof test.resultId !== 'string' ||

            ids.has(test.resultId) ||

            typeof test.title !== 'string' ||

            typeof test.module !== 'string' ||

            !STATUSES.includes(test.status)

        ) {
            return false;
        }

        if (

            expectedRunner === 'node:test' &&

            test.status === 'FLAKY'

        ) {
            return false;
        }

        if (

            expectedRunner === 'playwright' &&

            ['CANCELLED', 'TODO'].includes(test.status)

        ) {
            return false;
        }

        // ---------- Validate Public Test Case IDs ----------

        const testIdPattern =
            /^[A-Z][A-Z0-9]{1,11}-\d{3,6}$/;

        if (

            !Array.isArray(test.testCaseIds) ||

            !test.testCaseIds.every(

                id =>

                    typeof id === 'string' &&

                    testIdPattern.test(id)

            ) ||

            new Set(test.testCaseIds).size !==
                test.testCaseIds.length ||

            test.testCaseId !==
                (test.testCaseIds[0] ?? null)

        ) {

            return false;
        }

        ids.add(test.resultId);

        counts[test.status.toLowerCase()]++;
    }

    for (const [key, count] of Object.entries(counts)) {

        const unsupported =

            expectedRunner === 'node:test'

                ? key === 'flaky'

                : ['cancelled', 'todo'].includes(key);

        if (unsupported) {

            if (suite.metrics[key] !== null) {

                return false;
            }

        } else if (suite.metrics[key] !== count) {

            return false;
        }
    }

    // ---------- Execution Status Reconciliation ----------

    if (

        suite.tests.length === 0 ||

        counts.cancelled > 0

    ) {

        return false;
    }

    const expectedStatus =

        counts.failed > 0

            ? 'FAILED'

            : 'PASSED';

    // ---------- Pass Rate Reconciliation ----------

    const expectedRate = Number(

        (

            (counts.passed + counts.flaky) /

            suite.tests.length * 100

        ).toFixed(2)

    );

    if (

        suite.metrics.passRate !== expectedRate ||

        suite.status !== expectedStatus

    ) {

        return false;
    }

    return true;
}

// ---------- Test Filtering ----------

export function filterTests(tests, filters = {}) {

    const query =

        String(filters.search || '')

            .trim()

            .toLowerCase();

    return tests.filter(test => {

        const matchesStatus =

            !filters.status ||

            filters.status === 'ALL' ||

            test.status === filters.status;

        const matchesModule =

            !filters.module ||

            filters.module === 'ALL' ||

            test.module === filters.module;

        const searchable = [

            test.testCaseId,

            ...(Array.isArray(test.testCaseIds)

                ? test.testCaseIds

                : []),

            test.title,

            test.module

        ]

            .filter(Boolean)

            .join(' ')

            .toLowerCase();

        return (

            matchesStatus &&

            matchesModule &&

            searchable.includes(query)

        );
    });
}

// ---------- Summary Metrics ----------

function renderMetrics(suite) {

    const grid = element(

        'div',

        undefined,

        'suite-view-metrics'

    );

    const metrics = [

        ['Total', suite.metrics.total],

        ['Passed', suite.metrics.passed],

        ['Failed', suite.metrics.failed],

        ['Skipped', suite.metrics.skipped],

        ['Flaky', suite.metrics.flaky],

        ['Cancelled', suite.metrics.cancelled],

        ['Todo', suite.metrics.todo],

        ['Pass rate', formatRate(suite.metrics.passRate)]

    ];

    for (const [label, value] of metrics) {

        const card = element(

            'div',

            undefined,

            'suite-view-metric'

        );

        card.append(

            element('span', label),

            element('strong', value ?? 'N/A')

        );

        grid.append(card);
    }

    return grid;
}

// ---------- Filter Controls ----------

function createSelect(labelText, values) {

    const label = element('label');

    label.append(

        element('span', labelText)

    );

    const select =
        document.createElement('select');

    // ---------- Accessible Dropdown Label ----------

    select.setAttribute(

        'aria-label',

        labelText

    );

    // ---------- Dropdown Options ----------

    for (const value of values) {

        const option = element(

            'option',

            value === 'ALL'
                ? 'All'
                : value

        );

        option.value = value;

        select.append(option);
    }

    label.append(select);

    return {

        label,

        select
    };
}

// ---------- Result Table ----------

function createResultTable() {

    const wrapper = element(

        'div',

        undefined,

        'suite-result-table-wrapper'

    );

    wrapper.tabIndex = 0;

    wrapper.setAttribute(

        'role',

        'region'

    );

    wrapper.setAttribute(

        'aria-label',

        'Scrollable individual test results'

    );

    const table = element(

        'table',

        undefined,

        'suite-result-table'

    );

    const head = element('thead');

    const header = element('tr');

    for (const title of [

        'Test ID',

        'Test case',

        'Module',

        'Status',

        'Duration',

        'Failure'

    ]) {

        const cell = element('th', title);

        cell.scope = 'col';

        header.append(cell);
    }

    head.append(header);

    const body = element('tbody');

    table.append(head, body);

    wrapper.append(table);

    return {

        wrapper,

        body
    };
}

function renderRows(body, tests) {

    body.replaceChildren();

    for (const test of tests) {

        const row = element('tr');

        row.dataset.testStatus =
            test.status;

        const failure =

            test.status === 'FAILED'

                ? 'Test failure — review detailed report'

                : '—';

        const testIds =

            Array.isArray(test.testCaseIds) &&

            test.testCaseIds.length > 0

                ? test.testCaseIds.join(', ')

                : test.testCaseId || 'N/A';

        for (const value of [

            testIds,

            test.title,

            test.module,

            test.status,

            formatDuration(test.durationMs),

            failure

        ]) {

            row.append(

                element('td', value)

            );
        }

        body.append(row);
    }
}

// ---------- Dedicated Suite View ----------

function renderSuiteView(definition, suite) {

    const section = element(

        'section',

        undefined,

        'dedicated-suite-view'

    );

    section.id =
        `suite-${definition.id}`;

    section.dataset.suiteId =
        definition.id;

    section.append(

        element(

            'h3',

            `${definition.title} Results`

        )

    );

    if (!validSuite(suite, definition.id)) {

        section.dataset.state =
            'unavailable';

        section.append(

            element(

                'p',

                'Individual test results unavailable.',

                'muted'

            )

        );

        return section;
    }

    section.dataset.state =
        'available';

    const status = element(

        'p',

        `Execution status: ${suite.status}`,

        'suite-view-status'

    );

    status.dataset.status =
        suite.status;

    section.append(

        status,

        element('p', `Runner: ${suite.runner}`),

        renderMetrics(suite)

    );

    // ---------- Search ----------

    const controls = element(

        'div',

        undefined,

        'suite-result-filters'

    );

    const searchLabel = element('label');

    searchLabel.append(

        element('span', 'Search test results')

    );

    const search = element('input');

    search.type = 'search';

    search.placeholder =
        'Test ID, name or module';

    searchLabel.append(search);

    // ---------- Status Filter ----------

    const allowedStatuses =

        suite.runner === 'node:test'

            ? STATUSES.filter(

                status => status !== 'FLAKY'

            )

            : STATUSES.filter(

                status =>

                    !['CANCELLED', 'TODO'].includes(status)

            );

    const statusFilter = createSelect(

        'Status',

        ['ALL', ...allowedStatuses]

    );

    // ---------- Module Filter ----------

    const modules = [

        ...new Set(

            suite.tests.map(test => test.module)

        )

    ].sort();

    const moduleFilter = createSelect(

        'Module',

        ['ALL', ...modules]

    );

    const reset = element(

        'button',

        'Reset filters',

        'dashboard-button'

    );

    reset.type = 'button';

    controls.append(

        searchLabel,

        statusFilter.label,

        moduleFilter.label,

        reset

    );

    // ---------- Filtered Results ----------

    const resultCount = element(

        'p',

        undefined,

        'suite-result-count'

    );

    resultCount.setAttribute(

        'aria-live',

        'polite'

    );

    const empty = element(

        'p',

        'No matching test results.',

        'muted'

    );

    const { wrapper, body } =
        createResultTable();

    function refresh() {

        const filtered = filterTests(

            suite.tests,

            {

                search: search.value,

                status: statusFilter.select.value,

                module: moduleFilter.select.value

            }

        );

        renderRows(body, filtered);

        resultCount.textContent =

            `${filtered.length} of ${suite.tests.length} tests`;

        empty.hidden =
            filtered.length !== 0;

        wrapper.hidden =
            filtered.length === 0;
    }

    search.addEventListener(

        'input',

        refresh

    );

    statusFilter.select.addEventListener(

        'change',

        refresh

    );

    moduleFilter.select.addEventListener(

        'change',

        refresh

    );

    reset.addEventListener(

        'click',

        () => {

            search.value = '';

            statusFilter.select.value = 'ALL';

            moduleFilter.select.value = 'ALL';

            refresh();
        }

    );

    section.append(

        controls,

        resultCount,

        empty,

        wrapper

    );

    // ---------- Detailed Evidence Link ----------

    const actions = element(

        'div',

        undefined,

        'suite-result-actions'

    );

    const expectedUrl =

        `reports/${definition.id}/index.html`;

    if (suite.reportUrl === expectedUrl) {

        const link = element(

            'a',

            suite.runner === 'node:test'

                ? 'View Node.js HTML Report'

                : 'View Allure Detailed Report',

            'dashboard-button'

        );

        link.href = expectedUrl;

        link.target = '_blank';

        link.rel = 'noopener noreferrer';

        actions.append(link);

    } else {

        actions.append(

            element(

                'p',

                'Detailed report unavailable.',

                'muted'

            )

        );
    }

    section.append(actions);

    refresh();

    return section;
}

// ---------- Data Rendering ----------

export function renderSuiteResultViews(

    container,

    data

) {

    if (!container) {
        return;
    }

    container.replaceChildren();

    let available = 0;

    for (const definition of SUITES) {

        const matching =

            Array.isArray(data?.suites)

                ? data.suites.filter(

                    suite => suite.suiteId === definition.id

                )

                : [];

        const suite =

            data?.available === true &&

            matching.length === 1

                ? matching[0]

                : null;

        const view = renderSuiteView(

            definition,

            suite

        );

        if (view.dataset.state === 'available') {

            available++;
        }

        container.append(view);
    }

    container.dataset.state =

        available === SUITES.length

            ? 'complete'

            : available > 0

                ? 'partial'

                : 'unavailable';
}

// ---------- Official Suite Summary Reconciliation ----------

function reconcileOfficialSuiteViews({

    data,

    dashboard

}) {

    if (!Array.isArray(data.suites)) {

        throw new Error(
            'Dedicated suite result views are invalid.'
        );
    }

    const metricKeys = [

        'total',

        'passed',

        'failed',

        'skipped',

        'flaky',

        'cancelled',

        'todo',

        'passRate'

    ];

    const suites = SUITES.flatMap(definition => {

        const views = data.suites.filter(

            suite => suite?.suiteId === definition.id

        );

        const summaries = dashboard.suites.filter(

            suite => suite?.suiteId === definition.id

        );

        if (

            views.length !== 1 ||

            summaries.length !== 1

        ) {

            return [];
        }

        const view = views[0];

        const summary = summaries[0];

        if (

            summary.available !== true ||

            view.available !== true ||

            view.runner !== summary.runner ||

            view.status !== summary.status ||

            !sameIdentity(
                summary.execution,
                data.identity
            ) ||

            !metricKeys.every(

                key =>
                    view.metrics?.[key] ===
                    summary.metrics?.[key]

            )

        ) {

            return [];
        }

        return [view];

    });

    return {

        ...data,

        suites

    };
}

// ---------- Initialization ----------

export async function initializeSuiteResultViews() {

    const container = document.getElementById(

        'suite-result-views-content'

    );

    if (!container) {
        return;
    }

    // ---------- Loading State ----------

    container.dataset.state = 'loading';

    container.replaceChildren(

        element(

            'p',

            'Loading individual test suite results…',

            'muted'

        )

    );

    // ---------- Request Timeout ----------

    const controller = new AbortController();

    const timeout = setTimeout(

        () => controller.abort(),

        15000

    );

    try {

        // ---------- Retrieve Official Datasets ----------

        const [resultsResponse, dashboardResponse] =

            await Promise.all([

                fetch(

                    'data/suite-result-views.json',

                    {
                        cache: 'no-store',
                        signal: controller.signal
                    }

                ),

                fetch(

                    'data/multi-suite-dashboard.json',

                    {
                        cache: 'no-store',
                        signal: controller.signal
                    }

                )

            ]);

        // ---------- Validate HTTP Responses ----------

        if (

            !resultsResponse.ok ||

            !dashboardResponse.ok

        ) {

            throw new Error(
                'Official result data unavailable.'
            );
        }

        // ---------- Parse Reporting Datasets ----------

        const [data, rawDashboard] =

            await Promise.all([

                resultsResponse.json(),

                dashboardResponse.json()

            ]);

        // ---------- Validate Official Dashboard Contract ----------

        const dashboard =
            readMultiSuiteDashboard(rawDashboard);

        // ---------- Validate Publication Identity ----------

        if (

            data?.schemaVersion !== '1.0.0' ||

            data.available !== true ||

            dashboard.state !== 'COMPLETE' ||

            dashboard.available !== true ||

            !sameIdentity(

                data.identity,

                dashboard.execution

            )

        ) {

            throw new Error(
                'Official result identity mismatch.'
            );
        }

        // ---------- Render Official Results ----------

        const reconciled =
            reconcileOfficialSuiteViews({

                data,

                dashboard

            });

        renderSuiteResultViews(

            container,

            reconciled

        );

    } catch {

        // ---------- Cancel Remaining Requests ----------

        controller.abort();

        // ---------- Render Unavailable State ----------

        renderSuiteResultViews(

            container,

            null

        );

    } finally {

        // ---------- Release Timeout Resources ----------

        clearTimeout(timeout);
    }
}