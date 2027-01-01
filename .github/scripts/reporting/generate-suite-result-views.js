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

    if (!fs.existsSync(file)) {

        throw new Error(
            `Required reporting file is missing: ${path.basename(file)}`
        );
    }

    const stat = fs.lstatSync(file);

    if (
        stat.isSymbolicLink() ||
        !stat.isFile() ||
        stat.size === 0
    ) {

        throw new Error(
            `Invalid reporting file: ${path.basename(file)}`
        );
    }

    try {

        return JSON.parse(
            fs.readFileSync(file, 'utf8')
        );

    } catch {

        throw new Error(
            `Invalid reporting JSON: ${path.basename(file)}`
        );
    }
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
                process.env.SOURCE_SHA

        ) {

            throw new Error(
                'Official execution identity mismatch.'
            );
        }

        const args = process.argv.slice(2);

        if (

            args.length > 1 ||

            (
                args.length === 1 &&
                args[0] !== '--check'
            )

        ) {

            throw new Error(
                'Invalid dedicated suite result views command.'
            );
        }

        const checkOnly =
            args[0] === '--check';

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