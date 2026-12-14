// Reporting Publication Policy Regression Tests

// ---------- Imports ----------

const test = require('node:test');

const assert = require('node:assert/strict');

const {

    POLICY_VERSION,

    PUBLICATION_STATUS,

    REASON_CODES,

    evaluatePublicationEligibility,

    validatePublicationPolicyConfig

} = require('../core/reporting-publication-policy');

// ---------- Isolated Policy Configuration ----------

// Do not depend on mutable production configuration.

function createConfig() {

    return {

        enabled: true,

        scheduledExecution: {
            enabled: true
        },

        releaseTagExecution: {
            enabled: true,
            stableVersionsOnly: true,
            requireNewTag: true
        },

        publication: {
            eligibleExecutionTypes: [
                'SCHEDULED',
                'RELEASE_TAG'
            ]
        }
    };
}

// ---------- Scheduled Context Fixture ----------

function createScheduledContext(overrides = {}) {

    return {

        executionType: 'SCHEDULED',

        eventName: 'schedule',

        ref: 'refs/heads/main',

        eventPayload: {},

        ...overrides
    };
}

// ---------- Release Context Fixture ----------

function createReleaseContext(overrides = {}) {

    return {

        executionType: 'RELEASE_TAG',

        eventName: 'push',

        ref: 'refs/tags/v0.8.0',

        releaseTag: 'v0.8.0',

        eventPayload: {

            created: true,

            deleted: false,

            forced: false
        },

        ...overrides
    };
}

// ---------- Policy Evaluation Helper ----------

function evaluate(
    executionContext,
    config = createConfig()
) {

    return evaluatePublicationEligibility({

        executionContext,

        config
    });
}

// ---------- Eligible Decision Assertion ----------

function assertEligible(result, reasonCode) {

    assert.equal(
        result.status,
        PUBLICATION_STATUS.ELIGIBLE
    );

    assert.equal(
        result.officialReportingEligible,
        true
    );

    assert.equal(
        result.publicationEligible,
        true
    );

    assert.equal(
        result.historicalRetentionEligible,
        true
    );

    assert.equal(
        result.reasonCode,
        reasonCode
    );
}

// ---------- Ineligible Decision Assertion ----------

function assertIneligible(result, reasonCode) {

    assert.equal(
        result.status,
        PUBLICATION_STATUS.INELIGIBLE
    );

    assert.equal(
        result.officialReportingEligible,
        false
    );

    assert.equal(
        result.publicationEligible,
        false
    );

    assert.equal(
        result.historicalRetentionEligible,
        false
    );

    assert.equal(
        result.reasonCode,
        reasonCode
    );
}

// ==========================================
// SUPPORTED EXECUTION TYPES
// ==========================================

test('RPP-001: scheduled executions are eligible', () => {

    const result = evaluate(
        createScheduledContext()
    );

    assertEligible(
        result,
        REASON_CODES.SCHEDULED_EXECUTION_ALLOWED
    );
});

test('RPP-002: valid release-tag executions are eligible', () => {

    const result = evaluate(
        createReleaseContext()
    );

    assertEligible(
        result,
        REASON_CODES.RELEASE_TAG_EXECUTION_ALLOWED
    );
});

