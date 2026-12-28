const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    evaluateQualityGateEnforcement
} = require('./quality-gate-enforcement');

console.log('\n🚦 Quality Gate Enforcement Tests\n');

let passed = 0;

// ---------- Temporary Test Workspaces ----------

const temporaryWorkspaces = new Set();

function createBootstrapResultsFile() {

    const directory = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'qa-history-bootstrap-'
        )
    );

    temporaryWorkspaces.add(directory);

    const resultsFile = path.join(
        directory,
        'results.json'
    );

    fs.writeFileSync(
        resultsFile,
        JSON.stringify({
            config: {
                workers: 2,
                projects: [
                    {
                        name: 'chromium',
                        retries: 1
                    }
                ]
            },
            stats: {
                startTime: '2026-12-17T10:00:00Z'
            }
        }, null, 2),
        'utf8'
    );

    return resultsFile;
}

function cleanupTemporaryWorkspaces() {

    for (const directory of temporaryWorkspaces) {

        fs.rmSync(directory, {
            recursive: true,
            force: true
        });
    }

    temporaryWorkspaces.clear();
}

function test(name, callback) {

    try {

        callback();

        passed++;

        console.log(`✅ ${name}`);

    } catch (error) {

        console.error(`❌ ${name}`);

        throw error;

    } finally {

        cleanupTemporaryWorkspaces();
    }
}

function createConfig(overrides = {}) {
    return {
        enabled: true,
        policy: {
            failOnUnavailable: true
        },
        enforcement: {
            enabled: true
        },
        ...overrides
    };
}

function createGates(status = 'PASSED') {
    return {
        configured: true,
        status,
        results: [
            {
                id: 'minimumPassRate',
                status
            }
        ]
    };
}

// ---------- Passed Gate ----------

test('PASSED Quality Gate allows CI/CD', () => {
    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates: createGates('PASSED')
    });

    assert.equal(result.status, 'PASSED');
    assert.equal(result.exitCode, 0);
});

// ---------- Failed Gate ----------

test('FAILED Quality Gate blocks CI/CD', () => {
    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates: createGates('FAILED')
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.exitCode, 1);
});

// ---------- Missing Evaluation ----------

test('Missing Quality Gate evaluation fails closed', () => {
    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates: null
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.exitCode, 1);
});

// ---------- Invalid Evaluation ----------

test('Invalid Quality Gate evaluation fails closed', () => {
    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates: {
            configured: true,
            status: 'UNKNOWN',
            results: []
        }
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.exitCode, 1);
});

// ---------- Unavailable Metrics ----------

test('Unavailable criterion blocks CI/CD by default', () => {
    const gates = createGates('PASSED');

    gates.results[0].status = 'UNAVAILABLE';

    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.exitCode, 1);
});

// ---------- Explicit Policy Override ----------

test('Unavailable criterion follows configured policy', () => {
    const gates = createGates('PASSED');

    gates.results[0].status = 'UNAVAILABLE';

    const result = evaluateQualityGateEnforcement({
        config: {
            ...createConfig(),
            policy: {
                failOnUnavailable: false
            }
        },
        gates
    });

    assert.equal(result.status, 'PASSED');
    assert.equal(result.exitCode, 0);
});

// ---------- Disabled Enforcement ----------

test('Disabled enforcement skips CI/CD blocking', () => {
    const result = evaluateQualityGateEnforcement({
        config: {
            ...createConfig(),
            enforcement: {
                enabled: false
            }
        },
        gates: createGates('FAILED')
    });

    assert.equal(result.status, 'SKIPPED');
    assert.equal(result.exitCode, 0);
});

// ---------- Disabled Quality Gates ----------

test('Disabled Quality Gates skip enforcement', () => {
    const result = evaluateQualityGateEnforcement({
        config: {
            ...createConfig(),
            enabled: false
        },
        gates: null
    });

    assert.equal(result.status, 'SKIPPED');
    assert.equal(result.exitCode, 0);
});

// ---------- Invalid Criterion ----------

