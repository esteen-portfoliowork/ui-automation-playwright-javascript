const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { validatePublicationEvidence, validateDashboardIdentity } = require('../reporting/validate-publication-evidence');
const { createSuiteResult, createPublicationIdentity, readSuiteMetrics } = require('../core/suite-execution');
const { evaluatePublicationEligibility } = require('../core/reporting-publication-policy');
const { buildStructuredResults } = require('../core/reporting-integration-results');
const { generateNodeHtml } = require('../reporting/detailed-suite-reports');
const { generateEndToEndReport } = require('../reporting/generate-end-to-end-report');
const { generateReportingIntegrationReport } = require('../reporting/generate-reporting-integration-report');
const { generateReportingPortalReport } = require('../reporting/generate-reporting-portal-report');
const { generateMultiSuiteManifest } = require('../reporting/generate-multi-suite-manifest');
const { prepareOfficialReportSite } = require('../reporting/prepare-official-report-site');
const { buildHistoricalRecord } = require('../core/official-history');
const { updateStore } = require('../core/persistent-history');
const { generateSuiteHistoricalTrends } = require('../analytics/generate-suite-historical-trends');
const { buildReleaseArchiveCatalog } = require('../core/release-archive-catalog');
const { buildReleaseArchive, getArchiveFilename } = require('../core/release-archive');
const { buildDashboardData } = require('../reporting/generate-dashboard-data');
const {

    buildIndividualTestResults

} = require(
    '../reporting/individual-test-results'
);

const {

    extractPlaywrightTests

} = require(
    '../reporting/playwright-individual-results'
);

const {

    extractNodeTests

} = require(
    '../reporting/node-individual-results'
);
const {

    validateIndividualEvidence

} = require(
    '../reporting/validate-publication-evidence'
);
const config = require('../../config/official-reporting.json');
const suites = require('../../config/reporting-suites.json');
const retention = require('../../config/historical-retention.json');
const archivePolicy = require('../../config/release-archives.json');

