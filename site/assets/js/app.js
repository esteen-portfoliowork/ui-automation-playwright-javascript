'use strict';

// ==================================================
// 1. Import Shared Presentation Utilities
// ==================================================

import {

	$,
	isNumber,
	formatNumber,
	formatText,
	formatDate,
	getMetric,
	setText,
	safeRender

} from './dashboard/data-utils.js';

// ==================================================
// 2. Import Dashboard Validation
// ==================================================

import {

	validateDashboardData

} from './dashboard/dashboard-validation.js';

// ==================================================
// 3. Import Dashboard State Management
// ==================================================

import {

	DASHBOARD_STATES,
	setDashboardState,
	getDashboardAvailability,
	renderSourceAvailability,
	renderDashboardWarnings

} from './dashboard/dashboard-state.js';

// ==================================================
// 4. Import Dashboard Visualization Modules
// ==================================================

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

// ==================================================
// 5. Dashboard Configuration
// ==================================================

const DASHBOARD_URL =
	'./data/dashboard.json';


const REQUEST_TIMEOUT_MS =
	15000;


let isLoading = false;

// ==================================================
// 6. Render Execution Context
// ==================================================

function renderExecutionContext(data) {

	const execution = data.execution ?? {};


	const mapping = {

		'context-run-number': 'runNumber',

		'context-event': 'eventName',

		'context-environment': 'environment',

		'context-browser': 'browser',

		'context-tag': 'executedTag',

		'context-repository': 'repository'
	};


	for (
		const [id, key] of Object.entries(mapping)
	) {

		setText(

			id,

			formatText(execution[key])
		);
	}


	setText(

		'execution-duration',

		formatText(
			getMetric(data, 'executionDuration')
		)
	);


	setText(

		'latest-execution',

		formatDate(

			execution.completedAt ??

			getMetric(
				data,
				'latestExecutionTimestamp'
			)
		)
	);


	setText(

		'generated-at',

		formatDate(data.generatedAt)
	);
}

// ==================================================
// 7. Render Execution and Quality Metrics
// ==================================================

function renderMetricCards(data) {

	const mapping = {

		// Execution metrics

		'total-tests': 'total',

		'passed-tests': 'passed',

		'failed-tests': 'failed',

		'flaky-tests': 'flaky',

		'skipped-tests': 'skipped',

		'pass-rate': 'passRate',


		// Quality intelligence

		'quality-score': 'qualityScore',

		'test-stability': 'testStabilityIndex',

		'module-health': 'moduleHealthScore',

		'module-risk': 'moduleRiskScore',

		'release-quality': 'releaseQualityScore'
	};

	for (
		const [id, key] of Object.entries(mapping)
	) {

		const value = getMetric(data, key);


		const suffix =

			key === 'passRate'

			?
			'%'

			:
			'';


		setText(

			id,

			formatNumber(value, suffix)
		);
	}
}


// ==================================================
// 8. Render Score Availability Explanations
// ==================================================

function renderScoreReasons(data) {

	const scores =
		data.qualityIntelligence ?? {};


	const definitions = [

		[
			'quality-score',
			'qualityScore',
			scores.testExecutionQuality
		],

		[
			'test-stability',
			'testStabilityIndex',
			scores.testStabilityIndex
		],

		[
			'module-health',
			'moduleHealthScore',
			scores.moduleHealth
		],

		[
			'release-quality',
			'releaseQualityScore',
			scores.releaseQuality
		]
	];


	for (
		const [id, key, source] of definitions
	) {

		const value = getMetric(data, key);


		const reason =

			typeof source?.reason === 'string' &&

			source.reason.trim()

			?
			source.reason

			:
			'Score unavailable.';


		setText(

			`${id}-reason`,

			isNumber(value)

			?
			''

			:
			reason
		);
	}
}


// ==================================================
// 9. Render Dashboard Visualizations
// ==================================================

function renderDashboard(data) {

	const results = [];


	// ---------- Execution Context ----------

	results.push(

		safeRender(

			'Execution Context',

			() => renderExecutionContext(data)
		)
	);


	// ---------- Metric Cards ----------

	results.push(

		safeRender(

			'Execution and Quality Metrics',

			() => renderMetricCards(data)
		)
	);


	// ---------- Availability Reasons ----------

	results.push(

		safeRender(

			'Score Availability Explanations',

			() => renderScoreReasons(data)
		)
	);


	// ---------- Execution Distribution ----------

	results.push(

		safeRender(

			'Execution Distribution',

			() => renderExecutionDistribution(data),

			['distribution']
		)
	);


	// ---------- Quality Intelligence ----------

	results.push(

		safeRender(

			'Quality Intelligence',

			() => renderQualityIntelligence(data),

			['quality-chart']
		)
	);


	// ---------- Application Health ----------

	results.push(

		safeRender(

			'Application Health',

			() => renderApplicationHealth(data),

			[
				'application-chart',
				'applications'
			]
		)
	);


	// ---------- Module Analysis ----------

	results.push(

		safeRender(

			'Module Analysis',

			() => renderModuleAnalysis(data),

			[
				'module-chart',
				'modules'
			]
		)
	);


	// ---------- Risk Analysis ----------

	results.push(

		safeRender(

			'Risk Analysis',

			() => renderRiskAnalysis(data),

			['risks']
		)
	);


	// ---------- Release Analysis ----------

	results.push(

		safeRender(

			'Release Analysis',

			() => renderReleaseAnalysis(data),

			[
				'release-assessment',
				'release-quality-chart',
				'gates',
				'recommendation-reasons',
				'recommendation-actions'
			]
		)
	);


	return results;
}


