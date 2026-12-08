const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'generate-risk-report.js');

test('risk report completes with malformed history and marks TSI unavailable', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'risk-report-invalid-history-')
    );

    fs.mkdirSync(path.join(cwd, 'playwright-report'), { recursive: true });
    fs.mkdirSync(path.join(cwd, 'history'), { recursive: true });

    const originalHistory = '{ invalid historical JSON';

    fs.writeFileSync(
        path.join(cwd, 'history/previous-summary.json'),
        originalHistory
    );

    fs.writeFileSync(
        path.join(cwd, 'playwright-report/results.json'),
        JSON.stringify({
            suites: [{
                file: 'tests/sauce-demo/login.spec.js',
                specs: [{
                    title: 'Login works',
                    file: 'tests/sauce-demo/login.spec.js',
                    tests: [{
                        title: 'valid user can log in',
                        status: 'expected',
                        projectName: 'chromium',
                        location: {
                            file: 'tests/sauce-demo/login.spec.js',
                            line: 1,
                            column: 1
                        },
                        results: [{
                            status: 'passed',
                            duration: 120
                        }]
                    }]
                }]
            }]
        })
    );

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: process.env
            }
        );

        assert.equal(result.status, 0, result.stderr || result.stdout);
        assert.match(result.stderr, /Test Stability Index unavailable/i);

        const risk = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'risk-analysis.json'),
                'utf8'
            )
        );

        assert.equal(risk.testStabilityIndex.available, false);
        assert.equal(risk.testStabilityIndex.score, null);
        assert.equal(
            fs.readFileSync(
                path.join(cwd, 'history/previous-summary.json'),
                'utf8'
            ),
            originalHistory
        );
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('risk report calculates TSI when sufficient history exists', () => {

  const cwd = fs.mkdtempSync(
    path.join(os.tmpdir(), 'risk-report-valid-history-')
  );

  fs.mkdirSync(
    path.join(cwd, 'playwright-report'),
    { recursive: true }
  );

  fs.mkdirSync(
    path.join(cwd, 'history'),
    { recursive: true }
  );

  fs.writeFileSync(
    path.join(cwd, 'history/previous-summary.json'),
    JSON.stringify({
      runs: [
        {
          runNumber: 40,
          total: 10,
          passed: 10,
          failed: 0,
          flaky: 0,
          skipped: 0,
          passRate: 100,
          failRate: 0,
          flakyRate: 0,
          durationSeconds: 11,
          successful: true
        },
        {
          runNumber: 41,
          total: 10,
          passed: 10,
          failed: 0,
          flaky: 0,
          skipped: 0,
          passRate: 100,
          failRate: 0,
          flakyRate: 0,
          durationSeconds: 10,
          successful: true
        },
        {
          runNumber: 42,
          total: 10,
          passed: 9,
          failed: 0,
          flaky: 1,
          skipped: 0,
          passRate: 90,
          failRate: 0,
          flakyRate: 10,
          durationSeconds: 12,
          successful: false
        }
      ]
    })
  );

  fs.writeFileSync(
    path.join(cwd, 'playwright-report/results.json'),
    JSON.stringify({
      suites: [{
        file: 'tests/sauce-demo/login.spec.js',
        specs: [{
          title: 'Login works',
          file: 'tests/sauce-demo/login.spec.js',
          tests: [{
            title: 'valid user can log in',
            status: 'expected',
            projectName: 'chromium',
            location: {
              file: 'tests/sauce-demo/login.spec.js',
              line: 1,
              column: 1
            },
            results: [{
              status: 'passed',
              duration: 120
            }]
          }]
        }]
      }]
    })
  );

  try {

    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      {
        cwd,
        encoding: 'utf8',
        env: process.env
      }
    );

    assert.equal(
      result.status,
      0,
      result.stderr || result.stdout
    );

    const risk = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'risk-analysis.json'),
        'utf8'
      )
    );

    assert.equal(
      risk.testStabilityIndex.available,
      true
    );

    assert.notEqual(
      risk.testStabilityIndex.score,
      null
    );

    assert.notEqual(
      risk.testStabilityIndex.status,
      'UNKNOWN'
    );

  } finally {

    fs.rmSync(
      cwd,
      {
        recursive: true,
        force: true
      }
    );

  }

});

