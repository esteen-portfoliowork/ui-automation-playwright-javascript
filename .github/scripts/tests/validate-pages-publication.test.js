// Unified Pages Publication Unit Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    REQUIRED_SUITES,
    REQUIRED_WEBSITE_FILES,
    validatePagesPublication,
    validateDashboardIdentity

} = require('../reporting/validate-pages-publication');

// ---------- Fixture Utilities ----------

function write(file, content) {

    fs.mkdirSync(

        path.dirname(file),

        { recursive: true }
    );

    fs.writeFileSync(

        file,

        typeof content === 'string'
            ? content
            : JSON.stringify(content, null, 2)
    );
}

function createFixture(
    t,
    { release = false } = {}
) {

    const root = fs.mkdtempSync(

        path.join(
            os.tmpdir(),
            'pages-publication-'
        )
    );

    t.after(() => {

        fs.rmSync(root, {

            recursive: true,
            force: true
        });
    });

    const stage = path.join(
        root,
        'pages'
    );

    const storeDir = path.join(
        root,
        'allure-history-store'
    );

    const context = {

        repository:
            'example/qa-framework',

        runId: '123',

        runAttempt: '1',

        commitSha: 'a'.repeat(40),

        executionType:
            release
                ? 'RELEASE_TAG'
                : 'SCHEDULED',

        releaseTag:
            release
                ? 'v0.8.0'
                : null,

        ref:
            release
                ? 'refs/tags/v0.8.0'
                : 'refs/heads/main',

        officialReportingEligible: true,

        publicationEligible: true,

        historicalRetentionEligible: true,

        publicationPolicy: {
            status: 'ELIGIBLE'
        }
    };

    const identity =
        createPublicationIdentity(context);

    const retentionConfig = {

        schemaVersion: '1.0.0',

        compatibilityVersion: 1,

        enabled: true,

        scheduled: {
            maxReports: 7
        },

        release: {
            maxReports: 10
        },

        history: {
            maxEntries: 20
        }
    };

    for (const relativePath of REQUIRED_WEBSITE_FILES) {

        write(

            path.join(
                stage,
                relativePath
            ),

            'Fixture content'
        );
    }

    // ---------- Historical Execution Dataset Fixture ----------

    write(

        path.join(
            stage,
            'data/historical-executions.json'
        ),

        {
            schemaVersion: '1.0.0',
            available: false,
            execution: null,
            historyUpdatedAt: null,
            executions: []
        }
    );

    write(

        path.join(
            stage,
            'assets/js/package.json'
        ),

        {
            type: 'module'
        }
    );

    write(

        path.join(
            stage,
            'data/dashboard.json'
        ),

        {
            availability: {
                dashboard: false
            },

            releaseGovernance: {
                deploymentAuthorization: false,
                automaticDeployment: false
            }
        }
    );

    write(

        path.join(
            stage,
            'data/release-archives.json'
        ),

        {
            schemaVersion: '1.0.0',

            available: true,

            repository:
                identity.repository,

            totalReleases: 0,

            releases: []
        }
    );

    const reports = REQUIRED_SUITES.map(suiteId => ({

        suiteId,

        status: 'PASSED',

        url:
            `reports/${suiteId}/index.html`
    }));

    write(

        path.join(
            stage,
            'data/detailed-reports.json'
        ),

        {
            schemaVersion: '1.0.0',

            available: true,

            ...identity,

            status: 'PASSED',

            generatedAt:
                '2026-12-23T00:00:00Z',

            reports
        }
    );

    // ---------- Centralized Multi-Suite Dashboard Fixture ----------

    write(

        path.join(
            stage,
            'data/multi-suite-dashboard.json'
        ),

        {
            schemaVersion: '1.0.0',

            available: true,

            execution: {
                ...identity
            },

            suites: REQUIRED_SUITES.map(suiteId => ({

                suiteId,

                execution: {
                    ...identity
                },

                available: true,

                runner:
                    suiteId === 'reporting-integration'
                        ? 'node:test'
                        : 'playwright',

                status: 'PASSED'
            }))
        }
    );

    // ---------- Dedicated Suite Result Views Fixture ----------

    write(

        path.join(
            stage,
            'data/suite-result-views.json'
        ),

        {
            schemaVersion: '1.0.0',

            available: true,

            identity: {
                ...identity
            },

            suites: REQUIRED_SUITES.map(suiteId => ({

                suiteId,

                available: true,

                runner:
                    suiteId === 'reporting-integration'
                        ? 'node:test'
                        : 'playwright',

                status: 'PASSED',

                reportUrl:
                    `reports/${suiteId}/index.html`,

                tests: []
            }))
        }
    );

    const archiveId =
        'run-123-attempt-1';

    const publicArchive = path.join(

        stage,

        'reports',
        'history',
        archiveId
    );

    const storedArchive = path.join(

        storeDir,

        'archives',
        archiveId
    );

    for (const suiteId of REQUIRED_SUITES) {

        const latest = path.join(

            stage,
            'reports',
            suiteId
        );

        write(

            path.join(
                latest,
                'index.html'
            ),

            `<html>${suiteId}</html>`
        );

        if (suiteId !== 'reporting-integration') {

            write(

                path.join(
                    latest,
                    'widgets/summary.json'
                ),

                {
                    statistic: {
                        total: 1
                    }
                }
            );

            write(

                path.join(
                    latest,
                    'app.js'
                ),

                '/* Allure fixture */'
            );
        }

        fs.cpSync(

            latest,

            path.join(
                publicArchive,
                suiteId
            ),

            { recursive: true }
        );

        fs.cpSync(

            latest,

            path.join(
                storedArchive,
                suiteId
            ),

            { recursive: true }
        );
    }

    const archiveCatalog = {

        schemaVersion: '1.0.0',

        entries: [

            {
                ...identity,

                generatedAt:
                    '2026-12-23T00:00:00Z',

                status: 'PASSED'
            }
        ]
    };

    write(

        path.join(
            stage,
            'reports/history/index.html'
        ),

        '<html>Historical Reports</html>'
    );

    write(

        path.join(
            stage,
            'reports/history/archive-catalog.json'
        ),

        archiveCatalog
    );

    write(

        path.join(
            storeDir,
            'archive-catalog.json'
        ),

        archiveCatalog
    );

    return {

        stage,

        storeDir,

        context,

        expectedIdentity: identity,

        retentionConfig,

        publicArchive,

        storedArchive,

        archiveCatalog
    };
}

