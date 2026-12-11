// Shared presentation utilities.
// No reporting or quality calculations belong here.

export const $ = id =>
	document.getElementById(id);


// ==================================================
// 1. Value validation
// ==================================================

export function isNumber(value) {

	return typeof value === 'number' &&
		Number.isFinite(value);
}

export function isCount(value) {

	return Number.isInteger(value) &&
		value >= 0;
}

export function isScore(value) {

	return isNumber(value) &&
		value >= 0 &&
		value <= 100;
}


// ==================================================
// 2. Formatting
// ==================================================

export function formatNumber(value, suffix = '') {

	return isNumber(value) 
		?	value.toLocaleString() + suffix
		:	'N/A';
}

export function formatText(value) {

	if (
		typeof value !== 'string' ||
		!value.trim() ||
		value.trim().toUpperCase() === 'N/A'
	) {
		return 'N/A';
	}

	return value;
}

export function formatDate(value) {

	if (
		typeof value !== 'string' ||
		!Number.isFinite(Date.parse(value))
	) {
		return 'N/A';
	}

	return new Date(value).toLocaleString();
}


// ==================================================
// 3. Reporting availability
// ==================================================

export function getMetric(data, key) {

	if (data?.metricAvailability?.[key] !== true) {
		return null;
	}

	return data?.metrics?.[key] ?? null;
}

export function getRecords(value) {

	return Array.isArray(value) ?
		value.filter(
			item =>
			item &&
			typeof item === 'object' &&
			!Array.isArray(item)
		) :
		[];
}


// ==================================================
// 4. Safe DOM rendering
// ==================================================

export function createElement(
	tag,
	value,
	className
) {

	const element = document.createElement(tag);

	if (value !== undefined) {
		element.textContent = String(value);
	}

	if (className) {
		element.className = className;
	}

	return element;
}

export function setText(id, value) {

    const element = $(id);

    if (!element) {
        console.warn(
            `Dashboard element not found: ${id}`
        );

        return;
    }

    element.textContent = value ?? 'N/A';
}

export function showEmpty(
	host,
	message = 'Reporting data unavailable.'
) {

	host.replaceChildren(
		createElement('p', message, 'muted')
	);
}


// ==================================================
// 5. Semantic status styling
// ==================================================

export function getStatusClass(status) {

	const normalized = String(status ?? '')
		.toUpperCase();

	// Evaluate negative statuses before positive
	// statuses because NO-GO contains GO.

	if (
		/NO-GO|FAILED|CRITICAL|BLOCKED|UNHEALTHY|INELIGIBLE|UNSTABLE|NOT ELIGIBLE/
		.test(normalized)
	) {
		return 'status-negative';
	}

	if (
		/CONDITIONAL GO|NEEDS ATTENTION|REVIEW REQUIRED|WARNING|MODERATE|HIGH/
		.test(normalized)
	) {
		return 'status-warning';
	}

	if (
		/^(?:\p{Extended_Pictographic}|\uFE0F|\s)*(GO|PASSED|HEALTHY|GOOD|STABLE|LOW|ELIGIBLE|APPROVED)$/u
		.test(normalized.trim())
	) {
		return 'status-positive';
	}

	return 'status-neutral';
}


// ==================================================
// 6. Reusable table renderer
// ==================================================

export function renderTable(
	id,
	columns,
	rows,
	message
) {

	const host = $(id);

	if (!rows.length) {
		showEmpty(host, message);
		return;
	}

	const table = createElement('table');

	table.setAttribute(
		'aria-label',
		id.replaceAll('-', ' ')
	);

	const header = table
		.createTHead()
		.insertRow();

	for (const [label] of columns) {

		const th = createElement('th', label);

		th.scope = 'col';

		header.append(th);
	}

	const body = table.createTBody();

	for (const record of rows) {

		const row = body.insertRow();

		for (const [, getter] of columns) {

			row.insertCell().textContent =
				getter(record);
		}
	}

	host.replaceChildren(table);
}


// ==================================================
// 7. Reusable score chart renderer
// ==================================================

export function renderScoreBars(id, rows) {

	const host = $(id);

	host.replaceChildren();

	if (!rows.length) {

		showEmpty(host);

		return;
	}

	for (const record of rows) {

		const row = createElement(
			'div',
			undefined,
			'chart-row'
		);

		row.append(
			createElement(
				'span',
				`${record.label}: ${
                    isScore(record.value)
                        ? formatNumber(record.value) + ' / 100'
                        : 'N/A'
                }`
			)
		);

		if (isScore(record.value)) {

			const meter = createElement('meter');

			meter.min = 0;
			meter.max = 100;
			meter.value = record.value;

			meter.setAttribute(
				'aria-label',
				record.label
			);

			row.append(meter);

		} else if (record.reason) {

			row.append(
				createElement(
					'small',
					record.reason,
					'muted'
				)
			);
		}

		host.append(row);
	}
}

// ==================================================
// Safely Render Individual Dashboard Sections
// ==================================================

export function safeRender(

    sectionName,

    renderer,

    containerIds = []

) {

    try {

        renderer();

        return {

            success: true,

            section: sectionName,

            error: null
        };

    } catch (error) {

        console.error(

            `Failed to render ${sectionName}:`,

            error
        );


        // Replace affected visualizations with
        // an explicit unavailable state.

        for (const id of containerIds) {

            const host = $(id);

            if (host) {

                host.replaceChildren(

                    createElement(

                        'p',

                        'Unable to display this reporting section.',

                        'muted'
                    )
                );
            }
        }


        return {

            success: false,

            section: sectionName,

            error:
                error instanceof Error
                    ? error.message
                    : String(error)
        };
    }
}