function put(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
}
function read(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function mutate(file, fn) { const data = read(file); fn(data); put(file, data); }

function fixture(t, { failed = false, failedSuite = null, release = false } = {}) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'publication-evidence-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const output = path.join(rootDir, 'official-reporting-results');
    const context = {
        repository: 'example/qa-framework', workflow: '📊 Official Reporting Execution',
        runId: '123', runNumber: 12, runAttempt: '1', commitSha: 'a'.repeat(40),
        eventName: release ? 'push' : 'schedule',
        executionType: release ? 'RELEASE_TAG' : 'SCHEDULED',
        releaseTag: release ? 'v0.8.0' : null,
        ref: release ? 'refs/tags/v0.8.0' : 'refs/heads/main',
        executionSettings: { ...config.execution }
    };
    const eventPayload = release ? { created: true, deleted: false, forced: false, ref: context.ref } : {};
    context.publicationPolicy = evaluatePublicationEligibility({ executionContext: { ...context, eventPayload }, config });
    Object.assign(context, {
        officialReportingEligible: context.publicationPolicy.officialReportingEligible,
        publicationEligible: context.publicationPolicy.publicationEligible,
        historicalRetentionEligible: context.publicationPolicy.historicalRetentionEligible
    });
    const identity = createPublicationIdentity(context);
    put(path.join(rootDir, '.github/config/official-reporting.json'), config);
    put(path.join(rootDir, '.github/config/reporting-suites.json'), suites);
    put(path.join(output, 'execution-context.json'), context);
    const dirs = {};
    for (const suite of suites.suites) {
        const dir = path.join(output, 'suites', suite.id);
        const isNode = suite.runner === 'node';
        const fail = (isNode && failed) || failedSuite === suite.id;
        const raw = isNode ? buildStructuredResults([
            { type: fail ? 'test:fail' : 'test:pass', data: {
                name: 'Fixture', nesting: 0, details: { type: 'test', duration_ms: 10,
                    ...(fail ? { error: { message: 'Assertion failed', failureType: 'testCodeFailure' } } : {}) }
            } },
            { type: 'test:summary', data: { success: !fail, duration_ms: 20,
                counts: { tests: 1, passed: fail ? 0 : 1, failed: fail ? 1 : 0, skipped: 0, cancelled: 0, todo: 0, suites: 0 } } }
        ]) : {
            suites: [{ title: 'Fixture', specs: [{ id: 'spec', title: 'Fixture test', file: 'demo.spec.js',
                tests: [{ projectName: suite.project || 'chromium', status: fail ? 'unexpected' : 'expected',
                    annotations: [{ type: 'data-source', description: 'FIXTURE' }],
                    results: [{ retry: 0, status: fail ? 'failed' : 'passed', duration: 10 }] }] }] }],
            stats: { expected: fail ? 0 : 1, unexpected: fail ? 1 : 0, flaky: 0, skipped: 0 }, errors: []
        };
        put(path.join(dir, 'results.json'), raw);
        const result = createSuiteResult({
            context, suite, status: fail ? 'FAILED' : 'PASSED', exitCode: fail ? 1 : 0,
            startedAt: new Date(Date.now() - 5000).toISOString(),
            completedAt: new Date(Date.now() - 4000).toISOString(), durationMs: 1000,
            metrics: readSuiteMetrics(suite, path.join(dir, 'results.json')), reportAvailable: true
        });
        put(path.join(dir, 'suite-result.json'), result);
        // ---------- Normalized Individual Test Evidence ----------

        const individualTests = isNode

            ? extractNodeTests(raw.tests)

            : extractPlaywrightTests(raw);

        const individualEvidence = buildIndividualTestResults({

            suiteId: suite.id,

            runner: isNode
                ? 'NODE_TEST'
                : 'PLAYWRIGHT',

            identity,

            tests: individualTests
        });

        put(

            path.join(
                dir,
                'individual-test-results.json'
            ),

            individualEvidence
        );
        if (isNode) {
            put(path.join(dir, 'results.tap'), 'TAP version 13\n' + (fail ? 'not ok' : 'ok') + ' 1 - Fixture\n1..1\n');
            put(path.join(dir, 'execution.log'), 'Fixture completed');
            generateNodeHtml({ suiteDirectory: dir, context });
            generateReportingIntegrationReport({ rootDir });
        } else {
            put(path.join(dir, 'playwright-report/index.html'), '<html>Playwright</html>');
            put(path.join(dir, 'allure-results/sample-result.json'), { uuid: suite.id, name: suite.id });
            put(path.join(dir, 'allure-report/index.html'), '<html>Allure</html>');
            put(path.join(dir, 'allure-report/app.js'), '/* fixture */');
            put(path.join(dir, 'allure-report/styles.css'), '/* fixture */');
            put(path.join(dir, 'allure-report/widgets/summary.json'), { statistic: { total: 1, passed: fail ? 0 : 1, failed: fail ? 1 : 0 } });
            if (suite.id === 'end-to-end') {
                put(path.join(dir, 'analytics.json'), { execution: identity,
                    applications: [{ application: 'SauceDemo', total: 1 }], modules: [{ module: 'Auth', total: 1 }],
                    tags: [{ tag: '@e2e', total: 1 }] });
                generateEndToEndReport({ rootDir });
            } else generateReportingPortalReport({ rootDir });
        }
        const dest = path.join(output, 'downloaded-suites', 'official-suite-' + suite.id + '-attempt-1');
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.cpSync(dir, dest, { recursive: true });
        dirs[suite.id] = dest;
    }
    const manifest = generateMultiSuiteManifest({ rootDir });
    assert.equal(manifest.readyForReportingValidation, true, JSON.stringify(manifest.standardizedReporting));
    const expectedWorkflow = { ...context };
    const env = { GITHUB_ACTIONS: 'true', QA_OFFICIAL_HISTORY_WRITE: 'true',
        GITHUB_WORKFLOW: context.workflow, GITHUB_REPOSITORY: context.repository, GITHUB_RUN_ID: context.runId,
        GITHUB_RUN_NUMBER: String(context.runNumber), GITHUB_RUN_ATTEMPT: context.runAttempt,
        GITHUB_SHA: context.commitSha, GITHUB_EVENT_NAME: context.eventName, GITHUB_REF: context.ref };
    const input = { context, manifest, config, eventPayload, env };
    const record = buildHistoricalRecord(input);
    const { store } = updateStore({ previous: { runs: [] }, legacy: true, record, policy: retention });
    const snapshot = path.join(output, 'publication-history-snapshot');
    const historyFile = path.join(snapshot, 'official-history-store.json');
    put(historyFile, store);
    const archives = release ? [buildReleaseArchive(input, archivePolicy)] : [];
    for (const archive of archives) put(path.join(snapshot, 'release-archives', getArchiveFilename(archive.releaseTag)), archive);
    const catalog = buildReleaseArchiveCatalog({ archives, repository: identity.repository });
    put(path.join(output, 'release-archives/release-archives.json'), catalog);
    generateSuiteHistoricalTrends({ rootDir, historyFile });
    put(path.join(rootDir, 'site/index.html'), '<html>Portal</html>');
    const { stage } = prepareOfficialReportSite({ rootDir, expectedIdentity: identity });
    return { rootDir, expectedWorkflow, eventPayload, output, stage, dirs, historyFile };
}

