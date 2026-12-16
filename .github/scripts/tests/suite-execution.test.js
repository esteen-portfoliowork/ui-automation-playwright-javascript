// Official Suite Execution Regression Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    SUITE_STATUS,

    createPublicationIdentity,

    validateSuiteConfiguration,

    resolveSuite,

    resolveSuiteOutputDirectory,

    readPlaywrightMetrics,

    readTapMetrics,

    determineSuiteStatus,

    createSuiteResult

} = require('../core/suite-execution');

const CONFIG = require(
    '../../config/reporting-suites.json'
);

// ---------- Fixtures ----------

function createContext(overrides = {}) {

    return {

        repository:
            'example/qa-framework',

        runId:
            '123456',

        runAttempt:
            '1',

        executionType:
            'SCHEDULED',

        commitSha:
            'a'.repeat(40),

        releaseTag:
            null,

        officialReportingEligible:
            true,

        publicationEligible:
            true,

        historicalRetentionEligible:
            true,

        publicationPolicy: {
            status: 'ELIGIBLE'
        },

        ...overrides
    };
}

function createWorkspace(t) {

    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'suite-execution-'
        )
    );

    t.after(() => {

        fs.rmSync(
            workspace,
            {
                recursive: true,
                force: true
            }
        );
    });

    return workspace;
}

// ---------- Publication Identity ----------

test('SUE-001: creates shared publication identity', () => {

    const result = createPublicationIdentity(
        createContext()
    );

    assert.equal(
        result.publicationId,
        'qa-framework-123456-1'
    );
});

test('SUE-002: preserves an existing publication identity', () => {

    const result = createPublicationIdentity(

        createContext({

            publicationId:
                'existing-publication-123'
        })
    );

    assert.equal(
        result.publicationId,
        'existing-publication-123'
    );
});

test('SUE-003: rejects ineligible execution context', () => {

    assert.throws(

        () => createPublicationIdentity(

            createContext({

                publicationEligible: false
            })
        ),

        /not eligible/
    );
});

test('SUE-004: rejects regular manual execution', () => {

    assert.throws(

        () => createPublicationIdentity(

            createContext({

                executionType: 'MANUAL'
            })
        ),

        /not eligible/
    );
});

// ---------- Suite Configuration ----------

test('SUE-005: validates all three approved suites', () => {

    assert.equal(

        validateSuiteConfiguration(CONFIG)
            .suites.length,

        3
    );
});

test('SUE-006: rejects duplicate suite registration', () => {

    const config =
        structuredClone(CONFIG);

    config.suites.push(
        config.suites[0]
    );

    assert.throws(

        () => validateSuiteConfiguration(
            config
        ),

        /Duplicate suite/
    );
});

test('SUE-007: rejects missing suite registration', () => {

    const config =
        structuredClone(CONFIG);

    config.suites.pop();

    assert.throws(

        () => validateSuiteConfiguration(
            config
        ),

        /All three/
    );
});

test('SUE-008: rejects unsupported suite IDs', () => {

    assert.throws(

        () => resolveSuite(
            CONFIG,
            'unknown-suite'
        ),

        /Unknown reporting suite/
    );
});

test('SUE-009: resolves isolated suite output directories', () => {

    const root = process.cwd();

    const paths = CONFIG.suites.map(
        suite => resolveSuiteOutputDirectory(

            root,

            suite.id
        )
    );

    assert.equal(

        new Set(paths).size,

        3
    );
});

// ---------- Playwright Metrics ----------

test('SUE-010: reads valid Playwright metrics', t => {

    const workspace =
        createWorkspace(t);

    const file = path.join(
        workspace,
        'results.json'
    );

    fs.writeFileSync(

        file,

        JSON.stringify({

            suites: [{}],

            stats: {

                expected: 8,

                unexpected: 1,

                flaky: 1,

                skipped: 2
            }
        })
    );

    assert.deepEqual(

        readPlaywrightMetrics(file),

        {

            total: 12,

            executed: 10,

            passed: 8,

            failed: 1,

            flaky: 1,

            skipped: 2
        }
    );
});

test('SUE-011: rejects zero executed Playwright tests', t => {

    const workspace =
        createWorkspace(t);

    const file = path.join(
        workspace,
        'results.json'
    );

    fs.writeFileSync(

        file,

        JSON.stringify({

            suites: [],

            stats: {

                expected: 0,

                unexpected: 0,

                flaky: 0,

                skipped: 0
            }
        })
    );

    assert.throws(

        () => readPlaywrightMetrics(
            file
        ),

        /No Playwright tests/
    );
});

// ---------- TAP Metrics ----------