// ---------- Valid Publication ----------

test(

    'UPV-001: validates complete scheduled publication',

    t => {

        const fixture = createFixture(t);

        const result =
            validatePagesPublication(fixture);

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.detailedReports,
            3
        );

        assert.equal(
            result.historicalReports,
            1
        );
    }
);

test(

    'UPV-002: validates eligible release-tag publication',

    t => {

        const fixture = createFixture(t, {

            release: true
        });

        const result =
            validatePagesPublication(fixture);

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.executionType,
            'RELEASE_TAG'
        );
    }
);

// ---------- Required Website Content ----------

test(

    'UPV-003: rejects missing dashboard entry point',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(
                fixture.stage,
                'index.html'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing/
        );
    }
);

test(

    'UPV-004: rejects missing Portal Allure report',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'reports/reporting-portal/index.html'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing/
        );
    }
);

test(

    'UPV-005: rejects missing Integration HTML report',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'reports/reporting-integration/index.html'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing/
        );
    }
);

// ---------- Publication Eligibility ----------

test(

    'UPV-006: rejects ineligible official execution',

    t => {

        const fixture = createFixture(t);

        fixture.context.publicationEligible = false;

        assert.throws(

            () => validatePagesPublication(fixture),

            /not eligible/
        );
    }
);

