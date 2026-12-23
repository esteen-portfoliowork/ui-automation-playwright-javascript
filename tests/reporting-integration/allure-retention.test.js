// Historical Allure Report Retention Integration Tests

// ---------- Imports ----------

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    retainOfficialReports

} = require(
    '../../.github/scripts/reporting/retain-allure-reports'
);

const {

    createPublicationIdentity

} = require(
    '../../.github/scripts/core/suite-execution'
);

// ---------- Supported Suites ----------

const SUITES = [

    'end-to-end',
    'reporting-integration',
    'reporting-portal'
];

const ALLURE_SUITES = [

    'end-to-end',
    'reporting-portal'
];

// ---------- File Utilities ----------

function writeFile(filePath, content) {

    fs.mkdirSync(
        path.dirname(filePath),
        { recursive: true }
    );

    fs.writeFileSync(
        filePath,
        content
    );
}

function writeJson(filePath, data) {

    writeFile(
        filePath,
        JSON.stringify(data, null, 2)
    );
}

function readJson(filePath) {

    return JSON.parse(
        fs.readFileSync(filePath, 'utf8')
    );
}

// ---------- Retention Configuration ----------

function createRetentionConfig(overrides = {}) {

    return {

        schemaVersion: '1.0.0',

        compatibilityVersion: 1,

        enabled: true,

        scheduled: {
            maxReports: 2
        },

        release: {
            maxReports: 2
        },

        history: {
            maxEntries: 20
        },

        ...overrides
    };
}

// ---------- Isolated Test Workspace ----------

function createWorkspace(t, configOverrides = {}) {

    const rootDir = fs.mkdtempSync(

        path.join(
            os.tmpdir(),
            'allure-retention-integration-'
        )
    );

    t.after(() => {

        fs.rmSync(rootDir, {

            recursive: true,
            force: true
        });
    });

    const storeDir = path.join(

        rootDir,
        'allure-history-store'
    );

    const outputDir = path.join(

        rootDir,
        'official-reporting-results'
    );

    const stageDir = path.join(

        outputDir,
        'pages'
    );

    fs.mkdirSync(storeDir, {

        recursive: true
    });

    // Retention configuration.

    writeJson(

        path.join(
            rootDir,
            '.github/config/allure-retention.json'
        ),

        createRetentionConfig(configOverrides)
    );

    // Official execution configuration.

    writeJson(

        path.join(
            rootDir,
            '.github/config/official-reporting.json'
        ),

        {

            execution: {

                browser: 'chromium',

                environment: 'qa',

                mode: 'headless',

                workers: 2,

                retries: 1,

                excludedTag: '@skip'
            }
        }
    );

    // Use the repository's pinned Allure versions.

    const repositoryRoot = path.resolve(

        __dirname,
        '../..'
    );

    const packageLock = readJson(

        path.join(
            repositoryRoot,
            'package-lock.json'
        )
    );

    writeJson(

        path.join(
            rootDir,
            'package-lock.json'
        ),

        packageLock
    );

    return {

        rootDir,
        storeDir,
        outputDir,
        stageDir
    };
}

// ---------- Official Execution Context ----------

function createContext(overrides = {}) {

    return {

        repository: 'example/qa-framework',

        runId: '100',

        runAttempt: '1',

        executionType: 'SCHEDULED',

        commitSha: 'a'.repeat(40),

        releaseTag: null,

        ref: 'refs/heads/main',

        officialReportingEligible: true,

        publicationEligible: true,

        historicalRetentionEligible: true,

        publicationPolicy: {

            status: 'ELIGIBLE'
        },

        ...overrides
    };
}

// ---------- Release Execution Context ----------

function createReleaseContext(runId, releaseTag) {

    return createContext({

        runId: String(runId),

        executionType: 'RELEASE_TAG',

        releaseTag,

        ref: `refs/tags/${releaseTag}`
    });
}

// ---------- Prepare Detailed Report Fixtures ----------

