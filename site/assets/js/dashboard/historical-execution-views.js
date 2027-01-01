import { SUITES } from './multi-suite-contract.js';
import { HISTORY_METRICS, validateHistoricalExecutions, selectHistoricalExecutions,
    historicalChartPoints } from './historical-execution-contract.js';

function el(tag, value) {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = String(value);
    return item;
}
function option(value, label) {
    const item = el('option', label);
    item.value = value;
    return item;
}
function link(href, text) {
    const item = el('a', text);
    item.href = href;
    return item;
}
const count = value => Number.isFinite(value) ? value.toLocaleString() : 'N/A';
const rate = value => Number.isFinite(value) ? value.toFixed(2) + '%' : 'N/A';
const utc = value => new Date(value).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

export function renderHistoryChart(host, rows, metric) {
    host.replaceChildren();
    const points = historicalChartPoints(rows, metric);
    host.append(el('h3', HISTORY_METRICS[metric] + ' — recent executions'));
    if (!points.length || points.every(p => p.value === null)) {
        host.append(el('p', 'No available metrics for this chart.'));
    }
    if (!points.length) return;
    const list = el('ul');
    list.className = 'historical-chart';
    for (const point of points) {
        const item = el('li');
        item.append(el('span', point.label));
        if (point.value !== null) {
            const meter = el('meter');
            meter.min = 0;
            meter.max = 100;
            meter.value = point.value;
            meter.setAttribute('aria-label', point.label + ' ' + HISTORY_METRICS[metric]);
            item.append(meter);
        } else {
            item.append(el('span', 'Metric unavailable'));
        }
        item.append(el('strong', rate(point.value)));
        list.append(item);
    }
    host.append(list);
}

export function renderHistoryTable(host, rows, repository) {
    host.replaceChildren();
    if (!rows.length) {
        host.append(el('p', 'No executions match the selected filters.'));
        return;
    }
    const table = el('table');
    table.className = 'historical-table';
    table.append(el('caption', 'Retained executions for the selected suite'));
    const header = el('thead');
    const columns = el('tr');
    for (const title of ['Execution (UTC)', 'Type / release', 'Run / attempt',
        'Status', 'Total', 'Passed', 'Failed', 'Flaky', 'Pass rate', 'Evidence']) {
        const cell = el('th', title);
        cell.scope = 'col';
        columns.append(cell);
    }
    header.append(columns);
    const body = el('tbody');
    for (const { run, suite } of rows) {
        const row = el('tr');
        row.dataset.executionType = run.executionType;
        row.dataset.runId = run.runId;
        const m = suite.metrics;
        for (const value of [utc(run.generatedAt), run.releaseTag ?? 'Scheduled',
            run.runId + ' / ' + run.runAttempt, suite.status ?? 'Unavailable',
            count(m?.total), count(m?.passed), count(m?.failed), count(m?.flaky), rate(m?.passRate)])
            row.append(el('td', value));
        const evidence = el('td');
        evidence.append(link(`https://github.com/${repository}/actions/runs/${run.runId}`, 'Workflow run'));
        evidence.append(el('span', ' · '));
        evidence.append(suite.reportUrl ? link(suite.reportUrl, 'Archived report') :
            el('span', 'Detailed archive unavailable'));
        row.append(evidence);
        body.append(row);
    }
    table.append(header, body);
    host.append(table);
}

export async function initializeHistoricalExecutionViews() {
    const root = document.getElementById('history');
    if (!root) return;
    const get = id => root.querySelector('#' + id);
    const message = get('history-message'), controls = get('history-controls');
    const type = get('history-type'), suite = get('history-suite');
    const release = get('history-release'), metric = get('history-metric');
    const chart = get('history-chart'), table = get('history-table');
    if (![message, controls, type, suite, release, metric, chart, table].every(Boolean)) return;
    controls.hidden = true;
    chart.replaceChildren();
    table.replaceChildren();
    try {
        const response = await fetch('./data/historical-executions.json', {
            cache: 'no-store', signal: AbortSignal.timeout(15000)
        });
        if (!response.ok) throw new Error('History request failed.');
        const data = await response.json();
        if (!validateHistoricalExecutions(data) || !data.available)
            throw new Error('History unavailable.');
        if (!data.executions.length) {
            message.textContent = 'No retained official executions yet.';
            return;
        }
        suite.replaceChildren(...SUITES.map(s => option(s.id, s.title)));
        metric.replaceChildren(...Object.entries(HISTORY_METRICS).map(([id, name]) => option(id, name)));
        const tags = [...new Set(data.executions.map(r => r.releaseTag).filter(Boolean))];
        release.replaceChildren(option('ALL', 'All versions'), ...tags.map(tag => option(tag, tag)));
        type.value = 'ALL';
        suite.value = 'end-to-end';
        metric.value = 'passRate';
        const render = () => {
            if (type.value === 'SCHEDULED') release.value = 'ALL';
            release.disabled = type.value === 'SCHEDULED';
            const rows = selectHistoricalExecutions(data, {
                type: type.value, suiteId: suite.value, release: release.value
            });
            message.textContent = rows.length + ' retained execution(s) · History updated ' + utc(data.historyUpdatedAt);
            renderHistoryChart(chart, rows, metric.value);
            renderHistoryTable(table, rows, data.execution.repository);
        };
        for (const control of [type, suite, release, metric]) control.onchange = render;
        controls.hidden = false;
        render();
    } catch {
        message.textContent = 'Historical execution data is currently unavailable.';
        controls.hidden = true;
        chart.replaceChildren();
        table.replaceChildren();
    }
}