// ==================================================
// 10. Fetch Dashboard Data
// ==================================================

async function fetchDashboardData() {

	const controller =
		new AbortController();


	const timeout = setTimeout(

		() => controller.abort(),

		REQUEST_TIMEOUT_MS
	);


	try {

		const response = await fetch(

			DASHBOARD_URL,

			{

				cache: 'no-store',

				signal: controller.signal
			}
		);


		// ---------- Missing Dataset ----------

		if (response.status === 404) {

			throw new Error(

				'Dashboard reporting dataset was not found.'
			);
		}


		// ---------- HTTP Errors ----------

		if (!response.ok) {

			throw new Error(

				`Dashboard request failed: HTTP ${response.status}`
			);
		}


		// ---------- Parse JSON ----------

		try {

			return await response.json();

		} catch (error) {

			if (error.name === 'AbortError') {

				throw error;
			}

			throw new Error(

				'Dashboard reporting dataset contains invalid JSON.'
			);
		}

	} catch (error) {

		if (error.name === 'AbortError') {

			throw new Error(

				'Dashboard request timed out. Please retry.'
			);
		}

		throw error;

	} finally {

		clearTimeout(timeout);
	}
}


// ==================================================
// 11. Reset Previous Reporting State
// ==================================================

function resetReportingState() {

	const sources = $('reporting-sources');

	if (sources) {

		sources.replaceChildren();
	}


	setText(

		'reporting-source-summary',

		'Reporting source availability is unknown.'
	);


	renderDashboardWarnings([]);
}


// ==================================================
// 12. Load and Validate Dashboard
// ==================================================

async function loadDashboard() {

	// Prevent concurrent requests.

	if (isLoading) {

		return;
	}


	isLoading = true;


	try {

		// ---------- Loading State ----------

		setDashboardState(
			DASHBOARD_STATES.LOADING
		);


		resetReportingState();


		// ---------- Retrieve Reporting Data ----------

		const data =
			await fetchDashboardData();


		// ---------- Validate Dashboard Contract ----------

		const validation =
			validateDashboardData(data);


		if (!validation.valid) {

			console.error(

				'Dashboard validation errors:',

				validation.errors
			);


			throw new Error(

				'Dashboard reporting data failed validation.'
			);
		}


		// ---------- Reporting Source Availability ----------

		renderSourceAvailability(data);


		// ---------- Determine Availability ----------

		const availability =
			getDashboardAvailability(data);


		// ---------- Collect Warnings ----------

		const warnings = [
			...validation.warnings
		];


		// ---------- No Available Sources ----------

		if (
			availability ===
			DASHBOARD_STATES.UNAVAILABLE
		) {

			renderDashboardWarnings(warnings);


			setDashboardState(

				DASHBOARD_STATES.UNAVAILABLE
			);


			return;
		}


		// ---------- Render Available Data ----------

		const results =
			renderDashboard(data);


		// ---------- Identify Rendering Failures ----------

		const failures = results.filter(

			result => result.success === false
		);


		for (const failure of failures) {

			warnings.push(

				`${failure.section} could not be displayed.`
			);
		}


		// ---------- Display Warnings ----------

		renderDashboardWarnings(warnings);


		// ---------- Final Dashboard State ----------

		if (
			availability === DASHBOARD_STATES.PARTIAL ||

			failures.length > 0 ||

			warnings.length > 0
		) {

			setDashboardState(

				DASHBOARD_STATES.PARTIAL,

				'Some reporting data or dashboard sections are unavailable. Review the reporting source status and warnings.'
			);

		} else {

			setDashboardState(

				DASHBOARD_STATES.AVAILABLE
			);
		}

	} catch (error) {

		console.error(

			'Dashboard loading failed:',

			error
		);


		resetReportingState();


		setDashboardState(

			DASHBOARD_STATES.ERROR,

			error instanceof Error

			?
			error.message

			:
			'An unexpected dashboard error occurred.'
		);

	} finally {

		isLoading = false;
	}
}


// ==================================================
// 13. Initialize Dashboard
// ==================================================

function initializeDashboard() {

	const retry = $('dashboard-retry');


	if (retry) {

		retry.addEventListener(

			'click',

			loadDashboard
		);
	}


	loadDashboard();
}


// ==================================================
// Initialize dashboard
// ==================================================

document.addEventListener(
    'DOMContentLoaded',
    () => {

        // Retry failed reporting requests.
        const retryButton =
            document.getElementById('dashboard-retry');

        retryButton?.addEventListener(
            'click',
            loadDashboard
        );

        // Refresh existing reporting data.
        const refreshButton =
            document.getElementById('reload-dashboard');

        refreshButton?.addEventListener(
            'click',
            loadDashboard
        );

        // Initial dashboard loading.
        loadDashboard();

    }
);