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

import {

    renderPortalRegression

} from './dashboard/portal-regression.js';

import {

    initializeReleaseArchives

} from './dashboard/release-archives.js';

import {

	initializeDetailedReports,
    initializeHistoricalReports

} from './dashboard/detailed-reports.js';

import {

    initializeMultiSuiteDashboard

} from './dashboard/multi-suite-dashboard.js';

import {

    initializeSuiteResultViews

} from './dashboard/suite-result-views.js';

import {

    initializeHistoricalExecutionViews

} from './dashboard/historical-execution-views.js';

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
			[
				'risk-chart',
				'risks'
			]
		)
	);

    // ---------- Reporting Portal Regression ----------

    results.push(

        safeRender(

            'Reporting Portal Regression',

            () => renderPortalRegression(

                $('portal-regression-content'),

                data.reportingSuites?.reportingPortal ?? null
            ),

            ['portal-regression-content']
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
// Clear previously rendered dashboard reporting data
// ==================================================

function clearDashboard() {

    // --------------------------------------------------
    // 1. Reset execution metrics and quality scores
    // --------------------------------------------------

    const metricIds = [

        'total-tests',

        'passed-tests',

        'failed-tests',

        'flaky-tests',

        'skipped-tests',

        'pass-rate',

        'quality-score',

        'execution-duration',

        'latest-execution',

        'test-stability',

        'module-health',

        'module-risk',

        'release-quality',

        'generated-at'

    ];

    for (const id of metricIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent = 'N/A';

        }

    }


    // --------------------------------------------------
    // 2. Reset metric availability explanations
    // --------------------------------------------------

    const reasonIds = [

        ...metricIds.map(id => `${id}-reason`)

    ];

    for (const id of reasonIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent =
                'Reporting data unavailable.';

        }

    }


    // --------------------------------------------------
    // 3. Reset execution context
    // --------------------------------------------------

    const contextIds = [

        'context-run-number',

        'context-event',

        'context-environment',

        'context-browser',

        'context-tag',

        'context-repository'

    ];

    for (const id of contextIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent = 'N/A';

        }

    }


    // --------------------------------------------------
    // 4. Clear charts, tables and release assessments
    // --------------------------------------------------

    const reportingContainerIds = [

        'distribution',

        'quality-chart',

        'application-chart',

        'applications',

        'module-chart',

        'modules',

        'risk-chart',

        'risks',

        'release-assessment',

        'release-quality-chart',

        'gates',

        'recommendation-reasons',

        'recommendation-actions'

    ];

    for (const id of reportingContainerIds) {

        const element =
            document.getElementById(id);

        if (!element) continue;

        // Create an explicit unavailable state.

        const message =
            document.createElement('p');

        message.className = 'empty-state';

        message.textContent =
            'Reporting data unavailable.';

        // Remove previously rendered content.

        element.replaceChildren(message);

    }


    // --------------------------------------------------
    // 5. Reset module and risk result counts
    // --------------------------------------------------

    const resultCountIds = [

        'module-result-count',

        'risk-result-count'

    ];

    for (const id of resultCountIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent =
                'Reporting data unavailable.';

        }

    }


    // --------------------------------------------------
    // 6. Reset release governance information
    // --------------------------------------------------

    const governanceIds = [

        'governance-eligibility',

        'governance-blocked',

        'governance-exception'

    ];

    for (const id of governanceIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent = 'N/A';

        }

    }


    // --------------------------------------------------
    // 7. Preserve governance safety restrictions
    // --------------------------------------------------

    const authorizationIds = [

        'deployment-authorization',

        'automatic-deployment'

    ];

    for (const id of authorizationIds) {

        const element =
            document.getElementById(id);

        if (element) {

            element.textContent = 'Disabled';

        }

    }


    // --------------------------------------------------
    // 8. Clear previous governance warnings
    // --------------------------------------------------

    const governanceWarning =
        document.getElementById('governance-warning');

    if (governanceWarning) {

        governanceWarning.hidden = true;

        governanceWarning.textContent = '';

    }


    // --------------------------------------------------
    // 9. Remove handlers referencing previous data
    // --------------------------------------------------

    const controlIds = [

        'distribution-mode',

        'application-filter',

        'health-filter',

        'module-search',

        'module-sort',

        'score-mode',

        'reset-module-filters',

        'risk-level-filter',

        'risk-limit'

    ];

    for (const id of controlIds) {

        const element =
            document.getElementById(id);

        if (!element) continue;

        element.onchange = null;

        element.oninput = null;

        element.onclick = null;

    }


    
    // --------------------------------------------------
    // 10. Reset module search input
    // --------------------------------------------------

    const moduleSearch =
        document.getElementById('module-search');

    if (moduleSearch) {

        moduleSearch.value = '';

    }

    // --------------------------------------------------
    // 11. Reset Reporting Portal regression results
    // --------------------------------------------------

    renderPortalRegression(

        $('portal-regression-content'),

        null
    );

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

		// Remove previous reporting data and handlers.
		clearDashboard();

		// Reset reporting source information and warnings.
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

		// Clear previously rendered reporting data.
		clearDashboard();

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
// 13. Initialize Application Analytics Dashboard
// ==================================================

