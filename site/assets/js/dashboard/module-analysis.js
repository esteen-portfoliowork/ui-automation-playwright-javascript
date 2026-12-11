import {
	$,
	isScore,
	formatNumber,
	formatText,
	getRecords,
	setText,
	showEmpty,
	renderTable,
	renderScoreBars
} from './data-utils.js';


// ==================================================
// 1. Application health visualization
// ==================================================

export function renderApplicationHealth(data) {

	const available =
		data.applicationHealth?.available !== false;

	const applications = available ?
		getRecords(
			data.applicationHealth?.applications
		) :
		[];

	renderScoreBars(
		'application-chart',
		applications.map(application => ({
			label: formatText(
				application.application
			),
			value: application.moduleHealthScore
		}))
	);

	renderTable(
		'applications',
		[
			[
				'Application',
				row => formatText(row.application)
			],
			[
				'Total Tests',
				row => formatNumber(row.total)
			],
			[
				'Pass Rate',
				row => formatNumber(row.passRate, '%')
			],
			[
				'Module Health',
				row => formatNumber(
					row.moduleHealthScore
				)
			],
			[
				'Health Status',
				row => formatText(
					row.moduleHealthStatus
				)
			],
			[
				'Highest Risk Module',
				row => formatText(
					row.highestRiskModule
				)
			]
		],
		applications,
		available ?
		'No application health records.' :
		'Application health unavailable.'
	);
}


// ==================================================
// 2. Retrieve module records
// ==================================================

export function getModules(data) {

	if (
		data.qualityIntelligence
		?.moduleHealth
		?.available === false
	) {
		return [];
	}

	return getRecords(
		data.riskAnalysis?.modules ??
		data.qualityIntelligence
		?.moduleHealth
		?.modules
	);
}


// ==================================================
// 3. Sort scores while preserving unavailable values
// ==================================================

function compareScores(a, b, direction) {

	if (!isScore(a) && !isScore(b)) {
		return 0;
	}

	if (!isScore(a)) {
		return 1;
	}

	if (!isScore(b)) {
		return -1;
	}

	return direction === 'asc' ?
		a - b :
		b - a;
}


// ==================================================
// 4. Populate filter options
// ==================================================

function populateOptions(
	select,
	values,
	defaultLabel
) {

	select.replaceChildren(
		new Option(defaultLabel, '')
	);

	const unique = [
		...new Set(
			values.filter(
				value =>
				typeof value === 'string' &&
				value.trim()
			)
		)
	].sort();

	for (const value of unique) {

		select.add(
			new Option(value, value)
		);
	}
}


// ==================================================
// 5. Interactive module analysis
// ==================================================

export function renderModuleAnalysis(data) {

	const modules = getModules(data);

	const application = $('application-filter');
	const health = $('health-filter');
	const search = $('module-search');
	const sort = $('module-sort');
	const mode = $('score-mode');
	const reset = $('reset-module-filters');

	populateOptions(
		application,
		modules.map(module => module.application),
		'All Applications'
	);

	populateOptions(
		health,
		modules.map(module => module.healthStatus),
		'All Statuses'
	);

	const columns = [
		[
			'Application',
			row => formatText(row.application)
		],
		[
			'Module',
			row => formatText(row.module)
		],
		[
			'Health Score',
			row => formatNumber(row.healthScore)
		],
		[
			'Health Status',
			row => formatText(row.healthStatus)
		],
		[
			'Risk Score',
			row => formatNumber(row.riskScore)
		],
		[
			'Risk Level',
			row => formatText(row.riskLevel)
		]
	];

	function render() {

		const keyword = search.value
			.trim()
			.toLowerCase();

		// Filter a new array instead of mutating
		// the original reporting dataset.

		const filtered = modules.filter(module => {

			const applicationMatches = !application.value ||
				module.application === application.value;

			const healthMatches = !health.value ||
				module.healthStatus === health.value;

			const searchable =
				`${module.application ?? ''} ${
                    module.module ?? ''
                }`.toLowerCase();

			const searchMatches = !keyword ||
				searchable.includes(keyword);

			return applicationMatches &&
				healthMatches &&
				searchMatches;
		});

		filtered.sort((a, b) => {

			switch (sort.value) {

				case 'health-asc':
					return compareScores(
						a.healthScore,
						b.healthScore,
						'asc'
					);

				case 'health-desc':
					return compareScores(
						a.healthScore,
						b.healthScore,
						'desc'
					);

				case 'name':
					return String(a.module ?? '')
						.localeCompare(
							String(b.module ?? '')
						);

				default:
					return compareScores(
						a.riskScore,
						b.riskScore,
						'desc'
					);
			}
		});

		setText(
			'module-result-count',
			`${filtered.length} of ${
                modules.length
            } modules displayed`
		);

		if (!filtered.length) {

			const message = modules.length ?
				'No modules match the selected filters.' :
				'No module health records available.';

			showEmpty(
				$('module-chart'),
				message
			);

			showEmpty(
				$('modules'),
				message
			);

			return;
		}

		renderTable(
			'modules',
			columns,
			filtered
		);

		renderScoreBars(
			'module-chart',
			filtered.map(module => ({
				label: `${formatText(module.application)} / ${
                        formatText(module.module)
                    }`,

				value: module[mode.value]
			}))
		);
	}

	// Assign handlers instead of repeatedly adding
	// listeners when the dashboard reloads.

	application.onchange = render;
	health.onchange = render;
	search.oninput = render;
	sort.onchange = render;
	mode.onchange = render;

	reset.onclick = () => {

		application.value = '';
		health.value = '';
		search.value = '';
		sort.value = 'risk-desc';
		mode.value = 'healthScore';

		render();
	};

	render();
}