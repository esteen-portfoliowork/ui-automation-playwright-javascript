const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'generate-release-governance.js');
const CONFIG_SOURCE = path.resolve(__dirname, '../../config/release-governance.json');

const validException = {
    id: 'EXC-2099-001',
    description: 'Temporary acceptance of a known non-critical test instability.',
    justification: 'The risk is understood and accepted for this release.',
    riskOwner: 'RISK_OWNER',
    riskLevel: 'LOW',
    mitigationPlan: 'Monitor and resolve before expiry.',
    expirationDate: '2099-12-31'
};

function createWorkspace(exceptionContent) {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'release-governance-generator-')
    );

    fs.mkdirSync(path.join(cwd, '.github/config'), { recursive: true });
    fs.mkdirSync(path.join(cwd, 'playwright-report'), { recursive: true });

    fs.copyFileSync(
        CONFIG_SOURCE,
        path.join(cwd, '.github/config/release-governance.json')
    );

    fs.writeFileSync(
        path.join(cwd, '.github/config/release-exception.json'),
        exceptionContent
    );

    // The old incorrect location deliberately contains an expired record.
    fs.writeFileSync(
        path.join(cwd, 'release-exception.json'),
        JSON.stringify({
            ...validException,
            id: 'WRONG-ROOT-RECORD',
            expirationDate: '2020-01-01'
        })
    );

    fs.writeFileSync(
        path.join(cwd, 'release-recommendations.json'),
        JSON.stringify({ recommendation: 'CONDITIONAL GO' })
    );

    fs.writeFileSync(
        path.join(cwd, 'quality-gates.json'),
        JSON.stringify({ status: 'PASSED' })
    );

    fs.writeFileSync(path.join(cwd, 'analytics.json'), '{}');
    fs.writeFileSync(path.join(cwd, 'risk-analysis.json'), '{}');
    fs.writeFileSync(path.join(cwd, 'release-readiness.json'), '{}');
    fs.writeFileSync(
        path.join(cwd, 'playwright-report/results.json'),
        '{}'
    );

    return cwd;
}

// VALID CONDITIONAL GO + valid exception
test('generator reads the exception from .github/config', () => {
    const cwd = createWorkspace(JSON.stringify(validException));

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            { cwd, encoding: 'utf8' }
        );

        assert.equal(result.status, 0, result.stderr || result.stdout);

        const report = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'release-governance.json'),
                'utf8'
            )
        );

        assert.equal(report.status, 'CONDITIONAL GO');
        assert.equal(report.exceptionAccepted, true);
        assert.equal(
            report.acceptedExceptionDetails.id,
            'EXC-2099-001'
        );
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

// CONDITIONAL GO + Missing Exception → REVIEW REQUIRED
test('missing configured exception fails closed to REVIEW REQUIRED', () => {
  const cwd = createWorkspace(JSON.stringify(validException));

  try {
    fs.rmSync(
      path.join(cwd, '.github/config/release-exception.json'),
      { force: true }
    );

    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      { cwd, encoding: 'utf8' }
    );

    assert.equal(result.status, 0, result.stderr || result.stdout);

    const report = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'release-governance.json'),
        'utf8'
      )
    );

    assert.equal(report.status, 'REVIEW REQUIRED');
    assert.equal(report.exceptionAccepted, false);
    assert.equal(report.acceptedExceptionDetails, null);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

// CONDITIONAL GO + malformed exception
test('malformed configured exception fails closed to REVIEW REQUIRED', () => {
    const cwd = createWorkspace('{ invalid json');

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            { cwd, encoding: 'utf8' }
        );

        assert.equal(result.status, 0, result.stderr || result.stdout);

        const report = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'release-governance.json'),
                'utf8'
            )
        );

        assert.equal(report.status, 'REVIEW REQUIRED');
        assert.equal(report.exceptionAccepted, false);
        assert.equal(report.acceptedExceptionDetails, null);
        assert.match(result.stderr, /Unable to read optional JSON file/i);
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

// CONDITIONAL GO + Expired Exception → REVIEW REQUIRED
test('expired exception fails closed to REVIEW REQUIRED', () => {
  const cwd = createWorkspace(
    JSON.stringify({
      ...validException,
      expirationDate: '2020-01-01'
    })
  );

  try {
    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      { cwd, encoding: 'utf8' }
    );

    assert.equal(result.status, 0, result.stderr || result.stdout);

    const report = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'release-governance.json'),
        'utf8'
      )
    );

    assert.equal(report.status, 'REVIEW REQUIRED');
    assert.equal(report.exceptionAccepted, false);
    assert.equal(report.acceptedExceptionDetails, null);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

// NO-GO + Valid Exception → NO-GO
test('valid exception cannot override NO-GO recommendation', () => {
  const cwd = createWorkspace(JSON.stringify(validException));

  try {
    fs.writeFileSync(
      path.join(cwd, 'release-recommendations.json'),
      JSON.stringify({
        recommendation: 'NO-GO'
      })
    );

    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      { cwd, encoding: 'utf8' }
    );

    assert.equal(result.status, 0, result.stderr || result.stdout);

    const report = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'release-governance.json'),
        'utf8'
      )
    );

    assert.equal(report.status, 'NO-GO');
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

// CONDITIONAL GO + Exception exists + Missing required fields -> REVIEW REQUIRED
test('incomplete exception fails closed to REVIEW REQUIRED', () => {
  const cwd = createWorkspace(
    JSON.stringify({
      id: 'EXC-2099-001'
    })
  );

  try {
    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      { cwd, encoding: 'utf8' }
    );

    assert.equal(result.status, 0, result.stderr || result.stdout);

    const report = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'release-governance.json'),
        'utf8'
      )
    );

    assert.equal(report.status, 'REVIEW REQUIRED');
    assert.equal(report.exceptionAccepted, false);
    assert.equal(report.acceptedExceptionDetails, null);
  } finally {
    fs.rmSync(cwd, {
      recursive: true,
      force: true
    });
  }
});

// REVIEW REQUIRED Recommendation Preservation
test('REVIEW REQUIRED recommendation remains REVIEW REQUIRED', () => {
  const cwd = createWorkspace(JSON.stringify(validException));

  try {
    fs.writeFileSync(
      path.join(cwd, 'release-recommendations.json'),
      JSON.stringify({
        recommendation: 'REVIEW REQUIRED'
      })
    );

    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      { cwd, encoding: 'utf8'
      }
    );

    assert.equal(result.status, 0);

    const report = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'release-governance.json'),
        'utf8'
      )
    );

    assert.equal(
      report.status,
      'REVIEW REQUIRED'
    );
  } finally {
    fs.rmSync(cwd, {
      recursive: true,
      force: true
    });
  }
});