function initializeDashboard() {

    // Connect retry action.

    const retryButton = $('dashboard-retry');

    retryButton?.addEventListener(

        'click',

        loadDashboard
    );


    // Connect refresh action.

    const refreshButton = $('reload-dashboard');

    refreshButton?.addEventListener(

        'click',

        loadDashboard
    );


    // Perform initial dashboard loading.

    loadDashboard();
}

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeDashboard,

        { once: true }
    );

} else {

    initializeDashboard();
}


// ==================================================
// 14. Initialize Release Archives
// ==================================================

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeReleaseArchives,

        { once: true }
    );

} else {

    initializeReleaseArchives();
}


// ==================================================
// 15. Initialize Detailed and Historical Reports
// ==================================================

// Report links are independent of dashboard
// analytics availability.

function initializeReportNavigation() {

    initializeDetailedReports();

    initializeHistoricalReports();
}

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeReportNavigation,

        { once: true }
    );

} else {

    initializeReportNavigation();
}


// ==================================================
// 16. Initialize Official Multi-Suite Dashboard
//     and Dedicated Test Suite Result Views
// ==================================================

let isOfficialResultsLoading = false;

// ---------- Load Official Reporting Results ----------

async function loadOfficialSuiteResults() {

    // Prevent concurrent refresh requests.

    if (isOfficialResultsLoading) {

        return;
    }

    isOfficialResultsLoading = true;

    const refreshButton =
        $('refresh-multi-suite');

    if (refreshButton) {

        refreshButton.disabled = true;
    }

    try {

        // Load both official reporting datasets independently.

        const results = await Promise.allSettled([

            Promise.resolve().then(
                () => initializeMultiSuiteDashboard()
            ),

            Promise.resolve().then(
                () => initializeSuiteResultViews()
            )
        ]);

        // ---------- Handle Independent Loading Failures ----------

        const sections = [

            {
                name: 'Official Multi-Suite Dashboard',
                containerId: 'multi-suite-content'
            },

            {
                name: 'Dedicated Test Suite Result Views',
                containerId: 'suite-result-views-content'
            }
        ];

        results.forEach((result, index) => {

            if (result.status !== 'rejected') {

                return;
            }

            const section = sections[index];

            console.error(

                `${section.name} initialization failed:`,

                result.reason
            );

            const container =
                $(section.containerId);

            if (container) {

                container.dataset.state = 'error';

                const message =
                    document.createElement('p');

                message.className = 'empty-state';

                message.textContent =
                    'Official reporting data could not be loaded. Please refresh the official results.';

                container.replaceChildren(message);
            }
        });

    } finally {

        // Restore the refresh action.

        isOfficialResultsLoading = false;

        if (refreshButton) {

            refreshButton.disabled = false;
        }
    }
}

// ---------- Initialize Official Reporting ----------

function initializeOfficialSuiteResults() {

    const refreshButton =
        $('refresh-multi-suite');

    // Connect the shared official results refresh action.

    refreshButton?.addEventListener(

        'click',

        loadOfficialSuiteResults
    );

    // Perform initial official results loading.

    loadOfficialSuiteResults();
}

// ---------- DOM Initialization ----------

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeOfficialSuiteResults,

        { once: true }
    );

} else {

    initializeOfficialSuiteResults();
}

// ==================================================
// 17. Initialize Historical Execution and Release
//     Reporting Views
// ==================================================

// Historical execution reporting is independent of
// application analytics, latest official suite results,
// detailed report navigation and release archives.

async function initializeHistoricalReporting() {

    try {

        await initializeHistoricalExecutionViews();

    } catch (error) {

        console.error(

            'Historical execution views initialization failed:',

            error
        );

        // ---------- Historical Reporting Error State ----------

        const message =
            $('history-message');

        const controls =
            $('history-controls');

        const chart =
            $('history-chart');

        const table =
            $('history-table');

        // Display an explicit unavailable message.

        if (message) {

            message.textContent =
                'Historical execution reporting data could not be loaded.';
        }

        // Prevent interaction with unavailable data.

        if (controls) {

            controls.hidden = true;
        }

        // Remove previously rendered historical charts.

        if (chart) {

            chart.replaceChildren();
        }

        // Remove previously rendered historical results.

        if (table) {

            table.replaceChildren();
        }
    }
}

// ---------- DOM Initialization ----------

if (document.readyState === 'loading') {

    document.addEventListener(

        'DOMContentLoaded',

        initializeHistoricalReporting,

        { once: true }
    );

} else {

    initializeHistoricalReporting();
}