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
const {
    prepareOfficialReportSite,
    copyTree
} = require('../reporting/prepare-official-report-site');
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

// ---------- Unified Website Publication ----------

test(
    'DSR-012: packages the complete unified reporting website',
    t => {

        const f = fixture(t);

        // Add representative website assets.

        write(
            path.join(
                f.rootDir,
                'site/assets/css/styles.css'
            ),
            '/* Website stylesheet */'
        );

        write(
            path.join(
                f.rootDir,
                'site/assets/js/app.js'
            ),
            '/* Website application */'
        );

        const { stage, catalog } =
            prepareOfficialReportSite(f);

        const requiredFiles = [

            // Website frontend

            'index.html',
            'assets/css/styles.css',
            'assets/js/app.js',

            // Reporting datasets

            'data/dashboard.json',
            'data/release-archives.json',
            'data/detailed-reports.json',

            // Detailed suite reports

            'reports/end-to-end/index.html',
            'reports/reporting-integration/index.html',
            'reports/reporting-portal/index.html'
        ];

        for (const file of requiredFiles) {

            assert.ok(
                fs.existsSync(
                    path.join(stage, file)
                ),
                'Missing publication file: ' + file
            );
        }

        assert.equal(catalog.available, true);
        assert.equal(catalog.reports.length, 3);

        const publishedCatalog = JSON.parse(
            fs.readFileSync(
                path.join(
                    stage,
                    'data/detailed-reports.json'
                ),
                'utf8'
            )
        );

        assert.deepStrictEqual(
            publishedCatalog,
            catalog
        );

        const publishedArchives = JSON.parse(
            fs.readFileSync(
                path.join(
                    stage,
                    'data/release-archives.json'
                ),
                'utf8'
            )
        );

        const sourceArchives = JSON.parse(
            fs.readFileSync(
                path.join(
                    f.root,
                    'release-archives',
                    'release-archives.json'
                ),
                'utf8'
            )
        );

        assert.deepStrictEqual(
            publishedArchives,
            sourceArchives
        );
    }
);


// ---------- Checked-in Report Protection ----------

test(
    'DSR-013: rejects checked-in reports before creating Pages staging',
    t => {

        const f = fixture(t);

        write(
            path.join(
                f.rootDir,
                'site/reports/old-report/index.html'
            ),
            '<html>Stale report</html>'
        );

        assert.throws(
            () => prepareOfficialReportSite(f),
            /Unexpected checked-in reports directory/
        );

        assert.equal(
            fs.existsSync(
                path.join(f.root, 'pages')
            ),
            false,
            'Pages staging must not be created'
        );
    }
);


// ---------- Allure Asset Preservation ----------

test(
    'DSR-014: preserves complete Allure assets and binary attachments',
    t => {

        const f = fixture(t);

        const suiteIds = [
            'end-to-end',
            'reporting-portal'
        ];

        const attachment = Buffer.from([
            0x00,
            0x01,
            0x7F,
            0x80,
            0xFF
        ]);

        for (const suiteId of suiteIds) {

            const reportDirectory = path.join(
                f.directories[suiteId],
                'allure-report'
            );

            const attachmentDirectory = path.join(
                reportDirectory,
                'data',
                'attachments'
            );

            fs.mkdirSync(
                attachmentDirectory,
                { recursive: true }
            );

            fs.writeFileSync(
                path.join(
                    attachmentDirectory,
                    'sample-attachment.bin'
                ),
                attachment
            );

            write(
                path.join(
                    reportDirectory,
                    'history',
                    'history-trend.json'
                ),
                []
            );
        }

        const { stage } =
            prepareOfficialReportSite(f);

        for (const suiteId of suiteIds) {

            const publishedReport = path.join(
                stage,
                'reports',
                suiteId
            );

            const requiredFiles = [
                'index.html',
                'app.js',
                'styles.css',
                'widgets/summary.json',
                'data/test-cases/case.json',
                'data/attachments/sample-attachment.bin',
                'history/history-trend.json'
            ];

            for (const file of requiredFiles) {

                assert.ok(
                    fs.existsSync(
                        path.join(
                            publishedReport,
                            file
                        )
                    ),
                    `Missing ${suiteId} asset: ${file}`
                );
            }

            const publishedAttachment =
                fs.readFileSync(
                    path.join(
                        publishedReport,
                        'data/attachments/sample-attachment.bin'
                    )
                );

            assert.deepStrictEqual(
                publishedAttachment,
                attachment,
                'Binary attachment must remain unchanged'
            );

            assert.equal(
                fs.existsSync(
                    path.join(
                        publishedReport,
                        'allure-results'
                    )
                ),
                false,
                'Raw Allure results must not be published'
            );
        }
    }
);