test(

    'UPV-007: rejects mismatched workflow attempt',

    t => {

        const fixture = createFixture(t);

        fixture.expectedIdentity.runAttempt = '2';

        assert.throws(

            () => validatePagesPublication(fixture),

            /Current workflow identity mismatch/
        );
    }
);

// ---------- Report Link Safety ----------

test(

    'UPV-008: rejects unexpected report URLs',

    t => {

        const fixture = createFixture(t);

        const file = path.join(

            fixture.stage,

            'data/detailed-reports.json'
        );

        const catalog = JSON.parse(

            fs.readFileSync(file, 'utf8')
        );

        catalog.reports[0].url =
            '../unexpected/index.html';

        write(file, catalog);

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid report URL/
        );
    }
);

// ---------- Dashboard Identity ----------

test(

    'UPV-009: rejects stale available dashboard data',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'data/dashboard.json'
            ),

            {
                availability: {
                    dashboard: true
                },

                execution: {
                    runId: '999',
                    runAttempt: '1',
                    commitSha: 'a'.repeat(40)
                },

                releaseGovernance: {
                    deploymentAuthorization: false,
                    automaticDeployment: false
                }
            }
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Dashboard publication identity mismatch/
        );
    }
);

test(

    'UPV-010: rejects unauthorized governance flags',

    () => {

        assert.throws(

            () => validateDashboardIdentity(

                {
                    availability: {
                        dashboard: false
                    },

                    releaseGovernance: {
                        deploymentAuthorization: true,
                        automaticDeployment: false
                    }
                },

                {}
            ),

            /Invalid dashboard governance/
        );
    }
);

// ---------- Historical Archive Integrity ----------

test(

    'UPV-011: rejects modified historical report content',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.publicArchive,

                'end-to-end/app.js'
            ),

            'Modified archive content'
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Archived report content mismatch/
        );
    }
);

test(

    'UPV-012: rejects missing historical report',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.publicArchive,

                'reporting-portal/index.html'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing/
        );
    }
);

test(

    'UPV-013: rejects historical catalog mismatch',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'reports/history/archive-catalog.json'
            ),

            {
                schemaVersion: '1.0.0',
                entries: []
            }
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Published historical catalog differs/
        );
    }
);

test(

    'UPV-014: rejects unexpected archived report directories',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'reports/history/run-999-attempt-1/index.html'
            ),

            '<html>Unexpected archive</html>'
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unexpected historical publication entry/
        );
    }
);

test(

    'UPV-015: rejects mismatch between latest and archived reports',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'reports/end-to-end/app.js'
            ),

            'Modified latest report'
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Latest report and current archive differ/
        );
    }
);

// ---------- Publication Safety ----------

test(

    'UPV-016: rejects environment files in Pages artifact',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(
                fixture.stage,
                '.env'
            ),

            'FIXTURE_VALUE=example'
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unsafe publication entry/
        );
    }
);

// ---------- Disabled Retention ----------

test(

    'UPV-017: permits publication with historical retention disabled',

    t => {

        const fixture = createFixture(t);

        fixture.retentionConfig.enabled = false;

        const history = path.join(

            fixture.stage,

            'reports/history'
        );

        fs.rmSync(history, {

            recursive: true,
            force: true
        });

        write(

            path.join(
                history,
                'index.html'
            ),

            '<html>No historical reports available</html>'
        );

        const result =
            validatePagesPublication(fixture);

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.historicalReports,
            0
        );
    }
);

test(

    'UPV-018: rejects stale historical content when retention is disabled',

    t => {

        const fixture = createFixture(t);

        fixture.retentionConfig.enabled = false;

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unexpected historical content/
        );
    }
);

// ---------- Multi-Suite Dashboard and Dedicated Result Views ----------

