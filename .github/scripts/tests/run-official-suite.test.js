// Official Suite Runner Unit Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const {

    createIndividualResultIdentity,

    validateIndividualResultCounts

} = require('../testing/run-official-suite');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

// ---------- Execution Context Fixture ----------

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

// ---------- Playwright Metrics Fixture ----------

function createPlaywrightMetrics(overrides = {}) {

    return {

        total: 4,

        passed: 1,

        failed: 1,

        flaky: 1,

        skipped: 1,

        ...overrides
    };
}

// ---------- Node.js Metrics Fixture ----------

function createNodeMetrics(overrides = {}) {

    return {

        total: 4,

        passed: 1,

        failed: 1,

        skipped: 1,

        cancelled: 0,

        todo: 1,

        flaky: null,

        ...overrides
    };
}

// ---------- Individual Result Publication Identity ----------

test('IRI-001: individual result identity uses centralized publication identity', () => {

    const context = createContext({

        publicationId:
            'existing-publication-123',

        executionType:
            'RELEASE_TAG',

        releaseTag:
            'v0.8.0',

        ref:
            'refs/tags/v0.8.0'
    });

    const identity =
        createIndividualResultIdentity(context);

    const expected =
        createPublicationIdentity(context);

    assert.deepEqual(
        identity,
        expected
    );

    assert.equal(

        identity.publicationId,

        'existing-publication-123'
    );

    assert.equal(
        identity.executionType,
        'RELEASE_TAG'
    );

    assert.equal(
        identity.releaseTag,
        'v0.8.0'
    );
});

test('IRI-002: generates missing publication ID consistently', () => {

    const context = createContext({

        runAttempt: '2'
    });

    const identity =
        createIndividualResultIdentity(context);

    assert.deepEqual(

        identity,

        createPublicationIdentity(context)
    );

    assert.equal(

        identity.publicationId,

        'qa-framework-123456-2'
    );

    assert.equal(
        identity.runId,
        '123456'
    );

    assert.equal(
        identity.runAttempt,
        '2'
    );

    assert.equal(
        identity.releaseTag,
        null
    );
});

// ---------- Individual Result Count Reconciliation ----------

test('IRI-003: reconciles Playwright individual result counts', () => {

    const result = validateIndividualResultCounts({

        runner: 'PLAYWRIGHT',

        tests: [

            { status: 'PASSED' },

            { status: 'FAILED' },

            { status: 'FLAKY' },

            { status: 'SKIPPED' }
        ],

        metrics:
            createPlaywrightMetrics()
    });

    assert.equal(
        result,
        true
    );
});

test('IRI-004: reconciles Node.js individual result counts', () => {

    const result = validateIndividualResultCounts({

        runner: 'NODE_TEST',

        tests: [

            { status: 'PASSED' },

            { status: 'FAILED' },

            { status: 'SKIPPED' },

            { status: 'TODO' }
        ],

        metrics:
            createNodeMetrics()
    });

    assert.equal(
        result,
        true
    );
});

test('IRI-005: rejects mismatched individual result counts', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'PLAYWRIGHT',

            tests: [

                { status: 'PASSED' }
            ],

            metrics: createPlaywrightMetrics({

                total: 2,

                passed: 2,

                failed: 0,

                flaky: 0,

                skipped: 0
            })
        }),

        /Individual result count mismatch/
    );
});

test('IRI-006: rejects unsupported individual result status', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'NODE_TEST',

            tests: [

                { status: 'ERROR' }
            ],

            metrics: createNodeMetrics({

                total: 1,

                passed: 0,

                failed: 1,

                skipped: 0,

                todo: 0
            })
        }),

        /Unsupported individual test status/
    );
});

test('IRI-007: rejects unsupported individual result runner', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'UNKNOWN',

            tests: [],

            metrics: {

                total: 0,

                passed: 0,

                failed: 0,

                skipped: 0
            }
        }),

        /Unsupported individual result runner/
    );
});

test('IRI-008: rejects unavailable individual result records', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'NODE_TEST',

            tests: null,

            metrics: {}
        }),

        /Individual result reconciliation data is unavailable/
    );
});

// ---------- Runner-Specific Status Validation ----------

test('IRI-009: rejects flaky Node.js results', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'NODE_TEST',

            tests: [

                { status: 'FLAKY' }
            ],

            metrics: createNodeMetrics({

                total: 1,

                passed: 0,

                failed: 0,

                skipped: 0,

                cancelled: 0,

                todo: 0
            })
        }),

        /Unsupported individual test status/
    );
});

test('IRI-010: rejects TODO Playwright results', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'PLAYWRIGHT',

            tests: [

                { status: 'TODO' }
            ],

            metrics: createPlaywrightMetrics({

                total: 1,

                passed: 0,

                failed: 0,

                skipped: 0,

                flaky: 0
            })
        }),

        /Unsupported individual test status/
    );
});

test('IRI-011: rejects cancelled Playwright results', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'PLAYWRIGHT',

            tests: [

                { status: 'CANCELLED' }
            ],

            metrics: createPlaywrightMetrics({

                total: 1,

                passed: 0,

                failed: 0,

                skipped: 0,

                flaky: 0
            })
        }),

        /Unsupported individual test status/
    );
});

test('IRI-012: rejects malformed individual test records', () => {

    assert.throws(

        () => validateIndividualResultCounts({

            runner: 'NODE_TEST',

            tests: [null],

            metrics: createNodeMetrics({

                total: 1,

                passed: 0,

                failed: 0,

                skipped: 0,

                cancelled: 0,

                todo: 0
            })
        }),

        /Unsupported individual test status/
    );
});