test('Invalid criterion status fails closed', () => {
    const gates = createGates('PASSED');

    gates.results[0].status = 'UNKNOWN';

    const result = evaluateQualityGateEnforcement({
        config: createConfig(),
        gates
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.exitCode, 1);
});

test(
    'Unavailable TSI reports the correct blocking reason',
    () => {
        const gates = {
            configured: true,
            status: 'FAILED',
            results: [
                {
                    id: 'minimumPassRate',
                    status: 'PASSED'
                },
                {
                    id: 'minimumTestStabilityIndex',
                    status: 'UNAVAILABLE'
                }
            ]
        };

        const result = evaluateQualityGateEnforcement({
            config: createConfig(),
            gates
        });

        assert.equal(result.enforced, true);
        assert.equal(result.status, 'FAILED');
        assert.equal(result.exitCode, 1);

        assert.match(
            result.reason,
            /1 required Quality Gate criterion/
        );

        assert.doesNotMatch(
            result.reason,
            /0 Quality Gate criterion\(s\) failed/
        );
    }
);

// ---------- Branch validation bootstrap (release remains blocked) ----------

const {
    evaluateHistoryBootstrap
} = require('./branch-history-bootstrap');
const {
    calculateTestStabilityIndex
} = require('./quality-scoring');
const {

    resolveStabilityHistoryFromRecords

} = require('./stability-history');
const {
    evaluateQualityGates
} = require('./quality-gates');
const {
    evaluateReleaseGovernance
} = require('./release-governance');

function createBootstrapFixture() {
    const config = structuredClone(require('../../config/quality-gates.json'));
    const governanceConfig = require('../../config/release-governance.json');
    const history = {runs: []};
    const resultsFile = createBootstrapResultsFile();
    const risk = {
        testStabilityIndex: calculateTestStabilityIndex(history.runs),
        releaseReadiness: {
            available: true, status: 'GO', score: 99, qualityScore: 99,
            metrics: {
                totalTests: 14, executedTests: 14, passedTests: 14,
                failedTests: 0, flakyTests: 0, skippedTests: 0,
                passRate: 100, failureRate: 0, flakyRate: 0
            }
        },
        modules: [{healthScore: 100, riskLevel: '🟢 Healthy'}],
        releaseRecommendation: {
            recommendation: 'REVIEW REQUIRED',
            reasons: ['Test Stability Index is unavailable or insufficient.']
        }
    };
    const gates = evaluateQualityGates({
        config, riskAnalysis: risk,
        reportingFiles: Object.fromEntries(config.reportingData.requiredFiles.map(file => [file, true]))
    });
    // Use real gate evaluation; required reporting evidence is present.
    const evidence = Object.fromEntries(governanceConfig.evidencePolicy.required.map(key => [key, true]));
    const governance = {
        ...evaluateReleaseGovernance({
            recommendation: {status: 'REVIEW REQUIRED'},
            qualityGate: {status: 'FAILED'}, evidence
        }, governanceConfig),
        schemaVersion: '1.0.0', recommendation: 'REVIEW REQUIRED',
        qualityGate: 'FAILED', governanceDecision: 'REVIEW REQUIRED',
        releaseEligibility: 'Blocked', exceptionDetails: null,
        exceptionAccepted: false, acceptedExceptionDetails: null, evidence
    };
    return {

        config,

        gates,

        risk,

        governance,

        governanceConfig,

        history,

        resultsFile,

        env: {

            GITHUB_ACTIONS: 'true',

            GITHUB_WORKFLOW: '🎭 Playwright Validation',

            QA_HISTORY_SNAPSHOT_VALIDATED: 'true',

            GITHUB_REPOSITORY: 'owner/repo',

            GITHUB_RUN_ID: '100',

            GITHUB_EVENT_NAME: 'pull_request',

            GITHUB_REF: 'refs/pull/1/merge',

            BROWSER: 'chromium',

            TEST_ENV: 'qa',

            ENVIRONMENT: 'qa',

            EXECUTION_MODE: 'headless'
        },

        strict: evaluateQualityGateEnforcement({
            config,
            gates
        })
    };
}

test('verified empty official history warns only for branch validation; strict release remains blocked', () => {
    const f = createBootstrapFixture();
    assert.equal(f.gates.status, 'FAILED');
    assert.equal(f.gates.summary.passed, 8);
    assert.equal(f.strict.exitCode, 1);
    const result = evaluateHistoryBootstrap(f);
    assert.equal(result.status, 'WARNING');
    assert.equal(result.exitCode, 0);
    assert.equal(f.gates.status, 'FAILED');
    assert.equal(f.governance.blocked, true);
    assert.equal(f.governance.deploymentAuthorization, false);
});

test('main branch push can continue with warning during history initialization', () => {
    const f = createBootstrapFixture();
    f.env.GITHUB_EVENT_NAME = 'push';
    f.env.GITHUB_REF = 'refs/heads/main';
    assert.equal(evaluateHistoryBootstrap(f).status, 'WARNING');
});

for (const [name, modify] of [
    ['release tag', f => {f.env.GITHUB_EVENT_NAME = 'push'; f.env.GITHUB_REF = 'refs/tags/v0.8.0';}],
    ['scheduled run', f => {f.env.GITHUB_EVENT_NAME = 'schedule'; f.env.GITHUB_REF = 'refs/heads/main';}],
    ['manual run', f => {f.env.GITHUB_EVENT_NAME = 'workflow_dispatch';}],
    ['unverified snapshot', f => {delete f.env.QA_HISTORY_SNAPSHOT_VALIDATED;}],
    ['missing snapshot', f => {f.history = null;}],
    ['invalid history', f => {f.history = {runs:[{total:10}]};}],
    ['corrupt canonical store', f => {f.history={schemaVersion:'2.0.0',runs:[],sha256:'bad'};}],
    ['other unavailable gate', f => {f.gates.results[0].status='UNAVAILABLE';}],
    ['failed gate', f => {f.gates.results[1].status='FAILED';}],
    ['incomplete gates', f => {f.gates.results.pop();}],
    ['test failures', f => {f.risk.releaseReadiness.metrics.failedTests=1;}],
    ['wrong risk TSI reason', f => {f.risk.testStabilityIndex.reason='Corrupted';}],
    ['missing release evidence', f => {f.governance.missingEvidence=['analytics'];f.governance.evidence.analytics=false;}],
    ['invalid governance authorization', f => {f.governance.deploymentAuthorization=true;}],
    ['policy disabled', f => {f.config.policy.allowHistoryBootstrapForBranchValidation=false;}],
    ['different workflow', f => {f.env.GITHUB_WORKFLOW='Other';}]
]) {
    test('bootstrap does not bypass ' + name, () => {
        const f = createBootstrapFixture();
        modify(f);
        assert.equal(evaluateHistoryBootstrap(f).exitCode, 1);
    });
}

// ---------- Configuration-Aware Bootstrap Regression ----------

test(
    'HB-001: empty historical records require valid execution metadata',
    () => {

        const resultsFile =
            createBootstrapResultsFile();

        const result =
            resolveStabilityHistoryFromRecords({

                records: [],

                resultsFile,

                env: {
                    GITHUB_REPOSITORY: 'owner/repo',
                    GITHUB_RUN_ID: '100',
                    BROWSER: 'chromium',
                    TEST_ENV: 'qa',
                    EXECUTION_MODE: 'headless'
                }
            });

        assert.deepEqual(result, {
            available: true,
            runs: [],
            reason: null
        });
    }
);

test(
    'HB-002: invalid historical records remain unavailable',
    () => {

        const result =
            resolveStabilityHistoryFromRecords({

                records: null
            });

        assert.equal(
            result.available,
            false
        );

        assert.deepEqual(
            result.runs,
            []
        );

        assert.equal(

            result.reason,

            'Historical suite records are invalid.'
        );
    }
);

test(
    'HB-003: missing execution results block history bootstrap',
    () => {

        const f = createBootstrapFixture();

        f.resultsFile = path.join(
            path.dirname(f.resultsFile),
            'missing-results.json'
        );

        const result =
            evaluateHistoryBootstrap(f);

        assert.equal(
            result.status,
            'FAILED'
        );

        assert.equal(
            result.exitCode,
            1
        );
    }
);

test(
    'HB-004: mismatched historical run counts block bootstrap',
    () => {

        const f = createBootstrapFixture();

        f.risk.testStabilityIndex.runsAnalyzed = 1;

        const result =
            evaluateHistoryBootstrap(f);

        assert.equal(
            result.status,
            'FAILED'
        );

        assert.equal(
            result.exitCode,
            1
        );
    }
);

test(
    'HB-005: bootstrap warning preserves strict release decisions',
    () => {

        const f = createBootstrapFixture();

        const originalGates =
            structuredClone(f.gates);

        const originalGovernance =
            structuredClone(f.governance);

        const result =
            evaluateHistoryBootstrap(f);

        assert.equal(
            result.status,
            'WARNING'
        );

        assert.deepEqual(

            f.gates,

            originalGates
        );

        assert.deepEqual(

            f.governance,

            originalGovernance
        );

        assert.equal(
            f.governance.deploymentAuthorization,
            false
        );

        assert.equal(
            f.governance.automaticDeployment,
            false
        );
    }
);

test(
    'HB-006: populated history with missing execution results is unavailable',
    () => {

        const result =
            resolveStabilityHistoryFromRecords({

                records: [
                    {
                        suiteId: 'end-to-end'
                    }
                ],

                resultsFile:
                    'nonexistent-playwright-results.json',

                env: {}
            });

        assert.equal(
            result.available,
            false
        );

        assert.deepEqual(
            result.runs,
            []
        );

        assert.ok(result.reason);
    }
);

test(
    'HB-007: empty history with missing execution results is unavailable',
    () => {

        const resultsFile =
            createBootstrapResultsFile();

        const result =
            resolveStabilityHistoryFromRecords({

                records: [],

                resultsFile: path.join(
                    path.dirname(resultsFile),
                    'missing-results.json'
                ),

                env: {
                    GITHUB_REPOSITORY: 'owner/repo',
                    GITHUB_RUN_ID: '100',
                    BROWSER: 'chromium',
                    TEST_ENV: 'qa',
                    EXECUTION_MODE: 'headless'
                }
            });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(result.reason, /ENOENT/i);
    }
);

test(
    'HB-008: empty history with invalid execution metadata is unavailable',
    () => {

        const resultsFile =
            createBootstrapResultsFile();

        const result =
            resolveStabilityHistoryFromRecords({

                records: [],

                resultsFile,

                env: {
                    GITHUB_REPOSITORY: 'owner/repo',
                    GITHUB_RUN_ID: '100',
                    BROWSER: 'chromium',
                    EXECUTION_MODE: 'headless'
                }
            });

        assert.equal(result.available, false);

        assert.deepEqual(result.runs, []);

        assert.match(
            result.reason,
            /Current execution configuration is incomplete/i
        );
    }
);

// ---------- Summary ----------

console.log('\n--------------------------------');
console.log(`Enforcement Tests: ${passed} passed`);
console.log('--------------------------------\n');