test(

    'UPV-019: registers mandatory multi-suite reporting files',

    () => {

        const requiredFiles = [

            'assets/js/dashboard/multi-suite-contract.js',

            'assets/js/dashboard/multi-suite-dashboard.js',

            'assets/js/dashboard/suite-result-views.js',

            'data/multi-suite-dashboard.json',

            'data/suite-result-views.json'
        ];

        for (const relativePath of requiredFiles) {

            assert.ok(

                REQUIRED_WEBSITE_FILES.includes(relativePath),

                `Required reporting file is not registered: ${relativePath}`
            );
        }
    }
);

test(

    'UPV-020: validates publication containing dedicated suite result views',

    t => {

        const fixture = createFixture(t);

        const requiredFiles = [

            'assets/js/dashboard/multi-suite-contract.js',

            'assets/js/dashboard/multi-suite-dashboard.js',

            'assets/js/dashboard/suite-result-views.js',

            'data/multi-suite-dashboard.json',

            'data/suite-result-views.json'
        ];

        for (const relativePath of requiredFiles) {

            const file = path.join(
                fixture.stage,
                relativePath
            );

            assert.ok(
                fs.existsSync(file)
            );

            assert.equal(
                fs.lstatSync(file).isFile(),
                true
            );

            assert.ok(
                fs.statSync(file).size > 0
            );
        }

        const result =
            validatePagesPublication(fixture);

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.detailedReports,
            3
        );
    }
);

// ---------- Required Frontend Modules ----------

test(

    'UPV-021: rejects missing multi-suite contract module',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'assets/js/dashboard/multi-suite-contract.js'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing: assets\/js\/dashboard\/multi-suite-contract\.js/
        );
    }
);

test(

    'UPV-022: rejects missing multi-suite dashboard renderer',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'assets/js/dashboard/multi-suite-dashboard.js'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing: assets\/js\/dashboard\/multi-suite-dashboard\.js/
        );
    }
);

test(

    'UPV-023: rejects missing dedicated suite result renderer',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'assets/js/dashboard/suite-result-views.js'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing: assets\/js\/dashboard\/suite-result-views\.js/
        );
    }
);

// ---------- Required Reporting Datasets ----------

test(

    'UPV-024: rejects missing multi-suite dashboard dataset',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'data/multi-suite-dashboard.json'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing: data\/multi-suite-dashboard\.json/
        );
    }
);

test(

    'UPV-025: rejects missing dedicated suite result dataset',

    t => {

        const fixture = createFixture(t);

        fs.rmSync(

            path.join(

                fixture.stage,

                'data/suite-result-views.json'
            )
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Required publication file missing: data\/suite-result-views\.json/
        );
    }
);

// ---------- Empty Reporting Files ----------

test(

    'UPV-026: rejects empty multi-suite dashboard dataset',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'data/multi-suite-dashboard.json'
            ),

            ''
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid publication file: data\/multi-suite-dashboard\.json/
        );
    }
);

test(

    'UPV-027: rejects empty dedicated suite result dataset',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'data/suite-result-views.json'
            ),

            ''
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid publication file: data\/suite-result-views\.json/
        );
    }
);

test(

    'UPV-028: rejects empty dedicated suite result renderer',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(

                fixture.stage,

                'assets/js/dashboard/suite-result-views.js'
            ),

            ''
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid publication file: assets\/js\/dashboard\/suite-result-views\.js/
        );
    }
);

// ---------- Invalid Reporting File Types ----------

test(

    'UPV-029: rejects directory replacing dedicated suite result dataset',

    t => {

        const fixture = createFixture(t);

        const target = path.join(

            fixture.stage,

            'data/suite-result-views.json'
        );

        fs.rmSync(target);

        fs.mkdirSync(target);

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid publication file: data\/suite-result-views\.json/
        );
    }
);