function preparePublication(

    workspace,

    context,

    generatedAt = '2026-12-20T00:00:00Z'

) {

    const identity = createPublicationIdentity(
        context
    );

    // Each publication starts with a fresh Pages stage.

    fs.rmSync(workspace.stageDir, {

        recursive: true,
        force: true
    });

    // Official execution context.

    writeJson(

        path.join(
            workspace.outputDir,
            'execution-context.json'
        ),

        context
    );

    // Detailed report publication catalog.

    writeJson(

        path.join(
            workspace.stageDir,
            'data',
            'detailed-reports.json'
        ),

        {

            schemaVersion: '1.0.0',

            available: true,

            ...identity,

            generatedAt,

            status: 'PASSED',

            reports: SUITES.map(suiteId => ({

                suiteId,

                format:
                    suiteId === 'reporting-integration'
                        ? 'NODE_HTML'
                        : 'ALLURE',

                status: 'PASSED',

                completedAt: generatedAt,

                total: 10,

                failed: 0,

                url: `reports/${suiteId}/index.html`
            }))
        }
    );

    // Generate representative detailed report files.

    for (const suiteId of SUITES) {

        const reportDirectory = path.join(

            workspace.stageDir,

            'reports',

            suiteId
        );

        writeFile(

            path.join(
                reportDirectory,
                'index.html'
            ),

            `<html>${suiteId} run ${context.runId} attempt ${context.runAttempt}</html>`
        );

        // Only Playwright suites use Allure history.

        if (ALLURE_SUITES.includes(suiteId)) {

            writeJson(

                path.join(
                    reportDirectory,
                    'history',
                    'history.json'
                ),

                {}
            );

            writeJson(

                path.join(
                    reportDirectory,
                    'history',
                    'history-trend.json'
                ),

                [

                    {

                        buildOrder: Number(
                            context.runId
                        ),

                        data: {

                            passed: 10,

                            failed: 0,

                            total: 10
                        }
                    }
                ]
            );

            // Representative Allure report assets.

            writeJson(

                path.join(
                    reportDirectory,
                    'widgets',
                    'summary.json'
                ),

                {

                    statistic: {

                        passed: 10,

                        failed: 0,

                        total: 10
                    }
                }
            );
        }
    }

    return identity;
}

// ---------- Execute Historical Retention ----------

function executeRetention(workspace) {

    return retainOfficialReports({

        rootDir: workspace.rootDir,

        storeDir: workspace.storeDir
    });
}

// ---------- Archive Helpers ----------

function getArchiveDirectory(

    workspace,

    runId,

    runAttempt = '1'

) {

    return path.join(

        workspace.storeDir,

        'archives',

        `run-${runId}-attempt-${runAttempt}`
    );
}

function getArchiveCatalog(workspace) {

    return readJson(

        path.join(
            workspace.storeDir,
            'archive-catalog.json'
        )
    );
}

function getPublicHistoryDirectory(workspace) {

    return path.join(

        workspace.stageDir,

        'reports',

        'history'
    );
}

function publish(

    workspace,

    context,

    generatedAt

) {

    preparePublication(

        workspace,

        context,

        generatedAt
    );

    return executeRetention(workspace);
}

// ---------- Storage Snapshot ----------

function snapshotDirectory(directory) {

    const snapshot = {};

    function visit(currentDirectory) {

        const entries = fs.readdirSync(

            currentDirectory,

            { withFileTypes: true }
        );

        for (const entry of entries) {

            const entryPath = path.join(

                currentDirectory,

                entry.name
            );

            const relativePath = path.relative(

                directory,

                entryPath

            ).split(path.sep).join('/');

            if (entry.isDirectory()) {

                snapshot[relativePath + '/'] =
                    'DIRECTORY';

                visit(entryPath);

            } else {

                snapshot[relativePath] =
                    fs.readFileSync(entryPath)
                        .toString('base64');
            }
        }
    }

    visit(directory);

    return snapshot;
}

// ---------- AHI-001: First Publication ----------

test(

    'AHI-001: first publication creates a persistent archive',

    t => {

        const workspace = createWorkspace(t);

        const result = publish(

            workspace,

            createContext(),

            '2026-12-20T00:00:00Z'
        );

        assert.equal(result.enabled, true);

        assert.equal(result.retainedReports, 1);

        assert.equal(result.scheduledReports, 1);

        const archive = getArchiveDirectory(

            workspace,

            '100'
        );

        for (const suiteId of SUITES) {

            assert.equal(

                fs.existsSync(

                    path.join(
                        archive,
                        suiteId,
                        'index.html'
                    )
                ),

                true
            );
        }

        const catalog = getArchiveCatalog(
            workspace
        );

        assert.equal(catalog.entries.length, 1);

        assert.equal(

            catalog.entries[0].runId,

            '100'
        );

        assert.equal(

            fs.existsSync(

                path.join(
                    getPublicHistoryDirectory(workspace),
                    'index.html'
                )
            ),

            true
        );
    }
);

