// Dedicated Suite Result Views Publication Integration Tests

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    generateSuiteResultViews

} = require(
    '../../.github/scripts/reporting/generate-suite-result-views'
);

const {

    createPublicationIdentity

} = require(
    '../../.github/scripts/core/suite-execution'
);

// ---------- Fixture Constants ----------

const SCHEMA_VERSION = '1.0.0';

const COMPLETED_AT =
    '2026-12-18T00:00:02.000Z';

const SUITES = [

    {
        id: 'end-to-end',
        runner: 'playwright',
        artifactRunner: 'PLAYWRIGHT',
        format: 'ALLURE'
    },

    {
        id: 'reporting-integration',
        runner: 'node:test',
        artifactRunner: 'NODE_TEST',
        format: 'NODE_HTML'
    },

    {
        id: 'reporting-portal',
        runner: 'playwright',
        artifactRunner: 'PLAYWRIGHT',
        format: 'ALLURE'
    }

];

// ---------- JSON Utilities ----------

function writeJson(file, data) {

    fs.mkdirSync(

        path.dirname(file),

        { recursive: true }

    );

    fs.writeFileSync(

        file,

        JSON.stringify(data, null, 2) + '\n',

        'utf8'

    );
}

function readJson(file) {

    return JSON.parse(

        fs.readFileSync(file, 'utf8')

    );
}

function updateJson(file, update) {

    const data = readJson(file);

    update(data);

    writeJson(file, data);

    return data;
}

// ---------- Official Execution Context ----------

function createContext() {

    return {

        repository: 'example/qa-framework',

        runId: '123456',

        runAttempt: '2',

        runNumber: '123',

        commitSha: 'a'.repeat(40),

        executionType: 'RELEASE_TAG',

        eventName: 'push',

        releaseTag: 'v0.8.0',

        ref: 'refs/tags/v0.8.0',

        officialReportingEligible: true,

        publicationEligible: true,

        historicalRetentionEligible: true,

        publicationPolicy: {

            status: 'ELIGIBLE'

        }

    };
}

// ---------- Individual Test Records ----------

function createTestRecord(

    testCaseIds,

    status,

    durationMs = 1000

) {

    return {

        testCaseId:
            testCaseIds[0] ?? null,

        testCaseIds,

        status,

        durationMs

    };
}

// ---------- Suite Test Fixtures ----------

function createSuiteTests(suiteId) {

    switch (suiteId) {

        case 'end-to-end':

            return [

                createTestRecord(
                    ['SD-001'],
                    'PASSED',
                    1200
                ),

                createTestRecord(
                    ['SD-002'],
                    'FAILED',
                    2000
                ),

                createTestRecord(
                    ['SD-007', 'SD-008'],
                    'PASSED',
                    1500
                ),

                createTestRecord(
                    ['SD-009'],
                    'FLAKY',
                    3000
                ),

                createTestRecord(
                    [],
                    'SKIPPED',
                    null
                )

            ];

        case 'reporting-integration':

            return [

                createTestRecord(
                    ['AI-001'],
                    'PASSED',
                    100
                ),

                createTestRecord(
                    ['AI-002'],
                    'FAILED',
                    200
                ),

                createTestRecord(
                    ['QI-001'],
                    'PASSED',
                    150
                ),

                createTestRecord(
                    ['QI-002'],
                    'TODO',
                    null
                )

            ];

        case 'reporting-portal':

            return [

                createTestRecord(
                    ['RPD-001'],
                    'PASSED',
                    500
                ),

                createTestRecord(
                    ['MSP-001'],
                    'PASSED',
                    800
                ),

                createTestRecord(
                    ['MSP-002'],
                    'PASSED',
                    900
                )

            ];

        default:

            throw new Error(
                `Unsupported fixture suite: ${suiteId}`
            );
    }
}

// ---------- Independent Fixture Metrics ----------

