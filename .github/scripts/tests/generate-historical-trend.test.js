const test = require('node:test');
const assert = require('node:assert/strict');

const {
    fs,
    path,
    createWorkspace,
    cleanupWorkspace,
    writeJson,
    readJson,
    runScript
} = require('./helpers/test-utils');

const SCRIPT = 'analytics/generate-historical-trend.js';
const HISTORY_PATH = 'history/previous-summary.json';

function currentRunEnv(overrides = {}) {
    return {
        TOTAL_TESTS: '12',
        PASSED_TESTS: '11',
        FAILED_TESTS: '1',
        FLAKY_TESTS: '0',
        SKIPPED_TESTS: '0',
        PASS_RATE: '91.67',
        FAILURE_RATE: '8.33',
        FLAKY_RATE: '0',
        EXECUTION_DURATION: '120s',
        GITHUB_RUN_NUMBER: '100',
        GITHUB_RUN_ID: '1000',
        GITHUB_EVENT_NAME: 'workflow_dispatch',
        ...overrides
    };
}

function validHistoricalRun(overrides = {}) {
    return {
        runNumber: 99,
        runId: '999',
        eventName: 'push',
        total: 10,
        passed: 9,
        failed: 1,
        flaky: 0,
        skipped: 0,
        passRate: 90,
        failRate: 10,
        flakyRate: 0,
        durationSeconds: 100,
        successful: true,
        generatedAt: '2026-12-07T10:00:00.000Z',
        ...overrides
    };
}

function runTrend(workspace, env = {}) {
    return runScript(
        SCRIPT,
        workspace,
        currentRunEnv(env)
    );
}

function readTrend(workspace) {
    return readJson(workspace, 'historical-trend.json');
}

test('creates trend reports when no historical baseline exists', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    assert.ok(
        fs.existsSync(
            path.join(workspace, 'historical-trend.json')
        )
    );

    assert.ok(
        fs.existsSync(
            path.join(workspace, 'historical-test-trend.md')
        )
    );

    const trend = readTrend(workspace);

    assert.equal(trend.baseline, null);

    const markdown = fs.readFileSync(
        path.join(workspace, 'historical-test-trend.md'),
        'utf8'
    );

    assert.match(
        markdown,
        /No previous successful main run/i
    );

    // A valid current run should be saved for a future comparison.
    const savedHistory = readJson(workspace, HISTORY_PATH);

    assert.equal(savedHistory.runs.length, 1);
    assert.equal(savedHistory.runs[0].total, 12);
});

test('uses the latest successful historical run as the baseline', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    writeJson(workspace, HISTORY_PATH, {
        runs: [
            validHistoricalRun({
                runNumber: 98,
                total: 8,
                passed: 7,
                failed: 1,
                successful: true
            }),
            validHistoricalRun({
                runNumber: 99
            })
        ]
    });

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const trend = readTrend(workspace);

    assert.ok(trend.baseline);
    assert.equal(trend.baseline.total, 10);

    // The current run should be appended to valid history.
    const savedHistory = readJson(workspace, HISTORY_PATH);

    assert.equal(savedHistory.runs.length, 3);
});

test('does not use an unsuccessful historical run as the baseline', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    writeJson(workspace, HISTORY_PATH, {
        runs: [
            validHistoricalRun({
                passed: 7,
                failed: 3,
                successful: false
            })
        ]
    });

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const trend = readTrend(workspace);

    assert.equal(trend.baseline, null);

    const markdown = fs.readFileSync(
        path.join(workspace, 'historical-test-trend.md'),
        'utf8'
    );

    assert.match(
        markdown,
        /No previous successful main run/i
    );
});

test('handles a missing history file without failing', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    assert.equal(
        fs.existsSync(path.join(workspace, HISTORY_PATH)),
        false
    );

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    assert.ok(
        fs.existsSync(
            path.join(workspace, 'historical-trend.json')
        )
    );

    assert.equal(readTrend(workspace).baseline, null);
});

test('handles invalid historical JSON without overwriting the original file', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    const invalidJson = '{"runs": [ invalid json';

    const historyFile = path.join(workspace, HISTORY_PATH);

    fs.mkdirSync(path.dirname(historyFile), {
        recursive: true
    });

    fs.writeFileSync(historyFile, invalidJson, 'utf8');

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    assert.equal(
        fs.readFileSync(historyFile, 'utf8'),
        invalidJson
    );

    const trend = readTrend(workspace);

    assert.equal(trend.baseline, null);
    assert.equal(trend.history.available, false);
});

test('rejects malformed historical records without overwriting history', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    const malformedHistory = {
        runs: [
            validHistoricalRun(),
            {
                total: 10,
                passed: '9',
                failed: 1,
                flaky: 0
            }
        ]
    };

    writeJson(workspace, HISTORY_PATH, malformedHistory);

    const originalContent = fs.readFileSync(
        path.join(workspace, HISTORY_PATH),
        'utf8'
    );

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    assert.equal(
        fs.readFileSync(
            path.join(workspace, HISTORY_PATH),
            'utf8'
        ),
        originalContent
    );

    const trend = readTrend(workspace);

    assert.equal(trend.baseline, null);
    assert.equal(trend.history.available, false);
});

test('rejects a historical baseline with zero previous tests', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    writeJson(workspace, HISTORY_PATH, {
        runs: [
            validHistoricalRun({
                total: 0,
                passed: 0,
                failed: 0,
                flaky: 0
            })
        ]
    });

    const result = runTrend(workspace);

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const trend = readTrend(workspace);

    // The historical-data validator rejects total === 0.
    assert.equal(trend.baseline, null);

    const markdown = fs.readFileSync(
        path.join(workspace, 'historical-test-trend.md'),
        'utf8'
    );

    assert.match(markdown, /N\/A/);
});

test('calculates historical percentage and percentage-point changes', (t) => {
    const workspace = createWorkspace();
    t.after(() => cleanupWorkspace(workspace));

    writeJson(workspace, HISTORY_PATH, {
        runs: [
            validHistoricalRun({
                total: 10,
                passed: 9,
                failed: 1,
                flaky: 0,
                passRate: 90,
                failureRate: 10,
                flakyRate: 0,
                durationSeconds: 100,
                successful: true
            })
        ]
    });

    const result = runTrend(
        workspace,
        {
            TOTAL_TESTS: '12',
            PASSED_TESTS: '11',
            FAILED_TESTS: '1',
            FLAKY_TESTS: '0',
            PASS_RATE: '95',
            FAILURE_RATE: '5',
            FLAKY_RATE: '0',
            EXECUTION_DURATION: '120s'
        }
    );

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    const markdown = fs.readFileSync(
        path.join(workspace, 'historical-test-trend.md'),
        'utf8'
    );

    // Test count: 10 -> 12 = +20%.
    assert.match(markdown, /\+20\.00%/);

    // Pass rate: 90% -> 95% = +5 percentage points.
    assert.match(markdown, /\+5\.00 pp/);

    // Failure rate: 10% -> 5% = -5 percentage points.
    assert.match(markdown, /-5\.00 pp/);

    // Duration: 100 seconds -> 120 seconds = +20%.
    assert.match(markdown, /\+20\.00%/);
});