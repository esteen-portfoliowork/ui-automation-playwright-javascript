'use strict';

import {
    renderExecutionDistribution
} from './dashboard/execution-charts.js';

import {
    renderApplicationHealth,
    renderModuleAnalysis
} from './dashboard/module-analysis.js';

import {
    renderRiskAnalysis
} from './dashboard/risk-analysis.js';

import {
    renderQualityIntelligence,
    renderReleaseAnalysis
} from './dashboard/release-analysis.js';

// Presentation only: all quality metrics and decisions come from dashboard.json.
const $ = id => document.getElementById(id);
const numeric = v => typeof v === 'number' && Number.isFinite(v);
const fmt = (v, suffix = '') => numeric(v) ? v.toLocaleString() + suffix : 'N/A';
const text = v => typeof v === 'string' && v.trim() && !/^(N\/A|UNKNOWN)$/i.test(v.trim()) ? v : 'N/A';
const date = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleString() : 'N/A';
const array = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];

function el(tag, value, cls) {
	const n = document.createElement(tag);
	if (value !== undefined) n.textContent = String(value);
	if (cls) n.className = cls;
	return n;
}

function set(id, value) {
	$(id).textContent = value;
}

function empty(node, message = 'Reporting data unavailable.') {
	node.replaceChildren(el('p', message, 'muted'));
}

function table(id, columns, rows, message) {
	const host = $(id);
	if (!rows.length) return empty(host, message);
	const t = el('table');
	t.setAttribute('aria-label', id);
	const head = t.createTHead().insertRow();
	for (const [label] of columns) {
		const th = el('th', label);
		th.scope = 'col';
		head.append(th);
	}
	const body = t.createTBody();
	for (const item of rows) {
		const tr = body.insertRow();
		for (const [, getter] of columns) tr.insertCell().textContent = getter(item);
	}
	host.replaceChildren(t);
}
// Native meters provide accessible values without a chart-library dependency.
function bars(id, rows, max = 100) {
	const host = $(id);
	host.replaceChildren();
	if (!rows.length) return empty(host);
	for (const [label, value, tone] of rows) {
		const row = el('div', undefined, 'chart-row');
		const caption = el('span', `${label}: ${fmt(value)}`);
		row.append(caption);
		if (numeric(value) && value >= 0 && value <= max && max > 0) {
			const meter = el('meter');
			meter.min = 0;
			meter.max = max;
			meter.value = value;
			meter.setAttribute('aria-label', label);
			meter.className = tone || '';
			row.append(meter);
		}
		host.append(row);
	}
}

function render(d) {
	if (!d || typeof d.metrics !== 'object' || !d.metrics || Array.isArray(d.metrics)) throw Error('Invalid dashboard metrics');
	const m = d.metrics,
		q = d.qualityIntelligence || {},
		ex = d.execution || {};
	// Original reporting execution context
	set(
		'context-run-number',
		text(ex.runNumber)
	);

	set(
		'context-event',
		text(ex.eventName)
	);

	set(
		'context-environment',
		text(ex.environment)
	);

	set(
		'context-browser',
		text(ex.browser)
	);

	set(
		'context-tag',
		text(ex.executedTag)
	);

	set(
		'context-repository',
		text(ex.repository)
	);
	const metric = key => d.metricAvailability?.[key] === false ? null : m[key];
	const mapping = {
		'total-tests': 'total',
		'passed-tests': 'passed',
		'failed-tests': 'failed',
		'flaky-tests': 'flaky',
		'skipped-tests': 'skipped',
		'pass-rate': 'passRate',
		'quality-score': 'qualityScore',
		'test-stability': 'testStabilityIndex',
		'module-health': 'moduleHealthScore',
		'module-risk': 'moduleRiskScore',
		'release-quality': 'releaseQualityScore'
	};
	for (const [id, key] of Object.entries(mapping)) set(id, fmt(metric(key), key === 'passRate' ? '%' : ''));
	set('execution-duration', text(metric('executionDuration')));
	set('latest-execution', date(ex.completedAt || metric('latestExecutionTimestamp')));
	set('generated-at', date(d.generatedAt));
	const scores = [
		['test-stability', 'testStabilityIndex', q.testStabilityIndex],
		['module-health', 'moduleHealthScore', q.moduleHealth],
		['release-quality', 'releaseQualityScore', q.releaseQuality],
		['quality-score', 'qualityScore', q.testExecutionQuality]
	];
	for (const [id, key, score] of scores) set(id + '-reason', numeric(metric(key)) ? '' : text(score?.reason) === 'N/A' ? 'Score unavailable.' : score.reason);
	const available = Object.values(d.availability || {}).some(v => v === true);
	set('dashboard-status', available ? 'Reporting data available' : 'Unavailable');
	set('dashboard-message', available ? 'Unavailable metrics are shown as N/A.' : 'No reporting sources available.');

	// ---------- Test Execution Distribution ----------
	renderExecutionDistribution(d);

	// ---------- Quality Intelligence Visualization ----------
	renderQualityIntelligence(d);

	// ---------- Application Health Analysis ----------
	renderApplicationHealth(d);

	// ---------- Interactive Module Health Analysis ----------
	renderModuleAnalysis(d);
	
	// ---------- Interactive Risk Analysis ----------
	renderRiskAnalysis(d);

	// ---------- Release Assessment and Governance ----------
	renderReleaseAnalysis(d);
}
async function loadDashboard() {
	try {
		const response = await fetch('./data/dashboard.json', {
			cache: 'no-store'
		});
		if (!response.ok) throw Error(`HTTP ${response.status}`);
		render(await response.json());
	} catch (error) {
		console.error(error);
		set('dashboard-status', 'Error');
		set('dashboard-message', 'Unable to load dashboard data. Check the reporting pipeline.');
	}
}
document.addEventListener('DOMContentLoaded', loadDashboard);