function createMetrics(tests, runner) {

    const counts = {

        total: tests.length,

        passed: 0,

        failed: 0,

        flaky: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0

    };

    for (const record of tests) {

        counts[record.status.toLowerCase()]++;

    }

    const passRate = Number(

        (

            (counts.passed + counts.flaky) /

            counts.total * 100

        ).toFixed(2)

    );

    return {

        ...counts,

        executed:

            counts.passed +

            counts.failed +

            counts.flaky,

        flaky:

            runner === 'playwright'

                ? counts.flaky

                : null,

        cancelled:

            runner === 'node:test'

                ? counts.cancelled

                : null,

        todo:

            runner === 'node:test'

                ? counts.todo

                : null,

        passRate

    };
}

// ---------- Public Metadata Catalog ----------

function createPublicCatalog() {

    return {

        schemaVersion: SCHEMA_VERSION,

        suites: {

            'end-to-end': {

                'SD-001': {

                    title: 'Login with valid credentials',

                    module: 'Authentication'

                },

                'SD-002': {

                    title: 'Validate invalid credentials',

                    module: 'Authentication'

                },

                'SD-007': {

                    title: 'Validate inventory information',

                    module: 'Inventory'

                },

                'SD-008': {

                    title: 'Validate inventory details',

                    module: 'Inventory'

                },

                'SD-009': {

                    title: 'Validate inventory filtering',

                    module: 'Inventory'

                }

            },

            'reporting-integration': {

                'AI-001': {

                    title: 'Validate reporting availability',

                    module: 'Reporting Availability'

                },

                'AI-002': {

                    title: 'Validate unavailable reporting',

                    module: 'Reporting Availability'

                },

                'QI-001': {

                    title: 'Validate quality intelligence',

                    module: 'Quality Intelligence'

                },

                'QI-002': {

                    title: 'Validate quality metrics',

                    module: 'Quality Intelligence'

                }

            },

            'reporting-portal': {

                'RPD-001': {

                    title: 'Validate unavailable portal results',

                    module: 'Portal Regression'

                },

                'MSP-001': {

                    title: 'Validate overall execution summary',

                    module: 'Multi-Suite Dashboard'

                },

                'MSP-002': {

                    title: 'Validate independent suite metrics',

                    module: 'Multi-Suite Dashboard'

                }

            }

        }

    };
}

// ---------- Temporary Publication Workspace ----------

function createFixture(t) {

    const rootDir = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'suite-views-publication-'

        )

    );

    // Always remove temporary files after the test.

    t.after(() => {

        fs.rmSync(

            rootDir,

            {

                recursive: true,

                force: true

            }

        );

    });

    const outputDirectory = path.join(

        rootDir,

        'official-reporting-results'

    );

    const dataDirectory = path.join(

        outputDirectory,

        'pages',

        'data'

    );

    const contextFile = path.join(

        outputDirectory,

        'execution-context.json'

    );

    const dashboardFile = path.join(

        dataDirectory,

        'multi-suite-dashboard.json'

    );

    const detailedReportsFile = path.join(

        dataDirectory,

        'detailed-reports.json'

    );

    const targetFile = path.join(

        dataDirectory,

        'suite-result-views.json'

    );

    const catalogFile = path.join(

        rootDir,

        '.github',

        'config',

        'public-test-catalog.json'

    );

    const context = createContext();

    const identity =
        createPublicationIdentity(context);

    writeJson(contextFile, context);

    writeJson(

        catalogFile,

        createPublicCatalog()

    );

    const artifactFiles = {};

    const summaries = [];

    const reports = [];

    // ---------- Generate Current-Attempt Evidence ----------

    for (const suite of SUITES) {

        const tests =
            createSuiteTests(suite.id);

        const metrics =
            createMetrics(tests, suite.runner);

        const status =

            metrics.failed > 0

                ? 'FAILED'

                : 'PASSED';

        const artifactDirectory = path.join(

            outputDirectory,

            'downloaded-suites',

            `official-suite-${suite.id}-attempt-${identity.runAttempt}`

        );

        const artifactFile = path.join(

            artifactDirectory,

            'individual-test-results.json'

        );

        artifactFiles[suite.id] =
            artifactFile;

        writeJson(

            artifactFile,

            {

                schemaVersion: SCHEMA_VERSION,

                suiteId: suite.id,

                runner: suite.artifactRunner,

                identity: { ...identity },

                tests

            }

        );

        summaries.push({

            suiteId: suite.id,

            runner: suite.runner,

            execution: { ...identity },

            available: true,

            status,

            completedAt: COMPLETED_AT,

            metrics

        });

        reports.push({

            suiteId: suite.id,

            format: suite.format,

            status,

            completedAt: COMPLETED_AT,

            total: metrics.total,

            failed: metrics.failed,

            url: `reports/${suite.id}/index.html`

        });

    }

    // ---------- Official Dashboard Fixture ----------

    writeJson(

        dashboardFile,

        {

            schemaVersion: SCHEMA_VERSION,

            available: true,

            execution: {

                ...identity,

                eventName: context.eventName,

                runNumber: context.runNumber

            },

            generatedAt: COMPLETED_AT,

            completedAt: COMPLETED_AT,

            suites: summaries

        }

    );

    // ---------- Official Detailed Reports Fixture ----------

    writeJson(

        detailedReportsFile,

        {

            schemaVersion: SCHEMA_VERSION,

            available: true,

            ...identity,

            generatedAt: COMPLETED_AT,

            status: 'FAILED',

            reports

        }

    );

    return {

        rootDir,

        outputDirectory,

        dataDirectory,

        contextFile,

        dashboardFile,

        detailedReportsFile,

        catalogFile,

        targetFile,

        artifactFiles,

        identity

    };
}

