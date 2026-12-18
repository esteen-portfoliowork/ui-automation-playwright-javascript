// End-to-End Stability History Selection

const fs = require('node:fs');

const {

    readSuiteHistoricalData

} = require('./historical-data');

const {

    selectEndToEndStabilityHistory

} = require('./suite-history');

// ---------- Resolve Current Execution ----------

function resolveCurrentEndToEndExecution({

    resultsFile =

        process.env.QA_JSON_REPORT_FILE ||

        'playwright-report/results.json',

    env = process.env

} = {}) {

    const results = JSON.parse(

        fs.readFileSync(resultsFile, 'utf8')
    );

    const config = results.config;

    if (!config || !Array.isArray(config.projects)) {

        throw new Error(
            'Playwright execution configuration is unavailable.'
        );
    }

    const browser = env.BROWSER;

    const project = config.projects.find(

        item => item.name === browser
    );

    if (!project) {

        throw new Error(
            'Current Playwright project is unavailable.'
        );
    }

    const environment = env.TEST_ENV;

    if (

        !env.GITHUB_REPOSITORY ||

        !env.GITHUB_RUN_ID ||

        !environment ||

        !['chromium', 'firefox', 'webkit']
            .includes(browser) ||

        !Number.isInteger(config.workers) ||

        !Number.isInteger(project.retries)
    ) {

        throw new Error(
            'Current execution configuration is incomplete.'
        );
    }

    return {

        suiteId: 'end-to-end',

        repository: env.GITHUB_REPOSITORY,

        runId: env.GITHUB_RUN_ID,

        generatedAt:

            results.stats?.startTime ??

            new Date().toISOString(),

        configuration: {

            runner: 'playwright',

            browser,

            environment,

            project: project.name,

            executionMode:

                env.EXECUTION_MODE ?? 'headless',

            workers: config.workers,

            retries: project.retries,

            nodeVersion: null,

            dataSource: null,

            fixtureBased: null
        }
    };
}

// ---------- Select Compatible Stability History ----------

function resolveStabilityHistoryFromRecords({

    records,

    resultsFile,

    env = process.env

} = {}) {

    if (!Array.isArray(records)) {

        return {

            available: false,

            runs: [],

            reason: 'Historical suite records are invalid.'
        };
    }

    // A verified empty history is a valid
    // initialization state.

    if (records.length === 0) {

        return {

            available: true,

            runs: [],

            reason: null
        };
    }

    try {

        const current =
            resolveCurrentEndToEndExecution({

                resultsFile,

                env
            });

        const runs =
            selectEndToEndStabilityHistory({

                records,

                current,

                limit: 30
            });

        return {

            available: true,

            runs,

            reason: null
        };

    } catch (error) {

        return {

            available: false,

            runs: [],

            reason: error.message
        };
    }
}

// ---------- Resolve Eligible Stability History ----------

function resolveStabilityHistory({

    historyFile = 'history/previous-summary.json',

    resultsFile,

    env = process.env

} = {}) {

    const source = readSuiteHistoricalData(
        historyFile
    );

    if (!source.valid || !source.available) {

        return {

            available: false,

            runs: [],

            reason: source.reason ??
                'Historical data is unavailable.'
        };
    }

    return resolveStabilityHistoryFromRecords({

        records: source.records,

        resultsFile,

        env
    });
}

// ---------- Exports ----------

module.exports = {

    resolveCurrentEndToEndExecution,

    resolveStabilityHistory,

    resolveStabilityHistoryFromRecords
};