test(

    'UPV-030: rejects directory replacing dedicated suite result renderer',

    t => {

        const fixture = createFixture(t);

        const target = path.join(

            fixture.stage,

            'assets/js/dashboard/suite-result-views.js'
        );

        fs.rmSync(target);

        fs.mkdirSync(target);

        assert.throws(

            () => validatePagesPublication(fixture),

            /Invalid publication file: assets\/js\/dashboard\/suite-result-views\.js/
        );
    }
);

// ---------- Dedicated Reporting Symbolic Link Protection ----------

test(

    'UPV-031: rejects symbolic link replacing dedicated suite result dataset',

    t => {

        const fixture = createFixture(t);

        const target = path.join(

            fixture.stage,

            'data/suite-result-views.json'
        );

        const linkedFile = path.join(

            path.dirname(fixture.stage),

            'linked-suite-result-views.json'
        );

        fs.renameSync(
            target,
            linkedFile
        );

        try {

            fs.symlinkSync(
                linkedFile,
                target,
                'file'
            );

        } catch (error) {

            if ([

                'EPERM',
                'EACCES',
                'ENOSYS',
                'ENOTSUP'

            ].includes(error.code)) {

                t.skip(
                    'Symbolic link creation is unavailable.'
                );

                return;
            }

            throw error;
        }

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unsafe publication entry/
        );
    }
);

test(

    'UPV-032: rejects symbolic link replacing dedicated suite result renderer',

    t => {

        const fixture = createFixture(t);

        const target = path.join(

            fixture.stage,

            'assets/js/dashboard/suite-result-views.js'
        );

        const linkedFile = path.join(

            path.dirname(fixture.stage),

            'linked-suite-result-views.js'
        );

        fs.renameSync(
            target,
            linkedFile
        );

        try {

            fs.symlinkSync(
                linkedFile,
                target,
                'file'
            );

        } catch (error) {

            if ([

                'EPERM',
                'EACCES',
                'ENOSYS',
                'ENOTSUP'

            ].includes(error.code)) {

                t.skip(
                    'Symbolic link creation is unavailable.'
                );

                return;
            }

            throw error;
        }

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unsafe publication entry/
        );
    }
);

// ==========================================
// Historical Execution Publication Validation
// ==========================================

test(

    'HPV-001: unified publication accepts a valid historical empty-state dataset',

    t => {

        const fixture = createFixture(t);

        const result =
            validatePagesPublication(fixture);

        assert.equal(
            result.valid,
            true
        );

        assert.equal(
            result.historicalExecutionDataAvailable,
            false
        );

        assert.equal(
            result.historicalExecutionCount,
            0
        );
    }
);

test(

    'HPV-002: unified publication rejects missing historical reporting files',

    async t => {

        const requiredFiles = [

            'assets/js/dashboard/historical-execution-contract.js',

            'assets/js/dashboard/historical-execution-views.js',

            'data/historical-executions.json'
        ];

        for (const relativePath of requiredFiles) {

            await t.test(

                relativePath,

                subtest => {

                    const fixture =
                        createFixture(subtest);

                    fs.rmSync(

                        path.join(
                            fixture.stage,
                            relativePath
                        )
                    );

                    assert.throws(

                        () =>
                            validatePagesPublication(fixture),

                        error => {

                            assert.ok(

                                error.message.includes(
                                    'Required publication file missing'
                                )
                            );

                            assert.ok(

                                error.message.includes(
                                    relativePath
                                )
                            );

                            return true;
                        }
                    );
                }
            );
        }
    }
);

test(

    'HPV-003: unified publication rejects an invalid historical execution dataset',

    t => {

        const fixture = createFixture(t);

        write(

            path.join(
                fixture.stage,
                'data/historical-executions.json'
            ),

            {
                schemaVersion: '1.0.0',
                available: false,
                execution: null,
                historyUpdatedAt: null,
                executions: [
                    {
                        runId: '123'
                    }
                ]
            }
        );

        assert.throws(

            () => validatePagesPublication(fixture),

            /Unavailable historical dataset contains execution records/
        );
    }
);