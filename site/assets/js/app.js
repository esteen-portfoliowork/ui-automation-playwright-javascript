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

	// if (!distribution.every(r => numeric(r[1]) && r[1] >= 0) || !numeric(metric('total'))) empty($('distribution'));
	// else if (metric('total') === 0) empty($('distribution'), 'No tests reported.');
	// else if (distribution.reduce((sum, r) => sum + r[1], 0) !== metric('total')) empty($('distribution'), 'Test counts do not match the reported total.');
	// else bars('distribution', distribution, metric('total'));
	bars('quality-chart', [
		['Execution quality', metric('qualityScore')],
		['Test stability', metric('testStabilityIndex')],
		['Lowest module health', metric('moduleHealthScore')],
		['Release quality', metric('releaseQualityScore')]
	]);
	// const apps = d.applicationHealth?.available === false ? [] : array(d.applicationHealth?.applications);
	// table('applications', [
	// 	['Application', r => text(r.application)],
	// 	['Total', r => fmt(r.total)],
	// 	['Pass rate', r => fmt(r.passRate, '%')],
	// 	['Module health', r => fmt(r.moduleHealthScore)],
	// 	['Status', r => text(r.moduleHealthStatus)],
	// 	['Highest risk module', r => text(r.highestRiskModule)]
	// ], apps);
	// const modules = q.moduleHealth?.available === false ? [] : array(d.riskAnalysis?.modules ?? q.moduleHealth?.modules);
	// const columns = [
	// 	['Application', r => text(r.application)],
	// 	['Module', r => text(r.module)],
	// 	['Health', r => fmt(r.healthScore)],
	// 	['Health status', r => text(r.healthStatus)],
	// 	['Risk', r => fmt(r.riskScore)],
	// 	['Risk level', r => text(r.riskLevel)]
	// ];
	// const filter = $('application-filter'),
	// 	mode = $('score-mode');
	// filter.replaceChildren(new Option('All applications', ''));
	// for (const name of new Set(modules.map(r => r.application).filter(v => typeof v === 'string' && v))) filter.add(new Option(name, name));

	// function renderModules() {
	// 	const rows = modules.filter(r => !filter.value || r.application === filter.value);
	// 	table('modules', columns, rows);
	// 	bars('module-chart', rows.map(r => [`${text(r.application)} / ${text(r.module)}`, r[mode.value], mode.value === 'riskScore' ? 'flaky' : 'passed']));
	// }
	// filter.onchange = mode.onchange = renderModules;
	// renderModules();
	// ---------- Application Health Analysis ----------
	renderApplicationHealth(d);

	// ---------- Interactive Module Health Analysis ----------
	renderModuleAnalysis(d);
	// table('risks', columns, array(d.riskAnalysis?.topRiskModules));

	// ---------- Top Risk Modules ----------
	// Retain until Phase 4: Interactive Risk Analysis.

	const riskColumns = [
		['Application', r => text(r.application)],
		['Module', r => text(r.module)],
		['Health', r => fmt(r.healthScore)],
		['Health status', r => text(r.healthStatus)],
		['Risk', r => fmt(r.riskScore)],
		['Risk level', r => text(r.riskLevel)]
	];

	renderRiskAnalysis(d);

	const readiness = d.releaseReadiness || {},
		rec = d.releaseRecommendations || {},
		gov = d.releaseGovernance || {},
		gate = d.qualityGates || {};
	const release = $('release-assessment');
	release.replaceChildren();
	for (const [label, status, reason] of [
			['Score-based readiness', readiness.available === false ? null : readiness.status, readiness.reason],
			['Quality Gate', gate.status, gate.configured === false ? 'Not configured' : null],
			['Final recommendation', rec.available === false ? null : rec.status, rec.explanation],
			['Governance decision', gov.available === false ? null : gov.status, gov.eligibility]
		]) {
		const card = el('article', undefined, 'metric-card');
		card.append(el('p', label), el('h3', text(status)), el('p', text(reason)));
		release.append(card);
	}
	table('gates', [
		['Criterion', r => text(r.name ?? r.criterion ?? r.id)],
		['Status', r => typeof r.passed === 'boolean' ? (r.passed ? 'PASSED' : 'FAILED') : text(r.status)],
		['Actual', r => numeric(r.actual) ? fmt(r.actual) : text(r.actual)],
		['Expected', r => numeric(r.expected) ? fmt(r.expected) : text(r.expected)],
		['Explanation', r => text(r.reason)]
	], array(gate.results), 'No Quality Gate evaluation results available.');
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