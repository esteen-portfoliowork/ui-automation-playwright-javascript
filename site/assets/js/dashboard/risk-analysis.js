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
// Interactive risk analysis
// ==================================================

export function renderRiskAnalysis(data) {

    const filter = $('risk-level-filter');

    const limit = $('risk-limit');

    const available =
        data.availability?.riskAnalysis !== false;

    // Use the complete risk module dataset
    // when available.

    const modules = available
        ? getRecords(
            data.riskAnalysis?.modules ??
            data.riskAnalysis?.topRiskModules
        )
        : [];

    filter.replaceChildren(
        new Option('All Risk Levels', '')
    );

    const riskLevels = [
        ...new Set(
            modules
                .map(module => module.riskLevel)
                .filter(
                    value =>
                        typeof value === 'string' &&
                        value.trim()
                )
        )
    ].sort();

    for (const level of riskLevels) {

        filter.add(
            new Option(level, level)
        );
    }

    function render() {

        const matching = modules
            .filter(module =>
                !filter.value ||
                module.riskLevel === filter.value
            )
            .sort((a, b) => {

                const aValid = isScore(a.riskScore);
                const bValid = isScore(b.riskScore);

                if (!aValid && !bValid) return 0;
                if (!aValid) return 1;
                if (!bValid) return -1;

                return b.riskScore - a.riskScore;
            });

        // A Top N ranking requires an available
        // risk score. All Modules can include
        // unavailable scores.

        const displayed = limit.value === 'all'
            ? matching
            : matching
                .filter(
                    module => isScore(module.riskScore)
                )
                .slice(0, Number(limit.value));

        setText(
            'risk-result-count',
            `${displayed.length} of ${
                matching.length
            } matching modules displayed`
        );

        if (!displayed.length) {

            const message = available
                ? 'No matching risk records with the selected display mode.'
                : 'Risk analysis data unavailable.';

            showEmpty(
                $('risk-chart'),
                message
            );

            showEmpty(
                $('risks'),
                message
            );

            return;
        }

        renderScoreBars(
            'risk-chart',
            displayed.map(module => ({
                label:
                    `${formatText(module.application)} / ${
                        formatText(module.module)
                    }`,
                value: module.riskScore
            }))
        );

        renderTable(
            'risks',
            [
                [
                    'Application',
                    row => formatText(row.application)
                ],
                [
                    'Module',
                    row => formatText(row.module)
                ],
                [
                    'Risk Score',
                    row => formatNumber(row.riskScore)
                ],
                [
                    'Risk Level',
                    row => formatText(row.riskLevel)
                ],
                [
                    'Health Score',
                    row => formatNumber(row.healthScore)
                ],
                [
                    'Failed Tests',
                    row => formatNumber(row.failed)
                ],
                [
                    'Flaky Tests',
                    row => formatNumber(row.flaky)
                ]
            ],
            displayed
        );
    }

    filter.onchange = render;
    limit.onchange = render;

    render();
}