test('TSI remains unavailable when insufficient history exists', () => {

  const cwd = fs.mkdtempSync(
    path.join(os.tmpdir(), 'risk-report-insufficient-history-')
  );

  fs.mkdirSync(
    path.join(cwd, 'playwright-report'),
    { recursive: true }
  );

  fs.mkdirSync(
    path.join(cwd, 'history'),
    { recursive: true }
  );

  fs.writeFileSync(
    path.join(cwd, 'history/previous-summary.json'),
    JSON.stringify({
      runs: [
        {
          runNumber: 41,
          total: 10,
          passed: 10,
          failed: 0,
          flaky: 0,
          skipped: 0,
          passRate: 100,
          failRate: 0,
          flakyRate: 0,
          durationSeconds: 10,
          successful: true
        },
        {
          runNumber: 42,
          total: 10,
          passed: 9,
          failed: 0,
          flaky: 1,
          skipped: 0,
          passRate: 90,
          failRate: 0,
          flakyRate: 10,
          durationSeconds: 12,
          successful: false
        }
      ]
    })
  );

  fs.writeFileSync(
    path.join(cwd, 'playwright-report/results.json'),
    JSON.stringify({
      suites: [{
        file: 'tests/sauce-demo/login.spec.js',
        specs: [{
          title: 'Login works',
          file: 'tests/sauce-demo/login.spec.js',
          tests: [{
            title: 'valid user can log in',
            status: 'expected',
            projectName: 'chromium',
            location: {
              file: 'tests/sauce-demo/login.spec.js',
              line: 1,
              column: 1
            },
            results: [{
              status: 'passed',
              duration: 120
            }]
          }]
        }]
      }]
    })
  );

  try {

    const result = spawnSync(
      process.execPath,
      [SCRIPT],
      {
        cwd,
        encoding: 'utf8',
        env: process.env
      }
    );

    assert.equal(
      result.status,
      0,
      result.stderr || result.stdout
    );

    const risk = JSON.parse(
      fs.readFileSync(
        path.join(cwd, 'risk-analysis.json'),
        'utf8'
      )
    );

    assert.equal(
      risk.testStabilityIndex.available,
      false
    );

    assert.match(
      risk.testStabilityIndex.reason,
      /Insufficient historical execution data/i
    );

    assert.equal(
      risk.testStabilityIndex.runsAnalyzed,
      2
    );

  } finally {

    fs.rmSync(
      cwd,
      {
        recursive: true,
        force: true
      }
    );

  }

});


test('should handle missing historical data without crashing', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'risk-report-missing-history-')
    );

    fs.mkdirSync(
        path.join(cwd, 'playwright-report'),
        { recursive: true }
    );

    // Intentionally do not create the history directory
    // or previous-summary.json file.

    fs.writeFileSync(
        path.join(cwd, 'playwright-report/results.json'),
        JSON.stringify({
            suites: [{
                file: 'tests/sauce-demo/login.spec.js',
                specs: [{
                    title: 'Login works',
                    file: 'tests/sauce-demo/login.spec.js',
                    tests: [{
                        title: 'valid user can log in',
                        status: 'expected',
                        projectName: 'chromium',
                        location: {
                            file: 'tests/sauce-demo/login.spec.js',
                            line: 1,
                            column: 1
                        },
                        results: [{
                            status: 'passed',
                            duration: 120
                        }]
                    }]
                }]
            }]
        })
    );

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: process.env
            }
        );

        assert.equal(
            result.status,
            0,
            result.stderr || result.stdout
        );

        const riskAnalysis = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'risk-analysis.json'),
                'utf8'
            )
        );

        assert.equal(
            riskAnalysis.testStabilityIndex.available,
            false
        );

        assert.equal(
            riskAnalysis.testStabilityIndex.score,
            null
        );

        assert.match(
            riskAnalysis.testStabilityIndex.reason,
            /historical|history|unavailable/i
        );

    } finally {
        fs.rmSync(cwd, {
            recursive: true,
            force: true
        });
    }
});