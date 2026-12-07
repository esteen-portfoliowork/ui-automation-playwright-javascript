const test = require('node:test');
const assert = require('node:assert/strict');

const {
    getModuleRiskLevel,
    MODULE_RISK_THRESHOLDS,
    calculateTestStabilityIndex
} = require('./quality-scoring');

test('Module Risk Score of 50 is Critical', () => {
    assert.equal(getModuleRiskLevel(50), '🔴 Critical');
});

test('Module Risk Score above 50 is Critical', () => {
    assert.equal(getModuleRiskLevel(50.01), '🔴 Critical');
});

test('Module Risk Score immediately below 50 is High', () => {
    assert.equal(getModuleRiskLevel(49.99), '🟠 High');
});

test('Module Risk Score of 25 is High', () => {
    assert.equal(getModuleRiskLevel(25), '🟠 High');
});

test('Module Risk Score of 10 is Moderate', () => {
    assert.equal(getModuleRiskLevel(10), '🟡 Moderate');
});

test('Module Risk Score immediately below 25 is Moderate', () => {
  assert.equal(getModuleRiskLevel(24.99), '🟡 Moderate');
});


test('Positive Module Risk Score below 10 is Low', () => {
    assert.equal(getModuleRiskLevel(0.01), '🔵 Low');
});

test('Module Risk Score immediately below 10 is Low', () => {
  assert.equal(getModuleRiskLevel(9.99), '🔵 Low');
});

test('Zero Module Risk Score is Healthy', () => {
    assert.equal(getModuleRiskLevel(0), '🟢 Healthy');
});

test('Invalid Module Risk Score is Unknown', () => {
    assert.equal(getModuleRiskLevel(Number.NaN), '⚪ Unknown');
});

test('Risk thresholds are centrally defined', () => {
    assert.deepEqual(MODULE_RISK_THRESHOLDS, {
        critical: 50,
        high: 25,
        moderate: 10
    });
});

test('TSI safely rejects a non-array history value', () => {
    const result = calculateTestStabilityIndex({});
    assert.equal(result.available, false);
    assert.equal(result.score, null);
});

test('TSI safely rejects malformed historical run records', () => {
    const result = calculateTestStabilityIndex([
        { total: 10, passed: 10, failed: 0, flaky: 0 },
        { total: 10, passed: 9, failed: 0, flaky: 1 },
        { total: 10, passed: 9, failed: 0, flaky: 'bad' }
    ]);

    assert.equal(result.available, false);
    assert.equal(result.score, null);
    assert.match(result.reason, /invalid run/i);
});

test('Negative Module Risk Score is Unknown', () => {
    assert.equal(getModuleRiskLevel(-0.01), '⚪ Unknown');
});

test('Infinite Module Risk Score is Unknown', () => {
    assert.equal(getModuleRiskLevel(Infinity), '⚪ Unknown');
});

test('Negative Infinite Module Risk Score is Unknown', () => {
    assert.equal(getModuleRiskLevel(-Infinity),'⚪ Unknown');
});