// ---------- Generator Execution Utility ----------

function generate(fixture, checkOnly = false) {

    return generateSuiteResultViews({

        rootDir: fixture.rootDir,

        checkOnly

    });
}

// ==========================================
// PUBLICATION GENERATION
// ==========================================

test(

    'SVGI-001: generates dedicated views from current-attempt artifacts',

    t => {

        const fixture = createFixture(t);

        const result = generate(fixture);

        assert.equal(

            fs.existsSync(fixture.targetFile),

            true

        );

        assert.deepEqual(

            readJson(fixture.targetFile),

            result

        );

        assert.equal(

            result.schemaVersion,

            SCHEMA_VERSION

        );

        assert.equal(result.available, true);

        assert.deepEqual(

            result.identity,

            fixture.identity

        );

        assert.equal(result.suites.length, 3);

        const endToEnd = result.suites.find(

            suite => suite.suiteId === 'end-to-end'

        );

        const integration = result.suites.find(

            suite =>
                suite.suiteId === 'reporting-integration'

        );

        const portal = result.suites.find(

            suite =>
                suite.suiteId === 'reporting-portal'

        );

        assert.equal(endToEnd.metrics.total, 5);

        assert.equal(endToEnd.metrics.passRate, 60);

        assert.equal(endToEnd.status, 'FAILED');

        assert.equal(integration.metrics.total, 4);

        assert.equal(integration.metrics.passRate, 50);

        assert.equal(integration.status, 'FAILED');

        assert.equal(portal.metrics.total, 3);

        assert.equal(portal.metrics.passRate, 100);

        assert.equal(portal.status, 'PASSED');

        assert.equal(

            result.suites.reduce(

                (total, suite) =>
                    total + suite.tests.length,

                0

            ),

            12

        );

        assert.deepEqual(

            endToEnd.tests[2].testCaseIds,

            ['SD-007', 'SD-008']

        );

        assert.equal(

            endToEnd.tests[4].title,

            'Test case 5'

        );

        assert.equal(

            integration.metrics.flaky,

            null

        );

        assert.equal(

            endToEnd.metrics.cancelled,

            null

        );

        for (const suite of result.suites) {

            assert.equal(

                suite.reportUrl,

                `reports/${suite.suiteId}/index.html`

            );

        }

    }
);

test(

    'SVGI-002: verifies generated dataset using check mode',

    t => {

        const fixture = createFixture(t);

        const generated = generate(fixture);

        const verified = generate(fixture, true);

        assert.deepEqual(verified, generated);

    }
);

// ==========================================
// OFFICIAL EVIDENCE VALIDATION
// ==========================================

test(

    'SVGI-003: rejects missing individual test results',

    t => {

        const fixture = createFixture(t);

        fs.unlinkSync(

            fixture.artifactFiles['end-to-end']

        );

        assert.throws(

            () => generate(fixture),

            /Required reporting file is missing/

        );

        assert.equal(

            fs.existsSync(fixture.targetFile),

            false

        );

    }
);