// ---------- AHI-002: Repeated Publication ----------

test(

    'AHI-002: second publication preserves previous reports',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const previousArchive = getArchiveDirectory(

            workspace,

            '100'
        );

        const previousSnapshot =
            snapshotDirectory(previousArchive);

        const result = publish(

            workspace,

            createContext({ runId: '101' }),

            '2026-12-21T00:00:00Z'
        );

        assert.equal(result.retainedReports, 2);

        assert.equal(

            fs.existsSync(previousArchive),

            true
        );

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '101'
                )
            ),

            true
        );

        assert.deepEqual(

            snapshotDirectory(previousArchive),

            previousSnapshot
        );

        const catalog = getArchiveCatalog(
            workspace
        );

        assert.deepEqual(

            catalog.entries.map(entry => entry.runId),

            ['101', '100']
        );
    }
);

// ---------- AHI-003: Scheduled Archive Pruning ----------

test(

    'AHI-003: expired scheduled archives are physically removed',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        publish(

            workspace,

            createContext({ runId: '101' }),

            '2026-12-21T00:00:00Z'
        );

        const result = publish(

            workspace,

            createContext({ runId: '102' }),

            '2026-12-22T00:00:00Z'
        );

        assert.equal(result.scheduledReports, 2);

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '100'
                )
            ),

            false
        );

        for (const runId of ['101', '102']) {

            assert.equal(

                fs.existsSync(

                    getArchiveDirectory(
                        workspace,
                        runId
                    )
                ),

                true
            );
        }

        const catalog = getArchiveCatalog(
            workspace
        );

        assert.deepEqual(

            catalog.entries.map(entry => entry.runId),

            ['102', '101']
        );

        // Expired reports must not remain in Pages.

        assert.equal(

            fs.existsSync(

                path.join(

                    getPublicHistoryDirectory(workspace),

                    'run-100-attempt-1'
                )
            ),

            false
        );
    }
);

// ---------- AHI-004: Release Archive Protection ----------

test(

    'AHI-004: scheduled pruning preserves release archives',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createReleaseContext(
                '200',
                'v0.8.0'
            ),

            '2026-12-19T00:00:00Z'
        );

        for (const runId of ['100', '101', '102']) {

            publish(

                workspace,

                createContext({ runId }),

                new Date(

                    Date.UTC(
                        2026,
                        11,
                        20 + Number(runId) - 100
                    )

                ).toISOString()
            );
        }

        const catalog = getArchiveCatalog(
            workspace
        );

        assert.equal(

            catalog.entries.filter(

                entry =>
                    entry.executionType === 'SCHEDULED'

            ).length,

            2
        );

        assert.equal(

            catalog.entries.filter(

                entry =>
                    entry.executionType === 'RELEASE_TAG'

            ).length,

            1
        );

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '200'
                )
            ),

            true
        );

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '100'
                )
            ),

            false
        );
    }
);

// ---------- AHI-005: Workflow Rerun ----------

test(

    'AHI-005: workflow rerun replaces its previous archived attempt',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({

                runId: '100',

                runAttempt: '1'
            }),

            '2026-12-20T00:00:00Z'
        );

        const result = publish(

            workspace,

            createContext({

                runId: '100',

                runAttempt: '2'
            }),

            '2026-12-20T01:00:00Z'
        );

        assert.equal(result.retainedReports, 1);

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '100',
                    '1'
                )
            ),

            false
        );

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '100',
                    '2'
                )
            ),

            true
        );

        const catalog = getArchiveCatalog(
            workspace
        );

        assert.equal(catalog.entries.length, 1);

        assert.equal(

            catalog.entries[0].runAttempt,

            '2'
        );
    }
);

// ---------- AHI-006: Ineligible Execution ----------

test(

    'AHI-006: ineligible execution cannot modify historical storage',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const before = snapshotDirectory(
            workspace.storeDir
        );

        const context = createContext({

            runId: '101'
        });

        preparePublication(

            workspace,

            context,

            '2026-12-21T00:00:00Z'
        );

        // Make the context ineligible after fixture
        // preparation so the production function
        // performs the eligibility rejection.

        writeJson(

            path.join(

                workspace.outputDir,

                'execution-context.json'
            ),

            {

                ...context,

                executionType: 'MANUAL',

                publicationEligible: false,

                historicalRetentionEligible: false,

                publicationPolicy: {

                    status: 'INELIGIBLE'
                }
            }
        );

        assert.throws(

            () => executeRetention(workspace),

            /not eligible/
        );

        assert.deepEqual(

            snapshotDirectory(workspace.storeDir),

            before
        );
    }
);