test('PVE-001: complete scheduled evidence is valid', t => {
    const f = fixture(t);
    const r = validatePublicationEvidence(f);
    assert.equal(r.evidenceStatus, 'VALID'); assert.equal(r.testStatus, 'PASSED');
    assert.equal(r.suites.length, 3);
});
test('PVE-002: complete failed tests remain publishable', t => {
    const f = fixture(t, { failed: true });
    assert.equal(validatePublicationEvidence(f).testStatus, 'FAILED');
});
test('PVE-003: release evidence includes retained archive', t => {
    const f = fixture(t, { release: true });
    assert.equal(validatePublicationEvidence(f).history.releaseCount, 1);
});
test('PVE-004: reject mismatched workflow attempt', t => {
    const f = fixture(t);
    f.expectedWorkflow.runAttempt = '2';
    assert.throws(() => validatePublicationEvidence(f), /Source workflow identity mismatch: runAttempt/);
});
test('PVE-005: reject missing native report', t => {
    const f = fixture(t);
    fs.rmSync(path.join(f.dirs['reporting-portal'], 'results.json'));
    assert.throws(() => validatePublicationEvidence(f));
});
test('PVE-006: reject malformed native report', t => {
    const f = fixture(t);
    put(path.join(f.dirs['reporting-integration'], 'results.json'), '{invalid');
    assert.throws(() => validatePublicationEvidence(f));
});
test('PVE-007: reject changed native metrics', t => {
    const f = fixture(t);
    mutate(path.join(f.dirs['end-to-end'], 'results.json'), r => r.stats.expected = 2);
    assert.throws(() => validatePublicationEvidence(f), /Native result metrics mismatch/);
});
test('PVE-008: reject duplicate suites', t => {
    const f = fixture(t);
    mutate(path.join(f.output, 'multi-suite-manifest.json'), m => m.suites[2] = m.suites[0]);
    assert.throws(() => validatePublicationEvidence(f), /Missing or duplicate suite/);
});
test('PVE-009: reject stale standardized identity', t => {
    const f = fixture(t);
    mutate(path.join(f.dirs['end-to-end'], 'end-to-end-report.json'), r => r.publicationId = 'old-1-1');
    assert.throws(() => validatePublicationEvidence(f), /Standardized evidence/);
});
test('PVE-010: reject missing result displayed as zero', t => {
    const f = fixture(t);
    mutate(path.join(f.stage, 'data/detailed-reports.json'), r => r.reports[0].total = 0);
    assert.throws(() => validatePublicationEvidence(f), /Detailed catalog does not match/);
});
test('PVE-011: reject modified report file', t => {
    const f = fixture(t);
    put(path.join(f.stage, 'reports/reporting-integration/index.html'), 'unexpected content');
    assert.throws(() => validatePublicationEvidence(f), /Published report tree differs/);
});
test('PVE-012: reject corrupted history', t => {
    const f = fixture(t);
    mutate(f.historyFile, s => s.archives = []);
    assert.throws(() => validatePublicationEvidence(f), /checksum mismatch/);
});
test('PVE-013: reject altered trend', t => {
    const f = fixture(t);
    mutate(path.join(f.output, 'historical-trends/suite-historical-trends.json'), r => r.suites['end-to-end'].all = {});
    assert.throws(() => validatePublicationEvidence(f), /Historical trends do not match/);
});
test('PVE-014: reject missing release archive', t => {
    const f = fixture(t, { release: true });
    fs.rmSync(path.join(f.output, 'publication-history-snapshot/release-archives'), { recursive: true });
    assert.throws(() => validatePublicationEvidence(f), /Release archive catalog does not match/);
});
test('PVE-015: unavailable dashboard uses null, not zero', () => {
    const dashboard = buildDashboardData({}, {});
    assert.doesNotThrow(() => validateDashboardIdentity(dashboard, {}));
    dashboard.metrics.total = 0;
    assert.throws(() => validateDashboardIdentity(dashboard, {}), /Metric availability mismatch/);
});
test('PVE-016: failed validation cannot alter existing website files', t => {
    const f = fixture(t);
    const existingSite = path.join(f.rootDir, 'site/index.html');
    const prior = fs.readFileSync(existingSite);
    mutate(path.join(f.stage, 'data/detailed-reports.json'), r => r.reports.pop());
    assert.throws(() => validatePublicationEvidence(f));
    assert.deepEqual(fs.readFileSync(existingSite), prior);
});
test('PVE-017: ineligible context cannot publish', t => {
    const f = fixture(t);
    mutate(path.join(f.output, 'execution-context.json'), c => c.publicationEligible = false);
    assert.throws(() => validatePublicationEvidence(f), /not eligible/);
});
test('PVE-018: future manifest timestamp is rejected', t => {
    const f = fixture(t);
    mutate(path.join(f.output, 'multi-suite-manifest.json'), m => m.generatedAt = new Date(Date.now() + 3600000).toISOString());
    assert.throws(() => validatePublicationEvidence(f), /Invalid timestamp/);
});
test('PVE-019: missing raw TAP diagnostic is rejected', t => {
    const f = fixture(t);
    fs.rmSync(path.join(f.dirs['reporting-integration'], 'results.tap'));
    assert.throws(() => validatePublicationEvidence(f));
});
test('PVE-020: global Playwright runner error is not a test failure', t => {
    const f = fixture(t);
    mutate(path.join(f.dirs['end-to-end'], 'results.json'), r => r.errors = [{ message: 'runner error' }]);
    assert.throws(() => validatePublicationEvidence(f), /global execution errors/);
});
test('PVE-021: reject Allure count inconsistent with native evidence', t => {
    const f = fixture(t);
    mutate(path.join(f.dirs['end-to-end'], 'allure-report/widgets/summary.json'), r => r.statistic.total = 2);
    assert.throws(() => validatePublicationEvidence(f), /Allure total differs/);
});
test('PVE-022: a reporting dashboard cannot omit required counts', () => {
    const d = buildDashboardData({}, {});
    delete d.metrics.total;
    delete d.metricAvailability.total;
    assert.throws(() => validateDashboardIdentity(d, {}), /Required dashboard metric missing/);
});