test('RPP-003: pull requests are ineligible', () => {

    const result = evaluate({

        executionType: 'PULL_REQUEST',

        eventName: 'pull_request',

        ref: 'refs/pull/100/merge'
    });

    assertIneligible(
        result,
        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});

test('RPP-004: branch pushes are ineligible', () => {

    const result = evaluate({

        executionType: 'PUSH',

        eventName: 'push',

        ref: 'refs/heads/main'
    });

    assertIneligible(
        result,
        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});

test('RPP-005: manual executions are ineligible', () => {

    const result = evaluate({

        executionType: 'MANUAL',

        eventName: 'workflow_dispatch',

        ref: 'refs/heads/main'
    });

    assertIneligible(
        result,
        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});

// ==========================================
// UNKNOWN AND INVALID EXECUTION TYPES
// ==========================================

test('RPP-006: unknown executions are rejected', () => {

    const result = evaluate({

        executionType: 'UNKNOWN',

        eventName: 'repository_dispatch'
    });

    assertIneligible(
        result,
        REASON_CODES.UNKNOWN_EXECUTION_TYPE
    );
});

test('RPP-007: unsupported execution types are rejected', () => {

    const result = evaluate({

        executionType: 'UNSUPPORTED'
    });

    assertIneligible(
        result,
        REASON_CODES.UNKNOWN_EXECUTION_TYPE
    );

    assert.equal(
        result.executionType,
        'UNKNOWN'
    );
});

test('RPP-008: missing execution type is rejected', () => {

    const result = evaluate({});

    assertIneligible(
        result,
        REASON_CODES.UNKNOWN_EXECUTION_TYPE
    );
});

test('RPP-009: missing execution context is rejected', () => {

    const result = evaluate(null);

    assertIneligible(
        result,
        REASON_CODES.INVALID_EXECUTION_CONTEXT
    );
});

// ==========================================
// CONFIGURATION VALIDATION
// ==========================================

test('RPP-010: invalid policy configuration is rejected', () => {

    const result = evaluate(
        createScheduledContext(),
        null
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-011: disabled official reporting is rejected', () => {

    const config = createConfig();

    config.enabled = false;

    const result = evaluate(
        createScheduledContext(),
        config
    );

    assertIneligible(
        result,
        REASON_CODES.OFFICIAL_REPORTING_DISABLED
    );
});

test('RPP-012: disabled scheduled executions are rejected', () => {

    const config = createConfig();

    config.scheduledExecution.enabled = false;

    const result = evaluate(
        createScheduledContext(),
        config
    );

    assertIneligible(
        result,
        REASON_CODES.SCHEDULED_EXECUTION_DISABLED
    );
});

test('RPP-013: disabled release executions are rejected', () => {

    const config = createConfig();

    config.releaseTagExecution.enabled = false;

    const result = evaluate(
        createReleaseContext(),
        config
    );

    assertIneligible(
        result,
        REASON_CODES.RELEASE_TAG_EXECUTION_DISABLED
    );
});

test('RPP-014: respects configured publication restrictions', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes = [
        'RELEASE_TAG'
    ];

    const result = evaluate(
        createScheduledContext(),
        config
    );

    assertIneligible(
        result,
        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});

test('RPP-015: configuration cannot authorize PR publication', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes.push(
        'PULL_REQUEST'
    );

    const result = evaluate({

        executionType: 'PULL_REQUEST',

        eventName: 'pull_request'

    }, config);

    assertIneligible(
        result,
        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-016: rejects duplicate configured execution types', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes = [
        'SCHEDULED',
        'SCHEDULED'
    ];

    const validation =
        validatePublicationPolicyConfig(config);

    assert.equal(
        validation.valid,
        false
    );

    assert.match(
        validation.reason,
        /duplicate/
    );

    assertIneligible(
        evaluate(createScheduledContext(), config),
        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

// ==========================================
// EVENT VALIDATION
// ==========================================

test('RPP-017: rejects inconsistent scheduled events', () => {

    const result = evaluate(
        createScheduledContext({

            eventName: 'workflow_dispatch'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_EXECUTION_EVENT
    );
});

test('RPP-018: rejects inconsistent release events', () => {

    const result = evaluate(
        createReleaseContext({

            eventName: 'workflow_dispatch'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_EXECUTION_EVENT
    );
});

// ==========================================
// RELEASE TAG VALIDATION
// ==========================================

test('RPP-019: rejects invalid release version tags', () => {

    const result = evaluate(
        createReleaseContext({

            ref: 'refs/tags/v0.8',

            releaseTag: 'v0.8'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_RELEASE_TAG
    );
});

test('RPP-020: rejects prerelease version tags', () => {

    const result = evaluate(
        createReleaseContext({

            ref: 'refs/tags/v0.8.0-beta',

            releaseTag: 'v0.8.0-beta'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_RELEASE_TAG
    );
});

test('RPP-021: rejects deleted release tags', () => {

    const result = evaluate(
        createReleaseContext({

            eventPayload: {

                created: false,

                deleted: true,

                forced: false
            }
        })
    );

    assertIneligible(
        result,
        REASON_CODES.RELEASE_TAG_DELETED
    );
});

test('RPP-022: rejects force-updated release tags', () => {

    const result = evaluate(
        createReleaseContext({

            eventPayload: {

                created: false,

                deleted: false,

                forced: true
            }
        })
    );

    assertIneligible(
        result,
        REASON_CODES.RELEASE_TAG_FORCE_UPDATED
    );
});

test('RPP-023: rejects updates to existing release tags', () => {

    const result = evaluate(
        createReleaseContext({

            eventPayload: {

                created: false,

                deleted: false,

                forced: false
            }
        })
    );

    assertIneligible(
        result,
        REASON_CODES.RELEASE_TAG_NOT_NEW
    );
});

test('RPP-024: rejects missing tag creation evidence', () => {

    const result = evaluate(
        createReleaseContext({

            eventPayload: {}
        })
    );

    assertIneligible(
        result,
        REASON_CODES.RELEASE_TAG_NOT_NEW
    );
});

// ==========================================
// RELEASE GOVERNANCE INDEPENDENCE
// ==========================================

test('RPP-025: publication is independent of deployment authorization', () => {

    const authorized = evaluate(
        createScheduledContext({

            releaseGovernance: {
                deploymentAuthorization: true
            }
        })
    );

    const unauthorized = evaluate(
        createScheduledContext({

            releaseGovernance: {
                deploymentAuthorization: false
            }
        })
    );

    assert.deepEqual(
        authorized,
        unauthorized
    );

    assert.equal(
        unauthorized.publicationEligible,
        true
    );

    const regularPush = evaluate({

        executionType: 'PUSH',

        eventName: 'push',

        ref: 'refs/heads/main',

        releaseGovernance: {
            deploymentAuthorization: true
        }
    });

    assert.equal(
        regularPush.publicationEligible,
        false
    );
});

test('RPP-026: publication is independent of Quality Gate status', () => {

    const passed = evaluate(
        createScheduledContext({

            qualityGateStatus: 'PASSED'
        })
    );

    const failed = evaluate(
        createScheduledContext({

            qualityGateStatus: 'FAILED'
        })
    );

    assert.deepEqual(
        passed,
        failed
    );

    assert.equal(
        failed.historicalRetentionEligible,
        true
    );
});

test('RPP-027: failed application tests do not change eligibility', () => {

    const passed = evaluate(
        createReleaseContext({

            metrics: {
                failed: 0
            }
        })
    );

    const failed = evaluate(
        createReleaseContext({

            metrics: {
                failed: 10
            },

            releaseRecommendation: 'NO-GO'
        })
    );

    assert.deepEqual(
        passed,
        failed
    );

    assert.equal(
        failed.publicationEligible,
        true
    );
});

// ==========================================
// POLICY OUTPUT VALIDATION
// ==========================================

test('RPP-028: publication and historical retention remain consistent', () => {

    const contexts = [

        createScheduledContext(),

        createReleaseContext(),

        {
            executionType: 'PULL_REQUEST'
        },

        {
            executionType: 'PUSH'
        },

        {
            executionType: 'MANUAL'
        },

        {
            executionType: 'UNKNOWN'
        }
    ];

    for (const context of contexts) {

        const result = evaluate(context);

        assert.equal(

            result.publicationEligible,

            result.historicalRetentionEligible
        );

        assert.equal(

            result.publicationEligible,

            result.officialReportingEligible
        );
    }
});

test('RPP-029: preserves policy metadata and reason codes', () => {

    const result = evaluate(
        createScheduledContext()
    );

    assert.equal(
        result.policyVersion,
        POLICY_VERSION
    );

    assert.equal(
        result.executionType,
        'SCHEDULED'
    );

    assert.equal(
        result.reasonCode,
        REASON_CODES.SCHEDULED_EXECUTION_ALLOWED
    );

    assert.equal(
        typeof result.reason,
        'string'
    );

    assert.ok(
        result.reason.length > 0
    );
});

test('RPP-030: rejects conflicting release tag metadata', () => {

    const result = evaluate(
        createReleaseContext({

            ref: 'refs/tags/v0.8.0',

            releaseTag: 'v0.9.0'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_RELEASE_TAG
    );
});


// ==========================================
// ADDITIONAL PUBLICATION SAFETY
// ==========================================

test('RPP-031: configuration cannot allow manual publication', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes.push(
        'MANUAL'
    );

    assertIneligible(
        evaluate({
            executionType: 'MANUAL'
        }, config),

        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-032: configuration cannot allow regular push publication', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes.push(
        'PUSH'
    );

    assertIneligible(
        evaluate({
            executionType: 'PUSH'
        }, config),

        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-033: empty eligible execution types reject publication', () => {

    const config = createConfig();

    config.publication.eligibleExecutionTypes = [];

    assertIneligible(
        evaluate(
            createScheduledContext(),
            config
        ),

        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});

test('RPP-034: rejects invalid scheduled Git references', () => {

    const result = evaluate(
        createScheduledContext({

            ref: 'refs/tags/v0.8.0'
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_EXECUTION_EVENT
    );
});

test('RPP-035: rejects release execution without event payload', () => {

    const result = evaluate(
        createReleaseContext({

            eventPayload: null
        })
    );

    assertIneligible(
        result,
        REASON_CODES.INVALID_EXECUTION_CONTEXT
    );
});

test('RPP-036: rejects publication policy that permits unstable versions', () => {

    const config = createConfig();

    config.releaseTagExecution.stableVersionsOnly =
        false;

    assertIneligible(
        evaluate(
            createReleaseContext(),
            config
        ),

        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-037: rejects publication policy that permits existing tag updates', () => {

    const config = createConfig();

    config.releaseTagExecution.requireNewTag =
        false;

    assertIneligible(
        evaluate(
            createReleaseContext(),
            config
        ),

        REASON_CODES.INVALID_POLICY_CONFIGURATION
    );
});

test('RPP-038: pre-existing eligibility flags cannot override policy', () => {

    const result = evaluate({

        executionType: 'MANUAL',

        eventName: 'workflow_dispatch',

        officialReportingEligible: true,

        publicationEligible: true,

        historicalRetentionEligible: true
    });

    assertIneligible(
        result,
        REASON_CODES.EXECUTION_TYPE_NOT_ALLOWED
    );
});