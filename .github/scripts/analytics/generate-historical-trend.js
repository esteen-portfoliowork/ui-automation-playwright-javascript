// Historical analytics
// Compare the current test execution against a previous successful run
// Show whether your testing results are improving, declining, or staying the same

// Import fs
const fs = require('fs');

// Import functions from report-utils.js
const {
    escapeMarkdown,
    writeMarkdown
} = require('../reporting/report-utils');

const {
    readHistoricalData
} = require('../core/historical-data');

// ---------- read historical execution data ----------
const historyPath = 'history/previous-summary.json';

const historyData = readHistoricalData(historyPath);

if (!historyData.valid) {
    console.warn(
        `⚠️ Historical trend data is unavailable: ${historyData.reason}`
    );
    console.warn(
        'The existing history file will be preserved and will not be overwritten.'
    );
}

const runs = historyData.valid
    ? historyData.runs
    : [];
// ---------- ----------

// ---------- collect current execution metrics ----------
const current = {
    total: Number(process.env.TOTAL_TESTS || 0),
    passed: Number(process.env.PASSED_TESTS || 0),
    failed: Number(process.env.FAILED_TESTS || 0),
    flaky: Number(process.env.FLAKY_TESTS || 0),
    skipped: Number(process.env.SKIPPED_TESTS || 0),
    passRate: Number(process.env.PASS_RATE || 0),
    failRate: Number(process.env.FAILURE_RATE || 0),
    flakyRate: Number(process.env.FLAKY_RATE || 0),
    duration: process.env.EXECUTION_DURATION || '0s'
};
// ---------- ----------

// ---------- durationToSeconds() ----------
// durationToSeconds: converts different duration formats into seconds
function durationToSeconds(value) {
    const input = String(value).trim();

    if (/^\d+(\.\d+)?$/.test(input)) {
        return Number(input);
    }

    const regex = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins|s|sec|secs)/gi;
    let match;
    let total = 0;

    while ((match = regex.exec(input)) !== null) {
        const amount = Number(match[1]);
        const unit = match[2].toLowerCase();

        if (unit.startsWith('h')) 
            total += amount * 3600;
        else if (unit.startsWith('m')) 
            total += amount * 60;
        else 
            total += amount;
    }

    return total;
}
// ---------- ----------

// ---------- formatDuration() ----------
// formatDuration: converts seconds back into a readable duration
function formatDuration(seconds) {
    if (!Number.isFinite(seconds)) return 'N/A';

    const rounded = Math.round(seconds);
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const secs = rounded % 60;

    if (hours > 0) 
        return `${hours}h ${minutes}m ${secs}s`;
    if (minutes > 0) 
        return `${minutes}m ${secs}s`;
    return `${secs}s`;
}
// ---------- ----------

// ---------- relativeChange() ----------
// relativeChange: calculates percentage changes for test-case count and execution duration
function relativeChange(currentValue, previousValue, lowerIsBetter = false) {
    if (!Number.isFinite(previousValue) || previousValue === 0) {
        return { text: 'N/A', favorable: null };
    }

    const change =
        ((currentValue - previousValue) / Math.abs(previousValue)) * 100;

    const sign = change > 0 ? '+' : '';
    const favorable = lowerIsBetter ? change < 0 : change > 0;

    return {
        text: `${sign}${change.toFixed(2)}%`,
        favorable: change === 0 ? null : favorable
    };
}
// ---------- ----------

// ---------- percentagePointChange() ----------
// percentagePointChange: calculates changes in rates
function percentagePointChange(currentValue, previousValue, lowerIsBetter = false) {
    if (!Number.isFinite(previousValue)) {
        return { text: 'N/A', favorable: null };
    }

    const change = currentValue - previousValue;
    const sign = change > 0 ? '+' : '';
    const favorable = lowerIsBetter ? change < 0 : change > 0;

    return {
        text: `${sign}${change.toFixed(2)} pp`,
        favorable: change === 0 ? null : favorable
    };
}
// ---------- ----------

// ---------- indicator() ----------
// indicator:
function indicator(favorable) {
    if (favorable === true) return '🟢';
    if (favorable === false) return '🔴';
    return '⚪';
}
// ---------- ----------

// ---------- find the previous successful run ----------
const previous = [...runs]
    .reverse()
    .find(run => run.successful === true);
// ---------- ----------

const currentDurationSeconds = durationToSeconds(current.duration);