test('PVE-023: failed End-to-End tests remain publishable', t => {
    const f = fixture(t, { failedSuite: 'end-to-end' });
    assert.equal(validatePublicationEvidence(f).testStatus, 'FAILED');
});
test('PVE-024: failed Reporting Portal tests remain publishable', t => {
    const f = fixture(t, { failedSuite: 'reporting-portal' });
    assert.equal(validatePublicationEvidence(f).testStatus, 'FAILED');
});
// ---------- Multi-Suite Dashboard Isolation ----------

test(

    'PVE-025: multi-suite dashboard cannot replace required application dashboard evidence',

    t => {

        const f = fixture(t);

        const applicationDashboard = path.join(

            f.stage,

            'data',

            'dashboard.json'
        );

        const multiSuiteDashboard = path.join(

            f.stage,

            'data',

            'multi-suite-dashboard.json'
        );

        // A separate multi-suite dataset exists.

        put(

            multiSuiteDashboard,

            {

                schemaVersion: '1.0.0',

                available: false,

                reason: 'Fixture dashboard.'

            }
        );

        // Required application dashboard evidence
        // is deliberately removed.

        fs.rmSync(applicationDashboard);

        assert.throws(

            () => validatePublicationEvidence(f),

            'The multi-suite dashboard must not replace required application dashboard evidence.'
        );
    }
);

// ==========================================
// NORMALIZED INDIVIDUAL TEST EVIDENCE
// ==========================================

function individualEvidenceFile(f, suiteId) {

    return path.join(

        f.dirs[suiteId],

        'individual-test-results.json'
    );
}