test('SUE-012: reads valid Node.js TAP metrics', t => {

    const workspace =
        createWorkspace(t);

    const file = path.join(
        workspace,
        'results.tap'
    );

    fs.writeFileSync(

        file,

        [

            'TAP version 13',

            '# tests 10',

            '# suites 0',

            '# pass 8',

            '# fail 1',

            '# cancelled 0',

            '# skipped 1',

            '# todo 0'

        ].join('\n')
    );

    const result =
        readTapMetrics(file);

    assert.equal(
        result.total,
        10
    );

    assert.equal(
        result.passed,
        8
    );

    assert.equal(
        result.failed,
        1
    );

    assert.equal(
        result.flaky,
        null
    );
});

test('SUE-013: rejects incomplete TAP metrics', t => {

    const workspace =
        createWorkspace(t);

    const file = path.join(
        workspace,
        'results.tap'
    );

    fs.writeFileSync(

        file,

        'TAP version 13\n# tests 10'
    );

    assert.throws(

        () => readTapMetrics(file),

        /Missing or ambiguous TAP metric/
    );
});

// ---------- Suite Status ----------

test('SUE-014: identifies successful test execution', () => {

    assert.equal(

        determineSuiteStatus({

            exitCode: 0,

            metrics: {
                failed: 0
            }
        }),

        SUITE_STATUS.PASSED
    );
});

test('SUE-015: identifies failed test execution', () => {

    assert.equal(

        determineSuiteStatus({

            exitCode: 1,

            metrics: {
                failed: 2
            }
        }),

        SUITE_STATUS.FAILED
    );
});

test('SUE-016: rejects missing report data', () => {

    assert.equal(

        determineSuiteStatus({

            exitCode: 0,

            metrics: null
        }),

        SUITE_STATUS.ERROR
    );
});

test('SUE-017: identifies infrastructure execution error', () => {

    assert.equal(

        determineSuiteStatus({

            exitCode: 1,

            metrics: {
                failed: 0
            },

            executionError:
                'Browser could not launch.'
        }),

        SUITE_STATUS.ERROR
    );
});

test('SUE-018: rejects inconsistent successful exit code', () => {

    assert.equal(

        determineSuiteStatus({

            exitCode: 0,

            metrics: {
                failed: 1
            }
        }),

        SUITE_STATUS.ERROR
    );
});

test('SUE-019: identifies cancelled execution', () => {

    assert.equal(

        determineSuiteStatus({

            cancelled: true
        }),

        SUITE_STATUS.CANCELLED
    );
});

// ---------- Suite Result Identity ----------

test('SUE-020: all suites share the same publication identity', () => {

    const results = CONFIG.suites.map(
        suite => createSuiteResult({

            context:
                createContext(),

            suite,

            status:
                SUITE_STATUS.PASSED,

            exitCode: 0
        })
    );

    assert.equal(

        new Set(
            results.map(
                result => result.publicationId
            )
        ).size,

        1
    );

    assert.equal(

        new Set(
            results.map(
                result => result.suiteId
            )
        ).size,

        3
    );
});

test('SUE-021: Integration suite uses structured JSON as its primary report', () => {

    const suite = resolveSuite(

        CONFIG,

        'reporting-integration'
    );

    assert.equal(

        suite.reportFormat,

        'node-test-json'
    );

    assert.equal(

        suite.reportFile,

        'results.json'
    );

    assert.equal(

        suite.rawReportFile,

        'results.tap'
    );
});

test('SUE-022: rejects missing raw Integration evidence configuration', () => {

    const config = structuredClone(CONFIG);

    const suite = config.suites.find(

        item =>

            item.id === 'reporting-integration'
    );

    delete suite.rawReportFile;

    assert.throws(

        () => validateSuiteConfiguration(config),

        /Invalid raw reporting integration/
    );
});

test('SUE-023: validates the dedicated portal browser project', () => {

    const suite = resolveSuite(

        CONFIG,

        'reporting-portal'
    );

    assert.equal(

        suite.project,

        'dashboard-chromium'
    );

    assert.equal(

        suite.browser,

        'chromium'
    );

    assert.equal(

        suite.requireDataSourceAnnotation,

        true
    );
});

test('SUE-024: rejects an incorrect portal browser project', () => {

    const config = structuredClone(CONFIG);

    const suite = config.suites.find(

        item =>

            item.id === 'reporting-portal'
    );

    suite.project = 'chromium';

    assert.throws(

        () => validateSuiteConfiguration(config),

        /Invalid Reporting Portal execution configuration/
    );
});

test('SUE-025: portal and E2E output directories remain isolated', () => {

    const root = process.cwd();

    const e2e = resolveSuiteOutputDirectory(

        root,

        'end-to-end'
    );

    const portal = resolveSuiteOutputDirectory(

        root,

        'reporting-portal'
    );

    assert.notEqual(e2e, portal);
});