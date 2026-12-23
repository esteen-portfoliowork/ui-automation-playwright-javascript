// Independent report-link catalog. Never trust arbitrary report URLs.
const SUITES = [
    { id: 'end-to-end', title: 'End-to-End', format: 'ALLURE', label: 'Open End-to-End Allure Report' },
    { id: 'reporting-integration', title: 'Reporting Integration', format: 'NODE_HTML', label: 'Open Reporting Integration HTML Report' },
    { id: 'reporting-portal', title: 'Reporting Portal', format: 'ALLURE', label: 'Open Reporting Portal Allure Report' }
];

export function validateDetailedReportCatalog(data) {
    const count = value => Number.isSafeInteger(value) && value >= 0;
    if (data?.schemaVersion !== '1.0.0' || data.available !== true ||
        typeof data.publicationId !== 'string' || !data.publicationId ||
        typeof data.repository !== 'string' || !/^[^/\s]+\/[^/\s]+$/.test(data.repository) ||
        !/^\d+$/.test(data.runId) || !/^[1-9]\d*$/.test(data.runAttempt) ||
        !/^[a-f0-9]{40}$/i.test(data.commitSha) ||
        !['SCHEDULED', 'RELEASE_TAG'].includes(data.executionType) ||
        (data.executionType === 'SCHEDULED' ? data.releaseTag !== null :
            !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(data.releaseTag)) ||
        !Number.isFinite(Date.parse(data.generatedAt)) ||
        !['PASSED', 'FAILED'].includes(data.status) ||
        !Array.isArray(data.reports) || data.reports.length !== SUITES.length) {
        return null;
    }
    const reports = [];
    for (const suite of SUITES) {
        const entries = data.reports.filter(report => report?.suiteId === suite.id);
        if (entries.length !== 1) return null;
        const report = entries[0];
        const url = 'reports/' + suite.id + '/index.html';
        if (report.format !== suite.format || report.url !== url ||
            !['PASSED', 'FAILED'].includes(report.status) ||
            !Number.isFinite(Date.parse(report.completedAt)) ||
            !count(report.total) || report.total === 0 ||
            !count(report.failed) || report.failed > report.total ||
            (report.status === 'PASSED' ? report.failed !== 0 : report.failed === 0)) {
            return null;
        }
        reports.push({ ...report, title: suite.title, label: suite.label, url });
    }
    if ((reports.some(report => report.status === 'FAILED') ? 'FAILED' : 'PASSED') !== data.status) {
        return null;
    }
    return { ...data, reports };
}

export function renderDetailedReports(container, data) {
    if (!container) return;
    container.replaceChildren();
    const catalog = validateDetailedReportCatalog(data);
    const message = document.createElement('p');
    if (!catalog) {
        message.textContent = 'Official detailed reports are unavailable.';
        container.append(message);
        return;
    }
    const type = catalog.executionType === 'RELEASE_TAG'
        ? 'Release ' + catalog.releaseTag : 'Scheduled execution';
    message.textContent = type + ' · Run ' + catalog.runId + ', attempt ' + catalog.runAttempt +
        ' · ' + catalog.status + ' · Manifest generated ' + new Date(catalog.generatedAt).toISOString();
    container.append(message);
    for (const report of catalog.reports) {
        const card = document.createElement('div');
        card.className = 'feature-card';
        const title = document.createElement('h3');
        title.textContent = report.title;
        const details = document.createElement('p');
        details.textContent = report.status + ' · ' + report.total + ' tests · ' +
            report.failed + ' failed · Completed ' + new Date(report.completedAt).toISOString();
        const link = document.createElement('a');
        link.className = 'primary-button';
        link.href = report.url; // Exact relative path works on GitHub project Pages.
        link.textContent = report.label;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        card.append(title, details, link);
        container.append(card);
    }
}

export async function initializeDetailedReports() {
    const container = document.getElementById('detailed-report-content');
    if (!container) return;
    try {
        const response = await fetch(new URL('data/detailed-reports.json', document.baseURI), { cache: 'no-store' });
        if (!response.ok) throw new Error('Detailed reports unavailable.');
        renderDetailedReports(container, await response.json());
    } catch {
        renderDetailedReports(container, null);
    }
}

// ---------- Historical Report Availability ----------

export async function initializeHistoricalReports() {

    const link = document.getElementById(
        'historical-reports-link'
    );

    const unavailable = document.getElementById(
        'historical-reports-unavailable'
    );

    if (!link || !unavailable) {

        return;
    }

    link.hidden = true;
    unavailable.hidden = false;

    try {

        const response = await fetch(

            'reports/history/archive-catalog.json',

            {
                cache: 'no-store'
            }
        );

        if (!response.ok) {

            return;
        }

        const catalog = await response.json();

        if (
            catalog.schemaVersion !== '1.0.0' ||
            !Array.isArray(catalog.entries) ||
            catalog.entries.length === 0
        ) {

            return;
        }

        link.hidden = false;
        unavailable.hidden = true;

    } catch {

        // Historical reports are optional.
        // Do not prevent the latest reports from loading.
    }
}