test(

    'PVE-026: accepts valid normalized evidence for all official suites',

    t => {

        const f = fixture(t);

        for (const suiteId of [

            'end-to-end',

            'reporting-integration',

            'reporting-portal'

        ]) {

            assert.ok(

                fs.existsSync(
                    individualEvidenceFile(f, suiteId)
                )
            );
        }

        const checks = [];

        const result = validatePublicationEvidence({

            ...f,

            onCheck: check => checks.push(check)
        });

        assert.equal(
            result.evidenceStatus,
            'VALID'
        );

        assert.equal(
            result.suites.length,
            3
        );

        assert.ok(

            checks.includes(
                'NORMALIZED_INDIVIDUAL_TEST_EVIDENCE'
            )
        );
    }
);

test(

    'PVE-027: rejects missing normalized individual test evidence',

    t => {

        const f = fixture(t);

        fs.rmSync(

            individualEvidenceFile(
                f,
                'reporting-integration'
            )
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Missing individual test evidence: reporting-integration/
        );
    }
);

test(

    'PVE-028: rejects malformed normalized individual test evidence',

    t => {

        const f = fixture(t);

        put(

            individualEvidenceFile(
                f,
                'reporting-portal'
            ),

            '{invalid JSON'
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Malformed JSON: individual-test-results\.json/
        );
    }
);

test(

    'PVE-029: rejects stale normalized individual test identity',

    t => {

        const f = fixture(t);

        mutate(

            individualEvidenceFile(
                f,
                'end-to-end'
            ),

            report => {

                report.identity.runAttempt = '2';
            }
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Individual test evidence: end-to-end identity mismatch: runAttempt/
        );
    }
);

test(

    'PVE-030: rejects inconsistent normalized individual test counts',

    t => {

        const f = fixture(t);

        mutate(

            individualEvidenceFile(
                f,
                'end-to-end'
            ),

            report => {

                report.tests.push(

                    structuredClone(
                        report.tests[0]
                    )
                );
            }
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Individual test count mismatch: end-to-end/
        );
    }
);

test(

    'PVE-031: rejects modified individual statuses with unchanged aggregate counts',

    t => {

        const f = fixture(t);

        const artifact = f.dirs['end-to-end'];

        const context = read(

            path.join(
                f.output,
                'execution-context.json'
            )
        );

        const identity =
            createPublicationIdentity(context);

        const suite = suites.suites.find(

            item => item.id === 'end-to-end'
        );

        const nativeReport = {

            suites: [

                {

                    specs: [

                        {

                            title: 'SD-001: Login',

                            tests: [

                                {

                                    status: 'expected',

                                    results: [
                                        { duration: 1000 }
                                    ]
                                }
                            ]
                        },

                        {

                            title: 'SD-002: Invalid Login',

                            tests: [

                                {

                                    status: 'unexpected',

                                    results: [
                                        { duration: 1500 }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ],

            stats: {

                expected: 1,

                unexpected: 1,

                flaky: 0,

                skipped: 0
            },

            errors: []
        };

        put(

            path.join(
                artifact,
                suite.reportFile
            ),

            nativeReport
        );

        const normalized = buildIndividualTestResults({

            suiteId: suite.id,

            runner: 'PLAYWRIGHT',

            identity,

            tests: extractPlaywrightTests(nativeReport)
        });

        // Swap statuses while preserving one passed
        // test and one failed test.

        normalized.tests[0].status = 'FAILED';

        normalized.tests[1].status = 'PASSED';

        put(

            individualEvidenceFile(f, suite.id),

            normalized
        );

        assert.throws(

            () => validateIndividualEvidence({

                suite,

                artifact,

                identity
            }),

            /Individual test evidence differs from native results: end-to-end/
        );
    }
);

test(

    'PVE-032: rejects modified normalized individual test duration',

    t => {

        const f = fixture(t);

        mutate(

            individualEvidenceFile(
                f,
                'reporting-portal'
            ),

            report => {

                report.tests[0].durationMs = 999999;
            }
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Individual test evidence differs from native results: reporting-portal/
        );
    }
);

test(

    'PVE-033: rejects unexpected private fields in normalized individual evidence',

    t => {

        const f = fixture(t);

        mutate(

            individualEvidenceFile(
                f,
                'reporting-integration'
            ),

            report => {

                report.tests[0].error =
                    'Synthetic private diagnostic';

                report.tests[0].stack =
                    'Synthetic private stack trace';

                report.tests[0].attachments = [

                    {

                        name: 'Synthetic evidence'
                    }
                ];
            }
        );

        assert.throws(

            () => validatePublicationEvidence(f),

            /Individual test evidence differs from native results: reporting-integration/
        );
    }
);