// ---------- build historical metrics ----------
const metrics = [
    {
        name: '🧪 Test Cases',
        current: current.total,
        previous: previous?.total,
        change: previous
        ? relativeChange(current.total, previous.total)
        : null
    },
    {
        name: '✅ Pass Rate',
        current: current.passRate,
        previous: previous?.passRate,
        change: previous
        ? percentagePointChange(current.passRate, previous.passRate)
        : null
    },
    {
        name: '❌ Fail Rate',
        current: current.failRate,
        previous: previous?.failRate,
        change: previous
        ? percentagePointChange(current.failRate, previous.failRate, true)
        : null
    },
    {
        name: '⚠️ Flaky Rate',
        current: current.flakyRate,
        previous: previous?.flakyRate,
        change: previous
        ? percentagePointChange(current.flakyRate, previous.flakyRate, true)
        : null
    },
    {
        name: '⏱️ Duration',
        current: currentDurationSeconds,
        previous: previous?.durationSeconds,
        change: previous
        ? relativeChange(currentDurationSeconds, previous.durationSeconds, true)
        : null
    }
];
// ---------- ----------

const historicalTrend = {
    generatedAt: new Date().toISOString(),

    history: {
        available: historyData.valid,
        status: historyData.valid ? 'AVAILABLE' : 'UNAVAILABLE',
        reason: historyData.reason
    },

    baseline: previous
        ? {
            runNumber: previous.runNumber || null,
            total: previous.total,
            passRate: previous.passRate,
            failRate: previous.failRate,
            flakyRate: previous.flakyRate,
            durationSeconds: previous.durationSeconds
        }
        : null,

    current,

    metrics
};

fs.writeFileSync(
    'historical-trend.json',
    JSON.stringify(historicalTrend, null, 2),
    'utf8'
);

// ---------- generate outputs ----------
// markdown
const markdownRows = metrics.map(metric => {
    const previousValue =
        metric.previous === undefined
        ? 'N/A'
        : metric.name === '⏱️ Duration'
            ? formatDuration(metric.previous)
            : metric.name.includes('Rate')
            ? `${metric.previous.toFixed(2)}%`
            : metric.previous;

    const currentValue =
        metric.name === '⏱️ Duration'
        ? formatDuration(metric.current)
        : metric.name.includes('Rate')
            ? `${metric.current.toFixed(2)}%`
            : metric.current;

    const change = metric.change
        ? `${indicator(metric.change.favorable)} ${metric.change.text}`
        : '⚪ No baseline';

    return `| ${metric.name} | ${previousValue} | ${currentValue} | ${change} |`;
});

// check for previous run
const heading = !historyData.valid
    ? `Historical data is unavailable: ${historyData.reason}`
    : previous
        ? `Compared with successful main run #${previous.runNumber || 'N/A'}`
        : 'No previous successful main run is available yet.';

// markdown for the change
const markdown = [
    `> ${heading}`,
    '',
    '| Metric | Previous Run | Current Run | Change |',
    '|:---|:---:|:---:|:---:|',
    ...markdownRows,
    '',
    '> Rate changes are shown in percentage points (pp). Test-case and duration changes are relative percentages.',
    '> Test-case growth represents suite growth, not automatically an improvement in quality.'
].join('\n');

// writeFileSync
writeMarkdown(
    'historical-test-trend.md',
    markdown
);

// ---------- Save current execution to history ----------
const currentRun = {
    runNumber: Number(process.env.GITHUB_RUN_NUMBER || 0),
    runId: process.env.GITHUB_RUN_ID || null,
    runUrl: process.env.RUN_URL || null,
    eventName: process.env.GITHUB_EVENT_NAME || 'unknown',

    total: current.total,
    passed: current.passed,
    failed: current.failed,
    flaky: current.flaky,
    skipped: current.skipped,

    passRate: current.passRate,
    failRate: current.failRate,
    flakyRate: current.flakyRate,

    durationSeconds: currentDurationSeconds,

    successful: current.total > 0 && current.failed === 0,

    generatedAt: new Date().toISOString()
};

// Save every valid execution for stability analysis.
// Keep the successful flag for existing historical comparisons.
if (currentRun.total > 0 && historyData.valid) {
    const updatedRuns = [
        ...runs,
        currentRun
    ].slice(-30);

    fs.mkdirSync('history', { recursive: true });

    fs.writeFileSync(
        historyPath,
        JSON.stringify(
            { runs: updatedRuns },
            null,
            2
        ),
        'utf8'
    );

    console.log(
        `Historical execution #${currentRun.runNumber} saved.`
    );
} else if (!historyData.valid) {
    console.warn(
        'Historical execution not saved because existing history is invalid.'
    );
} else {
    console.log(
        'Historical execution not saved: no test results available.'
    );
}
// ---------- ----------

const delimiter = 'HISTORICAL_TREND_EOF';

// log console
console.log('✅ Historical test trend generated.');
console.log(markdown);
// ---------- ----------