test(

    'SVGI-004: rejects stale artifact execution identity',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.artifactFiles['end-to-end'],

            data => {

                data.identity.runAttempt = '1';

            }

        );

        assert.throws(

            () => generate(fixture),

            /Suite result identity mismatch: runAttempt/

        );

    }
);

test(

    'SVGI-005: rejects mismatched dashboard execution identity',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.dashboardFile,

            data => {

                data.execution.commitSha =
                    'b'.repeat(40);

            }

        );

        assert.throws(

            () => generate(fixture),

            /Suite result identity mismatch: commitSha/

        );

    }
);

test(

    'SVGI-006: rejects mismatched detailed report evidence',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.detailedReportsFile,

            data => {

                data.reports[0].failed = 0;

            }

        );

        assert.throws(

            () => generate(fixture),

            /Detailed report evidence mismatch: end-to-end/

        );

    }
);

// ==========================================
// STAGED DATASET VERIFICATION
// ==========================================

test(

    'SVGI-007: rejects modified staged dataset',

    t => {

        const fixture = createFixture(t);

        generate(fixture);

        updateJson(

            fixture.targetFile,

            data => {

                data.suites[0].tests[0].title =
                    'Modified public test title';

            }

        );

        assert.throws(

            () => generate(fixture, true),

            /Staged suite result views do not match official evidence/

        );

    }
);

test(

    'SVGI-008: check mode does not overwrite staged dataset',

    t => {

        const fixture = createFixture(t);

        generate(fixture);

        const before = fs.readFileSync(

            fixture.targetFile

        );

        const beforeStat = fs.statSync(

            fixture.targetFile

        );

        generate(fixture, true);

        const after = fs.readFileSync(

            fixture.targetFile

        );

        const afterStat = fs.statSync(

            fixture.targetFile

        );

        assert.deepEqual(after, before);

        assert.equal(

            afterStat.mtimeMs,

            beforeStat.mtimeMs

        );

    }
);

// ==========================================
// FILESYSTEM INPUT VALIDATION
// ==========================================

test(

    'SVGI-009: rejects malformed reporting JSON',

    t => {

        const fixture = createFixture(t);

        fs.writeFileSync(

            fixture.artifactFiles['end-to-end'],

            '{"invalid":',

            'utf8'

        );

        assert.throws(

            () => generate(fixture),

            /Invalid reporting JSON/

        );

        assert.equal(

            fs.existsSync(fixture.targetFile),

            false

        );

    }
);

test(

    'SVGI-010: rejects symbolic-link input',

    t => {

        const fixture = createFixture(t);

        const original =

            fixture.artifactFiles['end-to-end'];

        const linkedFile = path.join(

            fixture.rootDir,

            'linked-individual-results.json'

        );

        fs.renameSync(

            original,

            linkedFile

        );

        try {

            fs.symlinkSync(

                linkedFile,

                original,

                'file'

            );

        } catch (error) {

            if (

                ['EPERM', 'EACCES', 'ENOSYS', 'ENOTSUP']

                    .includes(error.code)

            ) {

                t.skip(

                    'Symbolic-link creation is unavailable on this platform.'

                );

                return;

            }

            throw error;

        }

        assert.throws(

            () => generate(fixture),

            /Invalid reporting file/

        );

    }
);

// ==========================================
// METRIC RECONCILIATION
// ==========================================

test(

    'SVGI-011: rejects inconsistent suite metrics',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.dashboardFile,

            data => {

                data.suites[0].metrics.total += 1;

            }

        );

        assert.throws(

            () => generate(fixture),

            /Suite test count mismatch: total/

        );

    }
);

test(

    'SVGI-012: failed generation preserves existing staged dataset',

    t => {

        const fixture = createFixture(t);

        generate(fixture);

        const before = fs.readFileSync(

            fixture.targetFile

        );

        updateJson(

            fixture.dashboardFile,

            data => {

                data.suites[0].metrics.total += 1;

            }

        );

        assert.throws(

            () => generate(fixture),

            /Suite test count mismatch: total/

        );

        const after = fs.readFileSync(

            fixture.targetFile

        );

        assert.deepEqual(after, before);

    }
);

