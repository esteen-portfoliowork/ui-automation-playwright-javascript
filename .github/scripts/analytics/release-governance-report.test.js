const assert = require('assert');
const fs = require('fs');

const jsonPath = 'release-governance.json';
const markdownPath = 'release-governance.md';

let passed = 0;
let failed = 0;

function test(description, callback) {
    try {
        callback();
        console.log(`✅ ${description}`);
        passed++;
    } catch (error) {
        console.error(`❌ ${description}`);
        console.error(error.message);
        failed++;
    }
}

console.log('\n📋 Release Governance Report Tests\n');

assert.ok(fs.existsSync(jsonPath));
assert.ok(fs.existsSync(markdownPath));

const report = JSON.parse(
    fs.readFileSync(jsonPath, 'utf8')
);

const markdown = fs.readFileSync(
    markdownPath,
    'utf8'
);

test('Governance status is valid', () => {
    assert.ok([
        'GO',
        'CONDITIONAL GO',
        'NO-GO',
        'REVIEW REQUIRED'
    ].includes(report.status));
});

test('Governance eligibility is available', () => {
    assert.strictEqual(
        typeof report.eligible,
        'boolean'
    );
});

test('Blocking status is available', () => {
    assert.strictEqual(
        typeof report.blocked,
        'boolean'
    );
});

test('Required approvals are available', () => {
    assert.ok(
        Array.isArray(report.requiredApprovals)
    );
});

test('Missing evidence is available', () => {
    assert.ok(
        Array.isArray(report.missingEvidence)
    );
});

test('Governance reasons are available', () => {
    assert.ok(
        Array.isArray(report.reasons)
    );
});

test('Automatic deployment is disabled', () => {
    assert.strictEqual(
        report.automaticDeployment,
        false
    );
});

test('Deployment authorization is disabled', () => {
    assert.strictEqual(
        report.deploymentAuthorization,
        false
    );
});

test('Markdown contains governance decision', () => {
    assert.match(
        markdown,
        /Governance Decision/i
    );
});

test('Markdown contains approval requirements', () => {
    assert.match(
        markdown,
        /Required Approvals/i
    );
});

test('Markdown contains release evidence', () => {
    assert.match(
        markdown,
        /Release Evidence/i
    );
});

test('Markdown contains deployment authorization', () => {
    assert.match(
        markdown,
        /Deployment Authorization/i
    );
});

test('Quality Gate override remains disabled', () => {
  assert.strictEqual(
    report.qualityGateOverrideAllowed,
    false
  );
});

test('Governance decision is present', () => {
  assert.ok(
    [
      'GO',
      'CONDITIONAL GO',
      'NO-GO',
      'REVIEW REQUIRED'
    ].includes(report.governanceDecision)
  );
});

test('Release eligibility is populated', () => {
  assert.ok(
    typeof report.releaseEligibility === 'string'
  );
});

console.log('\n--------------------------------');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log('--------------------------------');

if (failed > 0) {
    process.exitCode = 1;
} else {
    console.log('\n✅ All Release Governance report tests passed.');
}