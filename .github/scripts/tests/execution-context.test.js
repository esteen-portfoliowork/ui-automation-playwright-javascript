// Official Execution Context Regression Tests

// ---------- Imports ----------

const test = require('node:test');
const assert = require('node:assert/strict');

const {
    EXECUTION_TYPES,
    isValidReleaseTag,
    resolveReleaseTag,
    resolveExecutionType,
    createExecutionContext
} = require('../core/execution-context');

// ---------- Test Configuration ----------

const CONFIG = require(
    '../../config/official-reporting.json'
);

// ---------- Test Helpers ----------

function createContext(overrides = {}) {

    return createExecutionContext({

        eventName: 'schedule',

        ref: 'refs/heads/main',

        sha: 'a'.repeat(40),

        repository:
            'example/ui-automation-playwright-javascript',

        workflow:
            'Official Reporting Execution',

        runId: '123456',

        runNumber: '100',

        runAttempt: '1',

        generatedAt:
            '2026-12-14T00:00:00.000Z',

        eventPayload: {},

        config: structuredClone(CONFIG),

        ...overrides
    });
}

function createReleaseContext(overrides = {}) {

    return createContext({

        eventName: 'push',

        ref: 'refs/tags/v0.8.0',

        eventPayload: {
            created: true,
            deleted: false,
            forced: false
        },

        ...overrides
    });
}

// ---------- Execution Classification ----------

test('EXC-001: identifies scheduled execution', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'schedule',
            ref: 'refs/heads/main'
        }),
        EXECUTION_TYPES.SCHEDULED
    );
});

test('EXC-002: identifies pull request execution', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'pull_request',
            ref: 'refs/pull/123/merge'
        }),
        EXECUTION_TYPES.PULL_REQUEST
    );
});

test('EXC-003: identifies branch push execution', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'push',
            ref: 'refs/heads/main'
        }),
        EXECUTION_TYPES.PUSH
    );
});

test('EXC-004: identifies manual execution', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'workflow_dispatch',
            ref: 'refs/heads/main'
        }),
        EXECUTION_TYPES.MANUAL
    );
});

test('EXC-005: identifies valid release-tag execution', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'push',
            ref: 'refs/tags/v0.8.0'
        }),
        EXECUTION_TYPES.RELEASE_TAG
    );
});

test('EXC-006: identifies invalid version tag as unknown', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'push',
            ref: 'refs/tags/v0.8.0-test'
        }),
        EXECUTION_TYPES.UNKNOWN
    );
});

test('EXC-007: identifies unsupported events as unknown', () => {

    assert.equal(
        resolveExecutionType({
            eventName: 'repository_dispatch'
        }),
        EXECUTION_TYPES.UNKNOWN
    );
});

// ---------- Release Version Validation ----------

test('EXC-008: accepts stable release version tags', () => {

    const validTags = [
        'v0.8.0',
        'v0.8.1',
        'v1.0.0',
        'v10.20.30',
        'v0.0.0'
    ];

    for (const tag of validTags) {

        assert.equal(
            isValidReleaseTag(tag),
            true,
            `Expected valid tag: ${tag}`
        );
    }
});

test('EXC-009: rejects invalid release version tags', () => {

    const invalidTags = [
        '0.8.0',
        'v0.8',
        'v0.8.0-beta',
        'v0.8.0-rc.1',
        'v0.8.0+build',
        'v01.8.0',
        'v1.01.0',
        'v1.0.01',
        'v1.0.0.1',
        'V1.0.0',
        'latest',
        '',
        null,
        undefined
    ];

    for (const tag of invalidTags) {

        assert.equal(
            isValidReleaseTag(tag),
            false,
            `Expected invalid tag: ${tag}`
        );
    }
});

test('EXC-010: resolves release tags from Git refs', () => {

    assert.equal(
        resolveReleaseTag(
            'refs/tags/v0.8.0'
        ),
        'v0.8.0'
    );

    assert.equal(
        resolveReleaseTag(
            'refs/heads/main'
        ),
        null
    );

    assert.equal(
        resolveReleaseTag(null),
        null
    );
});

// ---------- Official Eligibility ----------

test('EXC-011: scheduled executions are eligible', () => {

    const context = createContext();

    assert.equal(
        context.officialReportingEligible,
        true
    );

    assert.equal(
        context.executionType,
        'SCHEDULED'
    );
});

test('EXC-012: new stable release tags are eligible', () => {

    const context =
        createReleaseContext();

    assert.equal(
        context.officialReportingEligible,
        true
    );

    assert.equal(
        context.executionType,
        'RELEASE_TAG'
    );
});

