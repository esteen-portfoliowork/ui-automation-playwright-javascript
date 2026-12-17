const assert = require('node:assert/strict');

const {
    evaluateQualityGateEnforcement
} = require('./quality-gate-enforcement');

console.log('\n🚦 Quality Gate Enforcement Tests\n');

let passed = 0;

function test(name, callback) {
    try {
        callback();
        passed++;
        console.log(`✅ ${name}`);
    } catch (error) {
        console.error(`❌ ${name}`);
        throw error;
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

// ---------- Summary ----------

console.log('\n--------------------------------');
console.log(`Enforcement Tests: ${passed} passed`);
console.log('--------------------------------\n');