// ---------- Publication File Safety ----------

test(
    'DSR-015: rejects forbidden publication files',
    t => {

        const root = fs.mkdtempSync(
            path.join(
                os.tmpdir(),
                'qa-pages-safety-'
            )
        );

        t.after(() => {

            fs.rmSync(root, {
                recursive: true,
                force: true
            });
        });

        const forbiddenFiles = [
            '.env',
            '.env.local',
            '.env.production',
            '.npmrc',
            '.git-credentials',
            'credentials.json'
        ];

        for (const [index, file] of
            forbiddenFiles.entries()) {

            const source = path.join(
                root,
                'source-' + index
            );

            const destination = path.join(
                root,
                'destination-' + index
            );

            write(
                path.join(source, file),
                'Example forbidden content'
            );

            assert.throws(
                () => copyTree(
                    source,
                    destination
                ),
                /Forbidden publication file or directory/,
                'Expected rejection of: ' + file
            );
        }
    }
);


// ---------- Publication Directory Safety ----------

test(
    'DSR-016: rejects forbidden publication directories',
    t => {

        const root = fs.mkdtempSync(
            path.join(
                os.tmpdir(),
                'qa-pages-safety-'
            )
        );

        t.after(() => {

            fs.rmSync(root, {
                recursive: true,
                force: true
            });
        });

        const forbiddenDirectories = [
            '.git',
            '.github',
            'node_modules'
        ];

        for (const [index, directory] of
            forbiddenDirectories.entries()) {

            const source = path.join(
                root,
                'source-' + index
            );

            const destination = path.join(
                root,
                'destination-' + index
            );

            write(
                path.join(
                    source,
                    directory,
                    'sample.txt'
                ),
                'Example forbidden content'
            );

            assert.throws(
                () => copyTree(
                    source,
                    destination
                ),
                /Forbidden publication file or directory/,
                'Expected rejection of: ' + directory
            );
        }
    }
);


// ---------- Symbolic Link Protection ----------

test(
    'DSR-017: rejects symbolic links during publication',
    t => {

        const root = fs.mkdtempSync(
            path.join(
                os.tmpdir(),
                'qa-pages-safety-'
            )
        );

        t.after(() => {

            fs.rmSync(root, {
                recursive: true,
                force: true
            });
        });

        const source = path.join(
            root,
            'site'
        );

        const destination = path.join(
            root,
            'pages'
        );

        const externalDirectory = path.join(
            root,
            'external'
        );

        fs.mkdirSync(source, {
            recursive: true
        });

        write(
            path.join(
                externalDirectory,
                'sample.txt'
            ),
            'External file'
        );

        try {

            fs.symlinkSync(
                externalDirectory,
                path.join(
                    source,
                    'linked-directory'
                ),
                process.platform === 'win32'
                    ? 'junction'
                    : 'dir'
            );

        } catch (error) {

            if (
                [
                    'EPERM',
                    'EACCES',
                    'ENOSYS'
                ].includes(error.code)
            ) {

                t.skip(
                    'Symbolic link creation is unavailable.'
                );

                return;
            }

            throw error;
        }

        assert.throws(
            () => copyTree(
                source,
                destination
            ),
            /Symbolic links are not allowed/
        );
    }
);


// ---------- Website Entry Point Validation ----------

test(
    'DSR-018: rejects a missing website entry point',
    t => {

        const f = fixture(t);

        fs.rmSync(
            path.join(
                f.rootDir,
                'site',
                'index.html'
            )
        );

        assert.throws(
            () => prepareOfficialReportSite(f),
            /Website entry point is missing or invalid/
        );

        assert.equal(
            fs.existsSync(
                path.join(f.root, 'pages')
            ),
            false,
            'Pages staging must not be created'
        );
    }
);