const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'generate-historical-trend.js');

function runGenerator(cwd) {
    return spawnSync(
        process.execPath,
        [SCRIPT],
        {
            cwd,
            encoding: 'utf8',
            env: {
                ...process.env,
                TOTAL_TESTS: '10',
                PASSED_TESTS: '9',
                FAILED_TESTS: '0',
                FLAKY_TESTS: '1',
                SKIPPED_TESTS: '0',
                PASS_RATE: '95',
                FAILURE_RATE: '0',
                FLAKY_RATE: '10',
                EXECUTION_DURATION: '12s',
                GITHUB_RUN_NUMBER: '42',
                GITHUB_RUN_ID: '4242',
                GITHUB_EVENT_NAME: 'workflow_dispatch'
            }
        }
    );
}

test('malformed history does not crash or overwrite the existing file', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'historical-trend-invalid-')
    );
    const historyDirectory = path.join(cwd, 'history');
    fs.mkdirSync(historyDirectory, { recursive: true });

    const historyFile = path.join(
        historyDirectory,
        'previous-summary.json'
    );
    const original = '{ malformed history';

    fs.writeFileSync(historyFile, original);

    try {
        const result = runGenerator(cwd);

        assert.equal(result.status, 0, result.stderr || result.stdout);
        assert.match(result.stderr, /historical trend data is unavailable/i);
        assert.equal(fs.readFileSync(historyFile, 'utf8'), original);

        const trend = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'historical-trend.json'),
                'utf8'
            )
        );

        assert.equal(trend.baseline, null);
        assert.equal(trend.history.available, false);
        assert.equal(trend.history.status, 'UNAVAILABLE');
        assert.match(
            fs.readFileSync(
                path.join(cwd, 'historical-test-trend.md'),
                'utf8'
            ),
            /Historical data is unavailable/i
        );
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('valid history is used as baseline and current run is appended', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'historical-trend-valid-')
    );
    const historyDirectory = path.join(cwd, 'history');
    fs.mkdirSync(historyDirectory, { recursive: true });

    fs.writeFileSync(
        path.join(historyDirectory, 'previous-summary.json'),
        JSON.stringify({
            runs: [{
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
            }]
        })
    );

    try {
        const result = runGenerator(cwd);

        assert.equal(result.status, 0, result.stderr || result.stdout);

        const trend = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'historical-trend.json'),
                'utf8'
            )
        );

        assert.equal(trend.baseline.runNumber, 41);

        const savedHistory = JSON.parse(
            fs.readFileSync(
                path.join(historyDirectory, 'previous-summary.json'),
                'utf8'
            )
        );

        assert.equal(savedHistory.runs.length, 2);
        assert.equal(savedHistory.runs[1].runNumber, 42);
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('multiple historical runs are preserved when appending a new run', () => {

 const cwd = fs.mkdtempSync(
   path.join(os.tmpdir(), 'historical-trend-multiple-')
 );

 const historyDirectory = path.join(
   cwd,
   'history'
 );

 fs.mkdirSync(
   historyDirectory,
   { recursive: true }
 );

 fs.writeFileSync(
   path.join(historyDirectory, 'previous-summary.json'),
   JSON.stringify({
     runs: [
       {
         runNumber: 39,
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
         runNumber: 40,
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
       }
     ]
   })
 );

 try {

   const result = runGenerator(cwd);

   assert.equal(
     result.status,
     0,
     result.stderr || result.stdout
   );

   const savedHistory = JSON.parse(
     fs.readFileSync(
       path.join(historyDirectory, 'previous-summary.json'),
       'utf8'
     )
   );

   assert.equal(
     savedHistory.runs.length,
     4
   );

   assert.equal(
     savedHistory.runs[3].runNumber,
     42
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

test('missing history file initializes a new baseline', () => {

 const cwd = fs.mkdtempSync(
   path.join(os.tmpdir(), 'historical-trend-new-')
 );

 fs.mkdirSync(
   path.join(cwd, 'history'),
   { recursive: true }
 );

 try {

   const result = runGenerator(cwd);

   assert.equal(
     result.status,
     0,
     result.stderr || result.stdout
   );

   const trend = JSON.parse(
     fs.readFileSync(
       path.join(cwd, 'historical-trend.json'),
       'utf8'
     )
   );

   assert.equal(
     trend.baseline,
     null
   );

   const savedHistory = JSON.parse(
     fs.readFileSync(
       path.join(cwd, 'history/previous-summary.json'),
       'utf8'
     )
   );

   assert.equal(
     savedHistory.runs.length,
     1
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