test(

    'SVGI-013: rejects stale individual suite summary',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.dashboardFile,

            data => {

                data.suites[0].execution.runAttempt = '1';

            }

        );

        assert.throws(

            () => generate(fixture),

            /Suite result identity mismatch: runAttempt/

        );

    }
);

test(

    'SVGI-014: rejects incorrect detailed report format',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.detailedReportsFile,

            data => {

                data.reports[0].format = 'NODE_HTML';

            }

        );

        assert.throws(

            () => generate(fixture),

            /Required detailed report unavailable: end-to-end/

        );

    }
);

// ==========================================
// SCHEMA VALIDATION
// ==========================================

test(

    'SVGI-015: rejects unsupported dashboard schema',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.dashboardFile,

            data => {

                data.schemaVersion = '99.0.0';

            }

        );

        assert.throws(

            () => generate(fixture),

            /Required official suite evidence is unavailable/

        );

    }
);

test(

    'SVGI-016: rejects unsupported detailed report schema',

    t => {

        const fixture = createFixture(t);

        updateJson(

            fixture.detailedReportsFile,

            data => {

                data.schemaVersion = '99.0.0';

            }

        );

        assert.throws(

            () => generate(fixture),

            /Required official suite evidence is unavailable/

        );

    }
);

// ==========================================
// PUBLICATION DATA PROTECTION
// ==========================================

test(

    'SVGI-017: excludes private test metadata',

    t => {

        const fixture = createFixture(t);

        const privateMarker =

            'SYNTHETIC_PRIVATE_TEST_METADATA';

        updateJson(

            fixture.artifactFiles['end-to-end'],

            data => {

                Object.assign(

                    data.tests[0],

                    {

                        title: privateMarker,

                        error: privateMarker,

                        stack: privateMarker,

                        attachments: [

                            {

                                path: privateMarker

                            }

                        ],

                        logs: privateMarker

                    }

                );

            }

        );

        const result = generate(fixture);

        const published = fs.readFileSync(

            fixture.targetFile,

            'utf8'

        );

        assert.equal(

            published.includes(privateMarker),

            false

        );

        const record = result.suites[0].tests[0];

        assert.equal(

            record.title,

            'Login with valid credentials'

        );

        assert.deepEqual(

            Object.keys(record).sort(),

            [

                'resultId',

                'testCaseId',

                'testCaseIds',

                'title',

                'module',

                'status',

                'durationMs',

                'failureClassification'

            ].sort()

        );

    }
);

test(

    'SVGI-018: rejects missing staged dataset in check mode',

    t => {

        const fixture = createFixture(t);

        assert.equal(

            fs.existsSync(fixture.targetFile),

            false

        );

        assert.throws(

            () => generate(fixture, true),

            /Required reporting file is missing/

        );

        assert.equal(

            fs.existsSync(fixture.targetFile),

            false

        );

    }
);

test(

    'SVGI-019: ignores previous-attempt artifacts',

    t => {

        const fixture = createFixture(t);

        const staleArtifact = path.join(

            fixture.outputDirectory,

            'downloaded-suites',

            'official-suite-end-to-end-attempt-1',

            'individual-test-results.json'

        );

        // Deliberately invalid previous-attempt evidence.

        writeJson(

            staleArtifact,

            {

                schemaVersion: '99.0.0',

                identity: {

                    runAttempt: '1'

                },

                tests: []

            }

        );

        const result = generate(fixture);

        assert.equal(

            result.identity.runAttempt,

            '2'

        );

        assert.equal(

            result.suites[0].metrics.total,

            5

        );

        assert.equal(

            result.suites[0].metrics.passRate,

            60

        );

    }
);

test(

    'SVGI-020: rejects cancelled official test execution',

    t => {

        const fixture = createFixture(t);

        const artifact = updateJson(

            fixture.artifactFiles['reporting-integration'],

            data => {

                data.tests[0].status = 'CANCELLED';

            }

        );

        updateJson(

            fixture.dashboardFile,

            data => {

                const summary = data.suites.find(

                    suite =>

                        suite.suiteId ===
                            'reporting-integration'

                );

                summary.metrics = createMetrics(

                    artifact.tests,

                    'node:test'

                );

            }

        );

        assert.throws(

            () => generate(fixture),

            /Cancelled test execution cannot be published/

        );

    }
);