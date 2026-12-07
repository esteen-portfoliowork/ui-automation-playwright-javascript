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

test('risk report calculates TSI when valid history exists', () => {

 // valid historical dataset

 assert.equal(
   risk.testStabilityIndex.available,
   true
 );

 assert.notEqual(
   risk.testStabilityIndex.score,
   null
 );

});