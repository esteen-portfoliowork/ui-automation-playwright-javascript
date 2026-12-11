import {
	$,
	isNumber,
	formatNumber,
	formatText,
	getMetric,
	getRecords,
	createElement,
	setText,
	showEmpty,
	getStatusClass,
	renderTable,
	renderScoreBars
} from './data-utils.js';


// ==================================================
// 1. Render existing quality intelligence scores
// ==================================================

export function renderQualityIntelligence(data) {

	const scores = data.qualityIntelligence ?? {};

	const definitions = [{
			label: 'Execution Quality',
			key: 'qualityScore',
			source: scores.testExecutionQuality
		},
		{
			label: 'Test Stability Index',
			key: 'testStabilityIndex',
			source: scores.testStabilityIndex
		},
		{
			label: 'Lowest Module Health',
			key: 'moduleHealthScore',
			source: scores.moduleHealth
		},
		{
			label: 'Release Quality',
			key: 'releaseQualityScore',
			source: scores.releaseQuality
		}
	];

	renderScoreBars(
		'quality-chart',
		definitions.map(definition => ({
			label: definition.label,

			value: definition.source?.available === true

                ? getMetric(data, definition.key)

                : null,

			reason: definition.source?.reason ??
				'Score unavailable.'
		}))
	);
}


// ==================================================
// 2. Render release assessment cards
// ==================================================

function renderAssessmentCard(
	host,
	label,
	status,
	explanation
) {

	const card = createElement(
		'article',
		undefined,
		'metric-card'
	);

	const heading = createElement(
		'h3',
		formatText(status),
		getStatusClass(status)
	);

	card.append(
		createElement('p', label),
		heading
	);

	if (
		typeof explanation === 'string' &&
		explanation.trim()
	) {

		card.append(
			createElement('p', explanation)
		);
	}

	host.append(card);
}


// ==================================================
// 3. Render existing reasons and actions
// ==================================================

function renderTextList(id, values, message) {

	const host = $(id);

	const records = Array.isArray(values) ?
		values.filter(
			value =>
			typeof value === 'string' &&
			value.trim()
		) :
		[];

	if (!records.length) {

		showEmpty(host, message);

		return;
	}

	const list = createElement('ul');

	for (const record of records) {

		list.append(
			createElement('li', record)
		);
	}

	host.replaceChildren(list);
}


// ==================================================
// 4. Boolean presentation
// ==================================================

function formatBoolean(value) {

	if (value === true) return 'Yes';

	if (value === false) return 'No';

	return 'N/A';
}


// ==================================================
// 5. Quality Gate value formatting
// ==================================================

function formatGateValue(value) {

	if (isNumber(value)) {
		return formatNumber(value);
	}

	if (typeof value === 'boolean') {
		return formatBoolean(value);
	}

	return formatText(value);
}


// ==================================================
// 6. Release intelligence and governance
// ==================================================

export function renderReleaseAnalysis(data) {

	const readiness = data.releaseReadiness ?? {};

	const recommendation =
		data.releaseRecommendations ?? {};

	const governance =
		data.releaseGovernance ?? {};

	const gates = data.qualityGates ?? {};

	const host = $('release-assessment');

	host.replaceChildren();

	renderAssessmentCard(
		host,
		'Score-based Release Readiness',
		readiness.available === true
            ? readiness.status
            : null,
		readiness.reason
	);

	renderAssessmentCard(
		host,
		'Quality Gate',
		gates.status,
		gates.configured === false ?
		'Quality Gates are not configured.' :
		null
	);

	renderAssessmentCard(
		host,
		'Final Release Recommendation',
		recommendation.available === true
			? recommendation.status
			: null,
		recommendation.explanation
	);

	renderAssessmentCard(
		host,
		'Release Governance',
		governance.available === true
            ? governance.status
            : null,
		governance.eligibility
	);

	// Existing release quality score only.

	renderScoreBars(
		'release-quality-chart',
		[{
			label: 'Release Quality Score',

			value: readiness.available === true
                ? getMetric(data, 'releaseQualityScore')
				: null,

			reason: readiness.reason
		}]
	);

	renderTable(
		'gates',
		[
			[
				'Criterion',
				row => formatText(
					row.name ??
					row.criterion ??
					row.id
				)
			],
			[
				'Status',
				row => formatText(
					row.status ??
					(
						typeof row.passed === 'boolean' ?
						row.passed ?
						'PASSED' :
						'FAILED' :
						null
					)
				)
			],
			[
				'Actual',
				row => formatGateValue(row.actual)
			],
			[
				'Expected',
				row => formatGateValue(row.expected)
			],
			[
				'Explanation',
				row => formatText(
					row.reason ??
					row.message
				)
			]
		],
		getRecords(gates.results),
		'No Quality Gate evaluation results available.'
	);

	renderTextList(
		'recommendation-reasons',
		recommendation.available === true
            ? recommendation.reasons
            : [],
		'No recommendation reasons available.'
	);

	renderTextList(
		'recommendation-actions',
		recommendation.available === true
            ? recommendation.actions
            : [],
		'No recommended actions available.'
	);

	// Governance data must be explicitly available.
    const governanceAvailable =
        governance.available === true;

	setText(
		'governance-eligibility',
		governanceAvailable ?
		formatText(governance.eligibility) :
		'N/A'
	);

	setText(
		'governance-blocked',
		governanceAvailable ?
		formatBoolean(governance.blocked) :
		'N/A'
	);

	setText(
		'governance-exception',
		governanceAvailable ?
		formatBoolean(
			governance.exceptionAccepted
		) :
		'N/A'
	);

	// The website has no deployment authority.

	setText(
		'deployment-authorization',
		'Disabled'
	);

	setText(
		'automatic-deployment',
		'Disabled'
	);

	// Surface invalid governance flags rather
	// than silently hiding a contract violation.

	// ==================================================
    // Governance Contract Validation
    // ==================================================

    const warning = $('governance-warning');

    const invalidAuthorization =

        data.releaseGovernance != null &&

        (
            governance.deploymentAuthorization !== false ||

            governance.automaticDeployment !== false
        );


    if (invalidAuthorization) {

        console.error(
            'Invalid governance authorization flags detected.'
        );
    }

    if (warning) {

        warning.hidden = !invalidAuthorization;

        warning.textContent = invalidAuthorization

            ? 'Invalid or missing governance authorization flags detected in the reporting dataset.'

            : '';
    } else {

        console.warn(
            'Dashboard element not found: governance-warning'
        );
    }
}