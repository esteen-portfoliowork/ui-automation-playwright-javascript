import { SUITES, readMultiSuiteDashboard } from './multi-suite-contract.js';

const format = value => value == null ? 'N/A' : String(value);
const rate = value => value == null ? 'N/A' : value.toFixed(2) + '%';
const date = value => value == null ? 'N/A' : new Date(value).toISOString().replace('T', ' ').replace('.000Z', ' UTC').replace(/(\.\d{3})Z$/, '$1 UTC');

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function stats(items) {
    const list = element('dl', null, 'execution-context-grid multi-suite-stats');
    for (const [label, value] of items) {
        const group = element('div');
        group.append(element('dt', label), element('dd', value));
        list.append(group);
    }
    return list;
}

// ---------- Individual Suite Summary Card ----------

function suiteCard(definition, row) {

    const card = element(

        'article',

        null,

        'feature-card multi-suite-card'
    );

    card.dataset.suiteId =
        definition.id;

    // ---------- Suite Heading ----------

    const heading = element(

        'h3',

        definition.title
    );

    card.append(

        heading,

        element(
            'p',
            definition.runner,
            'muted'
        )
    );

    // ---------- Dedicated Suite Navigation ----------

    const actions = element(

        'div',

        null,

        'multi-suite-card-actions'
    );

    const resultsLink = element(

        'a',

        'View Test Results',

        'dashboard-button'
    );

    resultsLink.href =
        `#suite-${definition.id}`;

    resultsLink.setAttribute(

        'aria-label',

        `View Test Results for ${definition.title}`
    );

    actions.append(resultsLink);

    // ---------- Unavailable Suite Results ----------

    if (!row?.available) {

        card.append(

            element(

                'p',

                'Suite results unavailable.',

                'empty-state'
            ),

            actions
        );

        return card;
    }

    // ---------- Suite Execution Status ----------

    const m = row.metrics;

    card.append(

        element(

            'p',

            row.status,

            'multi-suite-status'
        )
    );

    // ---------- Common Suite Metrics ----------

    const items = [

        ['Total tests', format(m.total)],

        ['Executed', format(m.executed)],

        ['Passed', format(m.passed)],

        ['Failed', format(m.failed)],

        ['Skipped', format(m.skipped)],

        ['Pass rate', rate(m.passRate)]
    ];

    // ---------- Runner-Specific Metrics ----------

    if (definition.runner === 'playwright') {

        items.push(

            ['Flaky', format(m.flaky)]
        );

    } else {

        items.push(

            ['Cancelled', format(m.cancelled)],

            ['Todo', format(m.todo)]
        );
    }

    // ---------- Execution Duration ----------

    items.push([

        'Duration',

        row.durationMs == null

            ? 'N/A'

            : (row.durationMs / 1000)
                .toFixed(2) + 's'
    ]);

    // ---------- Render Metrics and Navigation ----------

    card.append(

        stats(items),

        actions
    );

    return card;
}
export function renderMultiSuiteDashboard(container, rawData) {
    if (!container) return;
    const data = readMultiSuiteDashboard(rawData);
    container.replaceChildren();
    container.dataset.state = data.state.toLowerCase();
    if (!data.available) {
        container.append(element('p', 'Official multi-suite reporting data is unavailable.', 'empty-state'));
    } else {
        const execution = data.execution;
        const versionLabel = data.version.source === 'RELEASE_TAG' ? 'Release version' : 'Latest reachable stable tag';
        container.append(stats([
            ['Execution type', execution.executionType === 'SCHEDULED' ? 'Scheduled execution' : 'Release-tag execution'],
            [versionLabel, data.version.value ?? 'N/A'],
            ['Execution completed (UTC)', date(data.completedAt)],
            ['Workflow run', '#' + execution.runNumber + ' · Run ' + execution.runId + ' · Attempt ' + execution.runAttempt],
            ['Commit', execution.commitSha.slice(0, 12)]
        ]));
    }
    const overview = element('article', null, 'feature-card');
    overview.id = 'multi-suite-overall';
    overview.append(element('h3', 'Overall execution summary'));
    overview.append(element('p', data.availableSuites + ' of ' + SUITES.length + ' suite summaries available', 'muted'));
    if (data.overall) {
        const m = data.overall;
        overview.append(element('p', m.status, 'multi-suite-status'));
        overview.append(stats([
            ['Total tests', format(m.total)], ['Executed', format(m.executed)],
            ['Passed', format(m.passed)], ['Failed', format(m.failed)],
            ['Skipped', format(m.skipped)], ['Flaky (Playwright)', format(m.playwrightFlaky)],
            ['Todo (Node.js)', format(m.nodeTodo)], ['Cancelled (Node.js)', format(m.nodeCancelled)],
            ['Pass rate', rate(m.passRate)]
        ]));
        overview.append(element('p', 'Pass rate includes Playwright flaky passes; skipped and todo tests remain in the total.', 'muted'));
    } else {
        overview.append(element('p', 'Overall execution metrics unavailable — complete, consistent suite evidence is required.', 'empty-state'));
    }
    const grid = element('div', null, 'multi-suite-grid');
    for (const definition of SUITES) {
        grid.append(suiteCard(definition, data.suites.find(row => row.suiteId === definition.id)));
    }
    container.append(overview, grid);
}

let activeRequest;
export async function initializeMultiSuiteDashboard() {
    const container = document.getElementById('multi-suite-content');
    if (!container) return;
    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    container.dataset.state = 'loading';
    container.replaceChildren(element('p', 'Loading official suite results…', 'muted'));
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
        const response = await fetch(new URL('data/multi-suite-dashboard.json', document.baseURI), {
            cache: 'no-store', signal: controller.signal
        });
        if (!response.ok) throw new Error('Suite reporting data unavailable.');
        const data = await response.json();
        if (activeRequest === controller) renderMultiSuiteDashboard(container, data);
    } catch {
        if (activeRequest === controller) renderMultiSuiteDashboard(container, null);
    } finally {
        clearTimeout(timeout);
    }
}