test('EXC-013: pull requests are not officially eligible', () => {

    const context = createContext({

        eventName: 'pull_request',

        ref: 'refs/pull/123/merge'
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

test('EXC-014: branch pushes are not officially eligible', () => {

    const context = createContext({

        eventName: 'push',

        ref: 'refs/heads/main'
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

test('EXC-015: manual executions are not officially eligible', () => {

    const context = createContext({

        eventName: 'workflow_dispatch'
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

test('EXC-016: invalid release versions are not eligible', () => {

    const context = createReleaseContext({

        ref: 'refs/tags/v0.8.0-test'
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );

    assert.equal(
        context.executionType,
        'UNKNOWN'
    );
});

// ---------- Disabled Configuration ----------

test('EXC-017: disabled official reporting rejects execution', () => {

    const config =
        structuredClone(CONFIG);

    config.enabled = false;

    const context = createContext({
        config
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );

    assert.match(
        context.eligibilityReason,
        /disabled/
    );
});

test('EXC-018: disabled scheduling rejects scheduled execution', () => {

    const config =
        structuredClone(CONFIG);

    config.scheduledExecution.enabled =
        false;

    const context = createContext({
        config
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

test('EXC-019: disabled release execution rejects tags', () => {

    const config =
        structuredClone(CONFIG);

    config.releaseTagExecution.enabled =
        false;

    const context =
        createReleaseContext({
            config
        });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

// ---------- Release Tag Safety ----------

test('EXC-020: rejects deleted release tags', () => {

    const context =
        createReleaseContext({

            eventPayload: {
                created: false,
                deleted: true,
                forced: false
            }
        });

    assert.equal(
        context.officialReportingEligible,
        false
    );

    assert.match(
        context.eligibilityReason,
        /Deleted/
    );
});

test('EXC-021: rejects updates to existing release tags', () => {

    const context =
        createReleaseContext({

            eventPayload: {
                created: false,
                deleted: false,
                forced: false
            }
        });

    assert.equal(
        context.officialReportingEligible,
        false
    );

    assert.match(
        context.eligibilityReason,
        /newly created/
    );
});

test('EXC-022: rejects force-updated release tags', () => {

    const context =
        createReleaseContext({

            eventPayload: {
                created: false,
                deleted: false,
                forced: true
            }
        });

    assert.equal(
        context.officialReportingEligible,
        false
    );

    assert.match(
        context.eligibilityReason,
        /Force-updated/
    );
});

// ---------- Metadata Preservation ----------

test('EXC-023: preserves release execution metadata', () => {

    const context =
        createReleaseContext();

    assert.equal(
        context.releaseTag,
        'v0.8.0'
    );

    assert.equal(
        context.releaseVersion,
        '0.8.0'
    );

    assert.equal(
        context.commitSha,
        'a'.repeat(40)
    );

    assert.equal(
        context.runId,
        '123456'
    );

    assert.equal(
        context.runAttempt,
        '1'
    );

    assert.equal(context.release, true);
    assert.equal(context.scheduled, false);
});

test('EXC-024: preserves scheduled execution metadata', () => {

    const context = createContext();

    assert.equal(
        context.executionType,
        'SCHEDULED'
    );

    assert.equal(
        context.releaseTag,
        null
    );

    assert.equal(
        context.releaseVersion,
        null
    );

    assert.equal(
        context.ref,
        'refs/heads/main'
    );

    assert.equal(context.scheduled, true);
    assert.equal(context.release, false);
});

// ---------- Publication Policy ----------

test('EXC-025: rejects executions excluded by publication policy', () => {

    const config =
        structuredClone(CONFIG);

    config.publication.eligibleExecutionTypes = [
        'RELEASE_TAG'
    ];

    const context = createContext({
        config
    });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});

test('EXC-026: rejects release execution without tag creation evidence', () => {

    const context =
        createReleaseContext({

            eventPayload: {}
        });

    assert.equal(
        context.officialReportingEligible,
        false
    );
});


// ---------- Publication Policy Integration ----------

test('EXC-027: scheduled context includes publication eligibility', () => {

    const context = createContext();

    assert.equal(
        context.publicationEligible,
        true
    );

    assert.equal(
        context.historicalRetentionEligible,
        true
    );

    assert.equal(
        context.publicationPolicy.status,
        'ELIGIBLE'
    );

    assert.equal(
        context.publicationPolicy.reasonCode,
        'SCHEDULED_EXECUTION_ALLOWED'
    );
});

test('EXC-028: release context includes publication eligibility', () => {

    const context = createReleaseContext();

    assert.equal(
        context.publicationEligible,
        true
    );

    assert.equal(
        context.historicalRetentionEligible,
        true
    );

    assert.equal(
        context.publicationPolicy.reasonCode,
        'RELEASE_TAG_EXECUTION_ALLOWED'
    );
});

test('EXC-029: regular push context is not eligible for publication', () => {

    const context = createContext({

        eventName: 'push',

        ref: 'refs/heads/main'
    });

    assert.equal(
        context.publicationEligible,
        false
    );

    assert.equal(
        context.historicalRetentionEligible,
        false
    );

    assert.equal(
        context.publicationPolicy.status,
        'INELIGIBLE'
    );
});

test('EXC-030: publication policy preserves backward-compatible eligibility', () => {

    const context = createContext();

    assert.equal(

        context.officialReportingEligible,

        context.publicationPolicy
            .officialReportingEligible
    );

    assert.equal(

        context.eligibilityReason,

        context.publicationPolicy.reason
    );
});

test('EXC-031: execution context preserves release event evidence', () => {

    const context = createReleaseContext();

    assert.deepEqual(
        context.eventEvidence,
        {
            created: true,
            deleted: false,
            forced: false
        }
    );
});