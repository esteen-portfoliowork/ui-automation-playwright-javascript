const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
    createSuiteResult, createPublicationIdentity
} = require('../core/suite-execution');
const {
    buildStructuredResults, createIntegrationMetrics
} = require('../core/reporting-integration-results');
const {
    generateNodeHtml, validateDetailedEvidence
} = require('../reporting/detailed-suite-reports');
const { buildMultiSuiteManifest } = require('../reporting/generate-multi-suite-manifest');
const { prepareOfficialReportSite } = require('../reporting/prepare-official-report-site');
const CONFIG = require('../../config/reporting-suites.json');

function write(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
}

function fixture(t, { failed = false, release = false } = {}) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detailed-reports-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const root = path.join(rootDir, 'official-reporting-results');
    const context = {
        repository: 'example/qa-framework', runId: '123', runAttempt: '2',
        commitSha: 'a'.repeat(40), executionType: release ? 'RELEASE_TAG' : 'SCHEDULED',
        releaseTag: release ? 'v0.8.0' : null,
        ref: release ? 'refs/tags/v0.8.0' : 'refs/heads/main',
        officialReportingEligible: true, publicationEligible: true,
        historicalRetentionEligible: true, publicationPolicy: { status: 'ELIGIBLE' }
    };
    const identity = createPublicationIdentity(context);
    const expectedIdentity = {
        repository: identity.repository, runId: identity.runId,
        runAttempt: identity.runAttempt, commitSha: identity.commitSha
    };
    const structured = buildStructuredResults([
        { type: failed ? 'test:fail' : 'test:pass', data: {
            name: '<script>alert("x")</script>', file: 'tests/example.test.js', nesting: 0,
            details: {
                type: 'test', duration_ms: 10,
                ...(failed ? { error: { message: 'private failure text', failureType: 'testCodeFailure' } } : {})
            }
        } },
        { type: 'test:summary', data: {
            success: !failed, duration_ms: 20, counts: {
                tests: 1, passed: failed ? 0 : 1, failed: failed ? 1 : 0,
                skipped: 0, cancelled: 0, todo: 0, suites: 0
            }
        } }
    ]);
    const directories = {};
    const suiteResults = CONFIG.suites.map(suite => {
        const node = suite.runner === 'node';
        const status = node && failed ? 'FAILED' : 'PASSED';
        const result = createSuiteResult({
            context, suite, status, exitCode: status === 'FAILED' ? 1 : 0,
            startedAt: '2026-12-18T00:00:00Z', completedAt: '2026-12-18T00:00:01Z',
            durationMs: 1000, reportAvailable: true,
            metrics: node ? createIntegrationMetrics(structured) :
                { total: 1, executed: 1, passed: 1, failed: 0, skipped: 0, flaky: 0 }
        });
        const dir = path.join(root, 'downloaded-suites', 'official-suite-' + suite.id + '-attempt-2');
        directories[suite.id] = dir;
        write(path.join(dir, 'suite-result.json'), result);
        if (node) {
            write(path.join(dir, 'results.json'), structured);
            generateNodeHtml({ suiteDirectory: dir, context });
        } else {
            write(path.join(dir, 'allure-results', 'sample-result.json'), { uuid: suite.id, name: suite.id });
            write(path.join(dir, 'allure-report', 'index.html'), '<html>' + suite.id + '</html>');
            write(path.join(dir, 'allure-report', 'app.js'), '/* fixture asset */');
            write(path.join(dir, 'allure-report', 'styles.css'), '/* fixture asset */');
            write(path.join(dir, 'allure-report', 'widgets', 'summary.json'), { statistic: { total: 1 } });
            write(path.join(dir, 'allure-report', 'data', 'test-cases', 'case.json'), { name: suite.id });
        }
        return { ...result, standardizedReport: { available: true, ready: true } };
    });
    const manifest = buildMultiSuiteManifest({ context, config: CONFIG, suiteResults });
    write(path.join(root, 'execution-context.json'), context);
    write(path.join(root, 'multi-suite-manifest.json'), manifest);
    write(path.join(root, 'release-archives', 'release-archives.json'), {
        repository: context.repository, schemaVersion: '1.0.0',
        available: true, totalReleases: 0, releases: []
    });
    write(path.join(rootDir, 'site', 'index.html'), '<html>Portal</html>');
    write(path.join(rootDir, 'site', 'data', 'dashboard.json'), { staleFixture: true });
    return { rootDir, root, context, expectedIdentity, manifest, directories };
}

test('DSR-001: Node HTML preserves test identity, counts and escapes names', t => {
    const f = fixture(t, { failed: true });
    const file = path.join(f.directories['reporting-integration'], 'node-html-report/index.html');
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
    assert.match(html, /FAILED/);
    assert.match(html, /testCodeFailure/);
    assert.doesNotMatch(html, /<script>|private failure text/);
});

