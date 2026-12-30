// Official Dedicated Suite Result Views Generator

const fs = require('node:fs');

const path = require('node:path');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    SUITES,

    buildSuiteResultViews,

    verifySuiteResultViews

} = require('./suite-result-views');

// ---------- JSON Utilities ----------

function readJson(file) {

    return JSON.parse(

        fs.readFileSync(
            file,
            'utf8'
        )

    );
}

// ---------- Official Result Views ----------

function generateSuiteResultViews({

    rootDir,

    checkOnly = false

}) {

    const outputDirectory = path.join(

        rootDir,

        'official-reporting-results'

    );

    const dataDirectory = path.join(

        outputDirectory,

        'pages',

        'data'

    );

    const context = readJson(

        path.join(

            outputDirectory,

            'execution-context.json'

        )

    );

    const identity =
        createPublicationIdentity(context);

    const dashboard = readJson(

        path.join(

            dataDirectory,

            'multi-suite-dashboard.json'

        )

    );

    const detailedReports = readJson(

        path.join(

            dataDirectory,

            'detailed-reports.json'

        )

    );

    const publicCatalog = readJson(

        path.join(

            rootDir,

            '.github',

            'config',

            'public-test-catalog.json'

        )

    );

    if (publicCatalog.schemaVersion !== '1.0.0') {

        throw new Error(
            'Unsupported public test catalog.'
        );
    }

    const suiteResults = SUITES.map(suite => {

        const directory = path.join(

            outputDirectory,

            'downloaded-suites',

            `official-suite-${suite.id}-attempt-${identity.runAttempt}`

        );

        const result = readJson(

            path.join(

                directory,

                'individual-test-results.json'

            )

        );

        if (result.schemaVersion !== '1.0.0') {

            throw new Error(
                'Unsupported individual test result schema.'
            );
        }

        return result;
    });

    const expected = buildSuiteResultViews({

        identity,

        suiteResults,

        dashboard,

        detailedReports,

        publicCatalog

    });

    const target = path.join(

        dataDirectory,

        'suite-result-views.json'

    );

    if (checkOnly) {

        verifySuiteResultViews({

            expected,

            actual: readJson(target)

        });

    } else {

        fs.writeFileSync(

            target,

            JSON.stringify(
                expected,
                null,
                2
            ) + '\n',

            'utf8'
        );
    }

    return expected;
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        if (process.env.GITHUB_ACTIONS !== 'true') {

            throw new Error(
                'Official GitHub Actions execution is required.'
            );
        }

        const rootDir = path.resolve(

            __dirname,

            '../../..'

        );

        const context = readJson(

            path.join(

                rootDir,

                'official-reporting-results',

                'execution-context.json'

            )

        );

        if (

            context.repository !==
                process.env.GITHUB_REPOSITORY ||

            String(context.runId) !==
                process.env.GITHUB_RUN_ID ||

            String(context.runAttempt) !==
                process.env.GITHUB_RUN_ATTEMPT ||

            context.commitSha !==
                process.env.GITHUB_SHA

        ) {

            throw new Error(
                'Official execution identity mismatch.'
            );
        }

        const checkOnly =
            process.argv.includes('--check');

        generateSuiteResultViews({

            rootDir,

            checkOnly

        });

        console.log(

            checkOnly

                ? 'Dedicated suite result views verified.'

                : 'Dedicated suite result views generated.'

        );

    } catch {

        console.error(

            'Dedicated suite result view validation failed.'

        );

        process.exitCode = 1;
    }
}

module.exports = {

    generateSuiteResultViews

};