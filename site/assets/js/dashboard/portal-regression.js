// Reporting Portal Regression Dashboard

// ---------- Format Available Values ----------

function formatValue(value) {

    return value === null || value === undefined

        ? 'N/A'

        : String(value);
}

// ---------- Create Metric Card ----------

function createMetricCard(label, value) {

    const card =
        document.createElement('div');

    card.className = 'portal-metric-card';

    const heading =
        document.createElement('span');

    heading.className = 'portal-metric-label';

    heading.textContent = label;

    const metric =
        document.createElement('strong');

    metric.className = 'portal-metric-value';

    metric.textContent =
        formatValue(value);

    card.append(

        heading,

        metric
    );

    return card;
}

// ---------- Validate Published Report URL ----------

function resolveReportUrl(value) {

    if (

        typeof value !== 'string' ||

        !value
    ) {

        return null;
    }

    try {

        const url = new URL(

            value,

            document.baseURI
        );

        if (

            !['https:', 'http:']
                .includes(url.protocol)
        ) {

            return null;
        }

        return url.href;

    } catch {

        return null;
    }
}

// ---------- Render Report Link ----------

function appendReportLink(

    container,

    label,

    report

) {

    const url =

        report?.available === true

            ? resolveReportUrl(report.url)

            : null;

    if (!url) {

        return;
    }

    const link =
        document.createElement('a');

    link.textContent = label;

    link.href = url;

    link.target = '_blank';

    link.rel = 'noopener noreferrer';

    link.className = 'portal-report-link';

    container.append(link);
}

// ---------- Render Portal Regression ----------

export function renderPortalRegression(

    container,

    report

) {

    if (!container) {

        return;
    }

    container.replaceChildren();

    if (

        report?.suiteId !== 'reporting-portal' ||

        report.availability?.metrics !== true
    ) {

        const message =
            document.createElement('p');

        message.textContent =

            'Reporting Portal regression results are unavailable.';

        container.append(message);

        return;
    }

    const metadata =
        document.createElement('p');

    metadata.textContent =

        `Status: ${formatValue(report.status)} | ` +

        `Data source: ${formatValue(report.execution?.dataSource)} | ` +

        `Browser: ${formatValue(report.execution?.browser)}`;

    container.append(metadata);

    const grid =
        document.createElement('div');

    grid.className = 'portal-metrics-grid';

    const metrics = report.metrics;

    const values = [

        ['Total', metrics.total],

        ['Passed', metrics.passed],

        ['Failed', metrics.failed],

        ['Flaky', metrics.flaky],

        ['Skipped', metrics.skipped],

        [

            'Pass Rate',

            metrics.passRate == null

                ? null

                : `${metrics.passRate}%`
        ]
    ];

    for (const [label, value] of values) {

        grid.append(

            createMetricCard(

                label,

                value
            )
        );
    }

    container.append(grid);

    // ---------- Failed Test Information ----------

    const failedHeading =
        document.createElement('h3');

    failedHeading.textContent =
        'Failed Dashboard Tests';

    container.append(failedHeading);

    if (!Array.isArray(report.failedTests)) {

        const message =
            document.createElement('p');

        message.textContent =
            'Failed test details are unavailable.';

        container.append(message);

    } else if (report.failedTests.length === 0) {

        const message =
            document.createElement('p');

        message.textContent =
            'No failed dashboard tests found.';

        container.append(message);

    } else {

        for (const test of report.failedTests) {

            const details =
                document.createElement('details');

            const summary =
                document.createElement('summary');

            summary.textContent =

                `${test.name} — ${test.project || 'Unknown project'}`;

            details.append(summary);

            for (const attempt of test.attempts || []) {

                const attemptHeading =
                    document.createElement('p');

                attemptHeading.textContent =

                    `Retry: ${formatValue(attempt.retry)} | ` +

                    `Status: ${formatValue(attempt.status)}`;

                details.append(attemptHeading);

                for (const error of attempt.errors || []) {

                    const message =
                        document.createElement('pre');

                    message.textContent =

                        error.message ||

                        'Failure message unavailable.';

                    details.append(message);
                }

                for (const attachment of
                    attempt.attachments || []) {

                    appendReportLink(

                        details,

                        attachment.name || 'Failure evidence',

                        attachment
                    );
                }
            }

            container.append(details);
        }
    }

    // ---------- Published Reports ----------

    const links =
        document.createElement('div');

    links.className = 'portal-report-links';

    appendReportLink(

        links,

        'View Playwright HTML Report',

        report.reports?.html
    );

    appendReportLink(

        links,

        'View JSON Results',

        report.reports?.json
    );

    if (links.childElementCount > 0) {

        container.append(links);

    } else {

        const message =
            document.createElement('p');

        message.textContent =

            'Hosted report links are not yet available.';

        container.append(message);
    }
}