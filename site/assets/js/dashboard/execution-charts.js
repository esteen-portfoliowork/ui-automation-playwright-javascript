import {
    $,
    isCount,
    getMetric,
    createElement,
    showEmpty
} from './data-utils.js';


// ==================================================
// Test result categories
// ==================================================

const CATEGORIES = [
    {
        key: 'passed',
        label: 'Passed',
        color: '#15803d'
    },
    {
        key: 'failed',
        label: 'Failed',
        color: '#b91c1c'
    },
    {
        key: 'flaky',
        label: 'Flaky',
        color: '#d97706'
    },
    {
        key: 'skipped',
        label: 'Skipped',
        color: '#94a3b8'
    }
];


// ==================================================
// Render execution distribution
// ==================================================

export function renderExecutionDistribution(data) {

    const host = $('distribution');

    const mode = $('distribution-mode');

    const total = getMetric(data, 'total');

    const results = CATEGORIES.map(category => ({
        ...category,
        value: getMetric(data, category.key)
    }));

    function render() {

        host.replaceChildren();

        // Reject missing or invalid counts.
        if (
            !isCount(total) ||
            !results.every(
                result => isCount(result.value)
            )
        ) {

            showEmpty(
                host,
                'Execution distribution is unavailable.'
            );

            return;
        }

        // Presentation-level consistency check.
        const sum = results.reduce(
            (result, item) => result + item.value,
            0
        );

        if (sum !== total) {

            showEmpty(
                host,
                'Test counts do not match the reported total.'
            );

            return;
        }

        if (total === 0) {

            showEmpty(
                host,
                'No tests were reported.'
            );

            return;
        }

        const layout = createElement(
            'div',
            undefined,
            'distribution-layout'
        );

        // Build doughnut chart using a CSS conic gradient.
        // These percentages are visualization proportions,
        // not replacements for reporting pass-rate metrics.

        let offset = 0;

        const segments = results
            .filter(result => result.value > 0)
            .map(result => {

                const start = offset;

                offset +=
                    result.value / total * 100;

                return `${result.color} ${start}% ${offset}%`;
            });

        const chart = createElement(
            'div',
            undefined,
            'distribution-donut'
        );

        chart.style.background =
            `conic-gradient(${segments.join(', ')})`;

        chart.setAttribute('role', 'img');

        chart.setAttribute(
            'aria-label',
            results
                .map(
                    result =>
                        `${result.label}: ${result.value}`
                )
                .join(', ')
        );

        const center = createElement(
            'div',
            undefined,
            'distribution-center'
        );

        center.append(
            createElement(
                'strong',
                total.toLocaleString()
            ),
            createElement(
                'span',
                'Total Tests'
            )
        );

        chart.append(center);

        // Accessible legend with visible values.

        const legend = createElement(
            'div',
            undefined,
            'distribution-legend'
        );

        for (const result of results) {

            const row = createElement(
                'div',
                undefined,
                'distribution-legend-row'
            );

            const swatch = createElement(
                'span',
                undefined,
                'distribution-swatch'
            );

            swatch.style.backgroundColor =
                result.color;

            swatch.setAttribute(
                'aria-hidden',
                'true'
            );

            const value =
                mode.value === 'percentage'
                    ? (
                        result.value /
                        total *
                        100
                    ).toFixed(2) + '%'
                    : result.value.toLocaleString();

            row.append(
                swatch,
                createElement('span', result.label),
                createElement('strong', value)
            );

            legend.append(row);
        }

        layout.append(chart, legend);

        host.append(layout);
    }

    mode.onchange = render;

    render();
}