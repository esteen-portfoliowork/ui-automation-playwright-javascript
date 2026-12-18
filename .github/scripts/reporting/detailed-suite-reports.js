// Detailed HTML evidence for the three official QA suites.
// Public report files must be reviewed before enabling Pages publication.
const fs = require('node:fs');
const path = require('node:path');
const {
    createPublicationIdentity,
    SUITE_IDS
} = require('../core/suite-execution');
const {
    readStructuredResults,
    createIntegrationMetrics
} = require('../core/reporting-integration-results');
const {
    validateSuiteResult
} = require('./generate-multi-suite-manifest');
const assert = require('node:assert/strict');

function readJson(file) {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function escapeHtml(value) {
    return String(value ?? 'N/A').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#39;'
    })[char]);
}

function requireFile(file) {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size === 0) {
        throw new Error('Missing, empty or unsafe report file: ' + file);
    }
}

function reportDirectory(suiteId) {
    if (!SUITE_IDS.includes(suiteId)) throw new Error('Unknown suite.');
    return suiteId === 'reporting-integration' ? 'node-html-report' : 'allure-report';
}

function validateDetailedEvidence(suiteDirectory, suiteId) {
    const directory = path.join(suiteDirectory, reportDirectory(suiteId));
    requireFile(path.join(directory, 'index.html'));

    if (suiteId !== 'reporting-integration') {
        const raw = path.join(suiteDirectory, 'allure-results');
        const files = fs.readdirSync(raw).filter(name => name.endsWith('-result.json'));
        if (!files.length) throw new Error('No Allure test results: ' + suiteId);
        for (const file of files) {
            const fullPath = path.join(raw, file);
            requireFile(fullPath);
            const result = readJson(fullPath);
            if (typeof result.uuid !== 'string' || !result.uuid ||
                typeof result.name !== 'string' || !result.name) {
                throw new Error('Invalid Allure result: ' + file);
            }
        }
        // Allure 2 uses these static assets. Copy the entire report, not only index.html.
        requireFile(path.join(directory, 'app.js'));
        requireFile(path.join(directory, 'styles.css'));
        const summary = readJson(path.join(directory, 'widgets', 'summary.json'));
        if (!Number.isSafeInteger(summary.statistic?.total) ||
            summary.statistic.total <= 0) throw new Error('Empty Allure HTML report: ' + suiteId);
    }
    return directory;
}

function generateNodeHtml({ suiteDirectory, context }) {
    const suite = readJson(path.join(suiteDirectory, 'suite-result.json'));
    validateSuiteResult(suite, createPublicationIdentity(context));
    if (suite.suiteId !== 'reporting-integration' || suite.runner !== 'node' ||
        !['PASSED', 'FAILED'].includes(suite.status)) {
        throw new Error('Reporting Integration did not complete normally.');
    }
    const results = readStructuredResults(path.join(suiteDirectory, 'results.json'));
    assert.deepStrictEqual(createIntegrationMetrics(results), suite.metrics,
        'Node HTML metrics do not match the official suite result.');
    const e = escapeHtml;
    const summary = Object.entries(results.summary)
        .filter(([key]) => ['total','passed','failed','skipped','cancelled','todo','durationMs'].includes(key))
        .map(([key, value]) => '<li><strong>' + e(key) + ':</strong> ' + e(value) + '</li>')
        .join('');
    const rows = results.tests.map(test => '<tr><td>' + e(test.name) +
        '</td><td>' + e(test.file) + '</td><td>' + e(test.status) +
        '</td><td>' + e(test.durationMs) + '</td><td>' +
        e(test.skipReason ?? test.todoReason ?? test.failure?.failureType ?? test.failure?.code) +
        '</td></tr>').join('\n');
    const errors = results.executionErrors.map(error =>
        '<li>' + e(error.name) + ' — ' + e(error.kind) + ' — ' +
        e(error.failure?.failureType) + '</li>').join('');
    // Deliberately exclude raw stack traces, assertion messages, logs and TAP
    // from public HTML. Full evidence remains in attempt-scoped CI artifacts.
    const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>Reporting Integration Test Results</title><style>' +
        'body{font:16px system-ui,sans-serif;margin:2rem;color:#17251d}' +
        'table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.65rem;border:1px solid #bbc9bf;overflow-wrap:anywhere}th{background:#e3efe6}ul{line-height:1.7}.table{overflow-x:auto}' +
        '</style></head><body><main><h1>Reporting Integration Test Results</h1>' +
        '<p>Node.js ' + e(results.nodeVersion) + ' · ' + e(suite.status) + '</p>' +
        '<p>Publication: ' + e(suite.publicationId) + ' · ' + e(suite.executionType) +
        ' · Completed: ' + e(suite.completedAt) + '</p><h2>Summary</h2><ul>' + summary +
        '</ul><h2>Individual tests</h2><div class="table"><table><thead><tr>' +
        '<th scope="col">Test</th><th scope="col">File</th><th scope="col">Status</th>' +
        '<th scope="col">Duration (ms)</th><th scope="col">Diagnostic category</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div><h2>Execution errors</h2>' +
        (errors ? '<ul>' + errors + '</ul>' : '<p>No execution errors recorded.</p>') +
        '<p>Raw failure messages, stack traces and TAP evidence remain in the official Actions artifact.</p>' +
        '</main></body></html>\n';
    const destination = path.join(suiteDirectory, 'node-html-report');
    if (fs.existsSync(destination)) throw new Error('Node HTML output already exists.');
    fs.mkdirSync(destination);
    fs.writeFileSync(path.join(destination, 'index.html'), html, 'utf8');
    return validateDetailedEvidence(suiteDirectory, suite.suiteId);
}

if (require.main === module) {
    try {
        const suiteId = process.argv[2];
        const root = path.resolve(__dirname, '../../../official-reporting-results');
        const suiteDirectory = path.join(root, 'suites', suiteId);
        if (!SUITE_IDS.includes(suiteId)) throw new Error('Unknown suite.');
        const context = readJson(path.join(root, 'execution-context.json'));
        const suite = readJson(path.join(suiteDirectory, 'suite-result.json'));
        validateSuiteResult(suite, createPublicationIdentity(context));
        if (suite.suiteId !== suiteId || !['PASSED', 'FAILED'].includes(suite.status)) {
            throw new Error('Suite is not complete.');
        }
        const output = suiteId === 'reporting-integration'
            ? generateNodeHtml({ suiteDirectory, context })
            : validateDetailedEvidence(suiteDirectory, suiteId);
        console.log('Detailed report validated:', output);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { escapeHtml, readJson, reportDirectory, validateDetailedEvidence, generateNodeHtml };