// ---------- AHI-007: Missing Detailed Report ----------

test(

    'AHI-007: missing suite report prevents historical retention',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const before = snapshotDirectory(
            workspace.storeDir
        );

        preparePublication(

            workspace,

            createContext({ runId: '101' }),

            '2026-12-21T00:00:00Z'
        );

        // Simulate an incomplete report publication.

        fs.rmSync(

            path.join(

                workspace.stageDir,

                'reports',

                'reporting-portal'
            ),

            {

                recursive: true,

                force: true
            }
        );

        assert.throws(

            () => executeRetention(workspace),

            /Missing detailed report/
        );

        assert.deepEqual(

            snapshotDirectory(workspace.storeDir),

            before
        );
    }
);

// ---------- AHI-008: Historical Report Links ----------

test(

    'AHI-008: historical report links resolve to actual HTML files',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const publicHistory =
            getPublicHistoryDirectory(workspace);

        const archivePage = fs.readFileSync(

            path.join(
                publicHistory,
                'index.html'
            ),

            'utf8'
        );

        for (const suiteId of SUITES) {

            const relativeUrl =

                `run-100-attempt-1/${suiteId}/index.html`;

            assert.ok(

                archivePage.includes(
                    `href="${relativeUrl}"`
                )
            );

            assert.equal(

                fs.existsSync(

                    path.join(
                        publicHistory,
                        relativeUrl
                    )
                ),

                true
            );
        }

        // Verify the public and persistent catalogs match.

        const publicCatalog = readJson(

            path.join(

                publicHistory,

                'archive-catalog.json'
            )
        );

        assert.deepEqual(

            publicCatalog,

            getArchiveCatalog(workspace)
        );
    }
);

// ---------- AHI-009: Stable Latest Report Links ----------

test(

    'AHI-009: latest report links remain unchanged after retention',

    t => {

        const workspace = createWorkspace(t);

        preparePublication(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const catalogPath = path.join(

            workspace.stageDir,

            'data',

            'detailed-reports.json'
        );

        const before = readJson(catalogPath);

        const latestReports = new Map();

        for (const suiteId of SUITES) {

            const reportPath = path.join(

                workspace.stageDir,

                'reports',

                suiteId,

                'index.html'
            );

            latestReports.set(

                reportPath,

                fs.readFileSync(reportPath, 'utf8')
            );
        }

        executeRetention(workspace);

        const after = readJson(catalogPath);

        assert.deepEqual(after, before);

        assert.deepEqual(

            after.reports.map(report => report.url),

            [

                'reports/end-to-end/index.html',

                'reports/reporting-integration/index.html',

                'reports/reporting-portal/index.html'
            ]
        );

        for (const [reportPath, content] of latestReports) {

            assert.equal(

                fs.readFileSync(reportPath, 'utf8'),

                content
            );
        }
    }
);

// ---------- AHI-010: Disabled Retention ----------

test(

    'AHI-010: disabled retention does not modify persistent storage',

    t => {

        const workspace = createWorkspace(t);

        publish(

            workspace,

            createContext({ runId: '100' }),

            '2026-12-20T00:00:00Z'
        );

        const before = snapshotDirectory(
            workspace.storeDir
        );

        writeJson(

            path.join(

                workspace.rootDir,

                '.github/config/allure-retention.json'
            ),

            createRetentionConfig({

                enabled: false
            })
        );

        preparePublication(

            workspace,

            createContext({ runId: '101' }),

            '2026-12-21T00:00:00Z'
        );

        const result = executeRetention(workspace);

        assert.equal(result.enabled, false);

        assert.deepEqual(

            snapshotDirectory(workspace.storeDir),

            before
        );

        assert.equal(

            fs.existsSync(

                getArchiveDirectory(
                    workspace,
                    '101'
                )
            ),

            false
        );

        const publicHistory =
            getPublicHistoryDirectory(workspace);

        assert.equal(

            fs.existsSync(

                path.join(
                    publicHistory,
                    'index.html'
                )
            ),

            true
        );

        assert.equal(

            fs.existsSync(

                path.join(
                    publicHistory,
                    'archive-catalog.json'
                )
            ),

            false
        );
    }
);