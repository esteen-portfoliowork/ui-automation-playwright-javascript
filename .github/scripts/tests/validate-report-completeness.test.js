const test = require('node:test');
const assert = require('node:assert/strict');

const {
    fs,
    path,
    createWorkspace,
    cleanupWorkspace,
    writeFile,
    runScript
} = require('./helpers/test-utils');

const SCRIPT = 'reporting/validate-report-completeness.js';

const REQUIRED_JSON_REPORTS = [
    'analytics.json',
    'risk-analysis.json',
    'historical-trend.json',
    'release-readiness.json',
    'quality-scoring-dashboard.json',
    'quality-gates.json'
];

const REQUIRED_MARKDOWN_REPORTS = [
    'release-readiness.md',
    'quality-scoring-dashboard.md',
    'quality-gates.md',
    'application-health-dashboard.md',
    'module-breakdown.md',
    'tag-execution-summary.md',
    'top-risk-modules.md',
    'failed-modules.md',
    'failed-tests.md',
    'flaky-tests.md',
    'slowest-module.md',
    'historical-test-trend.md',
    'report-links.md'
];

function createCompleteReportFixture(workspace) {
    for (const report of REQUIRED_JSON_REPORTS) {
        writeFile(
            workspace,
            report,
            JSON.stringify({
                generatedAt: '2026-12-08T10:00:00.000Z'
            })
        );
    }

    for (const report of REQUIRED_MARKDOWN_REPORTS) {
        writeFile(
            workspace,
            report,
            '# Valid report\n\nReport content.'
        );
    }
}

function validateReports(workspace) {
    return runScript(
        SCRIPT,
        workspace
    );
}

test('passes when all required reports are valid', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    const result = validateReports(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    assert.match(
        result.stdout,
        /passed|success|complete/i
    );
});

test('fails when a required JSON report is missing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    fs.unlinkSync(
        path.join(workspace, 'analytics.json')
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Missing JSON report: analytics\.json/
    );
});

test('fails when a JSON report contains invalid JSON', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    writeFile(
        workspace,
        'analytics.json',
        '{"applications": [ invalid'
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Invalid JSON report: analytics\.json/
    );
});

test('fails when a JSON report has an invalid top-level structure', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    writeFile(
        workspace,
        'risk-analysis.json',
        JSON.stringify([])
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Invalid JSON report: risk-analysis\.json/
    );
});

test('fails when a required Markdown report is missing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    fs.unlinkSync(
        path.join(workspace, 'historical-test-trend.md')
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Missing Markdown report: historical-test-trend\.md/
    );
});

test('fails when a Markdown report is empty', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    writeFile(
        workspace,
        'module-breakdown.md',
        '   \n\t  '
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Empty Markdown report: module-breakdown\.md/
    );
});

test('fails when a Markdown report contains the unavailable placeholder', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    writeFile(
        workspace,
        'historical-test-trend.md',
        '_Report unavailable: historical data is missing._'
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Unavailable report placeholder: historical-test-trend\.md/
    );
});

test('fails when a Markdown report contains the data unavailable placeholder', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    writeFile(
        workspace,
        'top-risk-modules.md',
        '⚪ Report data unavailable: risk analysis was not generated.'
    );

    const result = validateReports(workspace);

    assert.equal(result.status, 1);

    assert.match(
        result.stdout + result.stderr,
        /Unavailable report placeholder: top-risk-modules\.md/
    );
});

test('reports multiple completeness failures in one validation run', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    createCompleteReportFixture(workspace);

    fs.unlinkSync(
        path.join(workspace, 'analytics.json')
    );

    fs.unlinkSync(
        path.join(workspace, 'report-links.md')
    );

    writeFile(
        workspace,
        'historical-test-trend.md',
        ''
    );

    const result = validateReports(workspace);
    const output = result.stdout + result.stderr;

    assert.equal(result.status, 1);

    assert.match(output, /Missing JSON report: analytics\.json/);
    assert.match(output, /Missing Markdown report: report-links\.md/);
    assert.match(output, /Empty Markdown report: historical-test-trend\.md/);
});