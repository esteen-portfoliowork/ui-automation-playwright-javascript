// Generate Multi-Suite Historical Trends

const fs = require('node:fs');

const path = require('node:path');

const {

    readSuiteHistoricalData

} = require('../core/historical-data');

const {

    SUITE_IDS,

    selectHistoricalSeries,

    buildHistoricalComparison

} = require('../core/suite-history');

const ROOT_DIR = path.resolve(

    __dirname,

    '../../..'
);

// ---------- Generate Suite Trend ----------

function generateSuiteTrend({

    records,

    suiteId,

    executionType,

    limit

}) {

    const series = selectHistoricalSeries({

        records,

        suiteId,

        executionType,

        limit
    });

    const current =

        series.at(-1) ?? null;

    const compatibleHistory = current

        ? selectHistoricalSeries({

            records,

            suiteId,

            executionType,

            current,

            limit
        })

        : [];

    const baseline =

        compatibleHistory.at(-1) ?? null;

    return {

        suiteId,

        executionType,

        available: series.length > 0,

        reason: series.length === 0

            ? 'No eligible suite historical records.'

            : null,

        totalRuns: series.length,

        compatibleRuns: compatibleHistory.length,

        series,

        current,

        baseline,

        comparison: current

            ? buildHistoricalComparison(

                current,

                baseline
            )

            : null
    };
}

// ---------- Generate All Historical Trends ----------

function generateSuiteHistoricalTrends({

    rootDir = ROOT_DIR,

    historyFile = path.join(

        rootDir,

        'history',

        'previous-summary.json'
    ),

    outputDirectory = path.join(

        rootDir,

        'official-reporting-results',

        'historical-trends'
    ),

    limit = 30

} = {}) {

    const source =

        readSuiteHistoricalData(historyFile);

    if (!source.valid) {

        throw new Error(

            `Invalid official historical data: ${source.reason}`
        );
    }

    const suites = Object.fromEntries(

        SUITE_IDS.map(suiteId => [

            suiteId,

            {

                all: generateSuiteTrend({

                    records: source.records,

                    suiteId,

                    executionType: 'ALL',

                    limit
                }),

                scheduled: generateSuiteTrend({

                    records: source.records,

                    suiteId,

                    executionType: 'SCHEDULED',

                    limit
                }),

                release: generateSuiteTrend({

                    records: source.records,

                    suiteId,

                    executionType: 'RELEASE_TAG',

                    limit
                })
            }
        ])
    );

    const report = {

        schemaVersion: '1.0.0',

        generatedAt: new Date().toISOString(),

        history: {

            available: source.available,

            reason: source.reason,

            excludedLegacyRecords:
                source.excludedLegacyRecords
        },

        suites
    };

    fs.mkdirSync(

        outputDirectory,

        { recursive: true }
    );

    fs.writeFileSync(

        path.join(

            outputDirectory,

            'suite-historical-trends.json'
        ),

        JSON.stringify(report, null, 2) + '\n',

        'utf8'
    );

    console.log(

        '\n=========================================='
    );

    console.log(

        ' MULTI-SUITE HISTORICAL TRENDS'
    );

    console.log(

        '=========================================='
    );

    for (const suiteId of SUITE_IDS) {

        const suite = suites[suiteId];

        console.log(`\n${suiteId}`);

        console.log(

            `All executions: ${suite.all.totalRuns}`
        );

        console.log(

            `Scheduled: ${suite.scheduled.totalRuns}`
        );

        console.log(

            `Release: ${suite.release.totalRuns}`
        );
    }

    console.log(

        `Excluded legacy records: ${source.excludedLegacyRecords}`
    );

    return report;
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        generateSuiteHistoricalTrends({

            ...(process.env.QA_HISTORY_FILE

                ? {
                    historyFile:
                        process.env.QA_HISTORY_FILE
                }

                : {})
        });

    } catch (error) {

        console.error(

            `Suite historical trend generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {

    generateSuiteTrend,

    generateSuiteHistoricalTrends
};