test('DSR-002: invalid Node JSON or mismatched counts do not generate HTML', t => {
    const f = fixture(t);
    const dir = f.directories['reporting-integration'];
    fs.rmSync(path.join(dir, 'node-html-report'), { recursive: true });
    write(path.join(dir, 'results.json'), { invalid: true });
    assert.throws(() => generateNodeHtml({ suiteDirectory: dir, context: f.context }),
        /unavailable or invalid/);
    assert.equal(fs.existsSync(path.join(dir, 'node-html-report')), false);
});

test('DSR-003: complete scheduled and release reports have three independent paths', async t => {
    for (const release of [false, true]) {
        const f = fixture(t, { release });
        const { stage, catalog } = prepareOfficialReportSite(f);
        assert.equal(catalog.executionType, release ? 'RELEASE_TAG' : 'SCHEDULED');
        assert.equal(catalog.reports.length, 3);
        for (const report of catalog.reports) {
            assert.ok(fs.existsSync(path.join(stage, report.url)));
        }
        for (const id of ['end-to-end', 'reporting-portal']) {
            assert.ok(fs.existsSync(path.join(stage, 'reports', id, 'data/test-cases/case.json')));
        }
        assert.equal(fs.existsSync(path.join(stage, 'reports', 'end-to-end', 'allure-results')), false);
        assert.equal(JSON.parse(fs.readFileSync(path.join(stage, 'data/dashboard.json'))).staleFixture, undefined);
    }
});

test('DSR-004: ordinary failing tests are publishable when evidence is complete', t => {
    const f = fixture(t, { failed: true });
    assert.equal(prepareOfficialReportSite(f).catalog.status, 'FAILED');
});

test('DSR-005: missing or empty Portal Allure evidence prevents publication', t => {
    const f = fixture(t);
    const dir = f.directories['reporting-portal'];
    fs.rmSync(path.join(dir, 'allure-report', 'app.js'));
    assert.throws(() => prepareOfficialReportSite(f), /app\.js/);
    assert.equal(fs.existsSync(path.join(f.root, 'pages')), false);
});

test('DSR-006: invalid or ineligible current context is rejected', t => {
    const f = fixture(t);
    write(path.join(f.root, 'execution-context.json'), { ...f.context, publicationEligible: false });
    assert.throws(() => prepareOfficialReportSite(f), /not eligible/);
});

test('DSR-007: old attempt and manifest identity mismatch are rejected', t => {
    const f = fixture(t);
    assert.throws(() => prepareOfficialReportSite({
        ...f, expectedIdentity: { ...f.expectedIdentity, runAttempt: '3' }
    }), /identity mismatch/);
    write(path.join(f.root, 'multi-suite-manifest.json'), { ...f.manifest, commitSha: 'b'.repeat(40) });
    assert.throws(() => prepareOfficialReportSite(f), /Manifest identity mismatch/);
});

test('DSR-008: unready manifest does not overwrite the existing site', t => {
    const f = fixture(t);
    write(path.join(f.root, 'multi-suite-manifest.json'), { ...f.manifest, readyForReportingValidation: false });
    assert.throws(() => prepareOfficialReportSite(f), /not ready/);
    assert.equal(fs.existsSync(path.join(f.root, 'pages')), false);
});

test('DSR-009: frontend rejects malicious URLs, duplicate or inconsistent suites', async t => {
    const f = fixture(t);
    const { catalog } = prepareOfficialReportSite(f);
    const { validateDetailedReportCatalog } = await import('../../../site/assets/js/dashboard/detailed-reports.js');
    assert.ok(validateDetailedReportCatalog(catalog));
    assert.equal(validateDetailedReportCatalog(null), null);
    assert.equal(validateDetailedReportCatalog({ ...catalog, reports: [
        { ...catalog.reports[0], url: 'javascript:alert(1)' }, ...catalog.reports.slice(1)
    ] }), null);
    assert.equal(validateDetailedReportCatalog({ ...catalog, reports: [
        catalog.reports[0], catalog.reports[0], catalog.reports[2]
    ] }), null);
});

test('DSR-010: empty Allure summary is rejected', t => {
    const f = fixture(t);
    const dir = f.directories['end-to-end'];
    write(path.join(dir, 'allure-report/widgets/summary.json'), { statistic: { total: 0 } });
    assert.throws(() => validateDetailedEvidence(dir, 'end-to-end'), /Empty Allure/);
});

test('DSR-011: mismatched suite identity and stale staging are rejected', t => {
    const f = fixture(t);
    const file = path.join(f.directories['reporting-portal'], 'suite-result.json');
    const result = JSON.parse(fs.readFileSync(file, 'utf8'));
    write(file, { ...result, runAttempt: '1' });
    assert.throws(() => prepareOfficialReportSite(f), /identity mismatch/);
    write(file, result);
    prepareOfficialReportSite(f);
    assert.throws(() => prepareOfficialReportSite(f), /reuse existing Pages/);
});
