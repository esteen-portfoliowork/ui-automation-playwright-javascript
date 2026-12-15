// Generate Standardized End-to-End Reporting Dataset

const fs = require('node:fs');
const path = require('node:path');

const {

    buildEndToEndReport,

    readJsonSource

} = require('../core/end-to-end-reporting');

// ---------- Repository Paths ----------

const ROOT_DIR = path.resolve(

    __dirname,

    '../../..'
);

// ---------- Generate Report ----------

function generateEndToEndReport({

    rootDir = ROOT_DIR,

    reportUrls = {}

} = {}) {

    const resultsDirectory = path.join(

        rootDir,

        'official-reporting-results'
    );

    const suiteDirectory = path.join(

        resultsDirectory,

        'suites',

        'end-to-end'
    );

    const contextSource =
        readJsonSource(

            path.join(

                resultsDirectory,

                'execution-context.json'
            ),

            'Official execution context'
        );

    if (!contextSource.available) {

        throw new Error(
            contextSource.reason
        );
    }

    const suiteSource =
        readJsonSource(

            path.join(

                suiteDirectory,

                'suite-result.json'
            ),

            'End-to-End suite result'
        );

    if (!suiteSource.available) {

        throw new Error(
            suiteSource.reason
        );
    }

    const report =
        buildEndToEndReport({

            context:
                contextSource.data,

            suiteResult:
                suiteSource.data,

            suiteDirectory,

            reportUrls
        });

    const outputFile = path.join(

        suiteDirectory,

        'end-to-end-report.json'
    );

    fs.writeFileSync(

        outputFile,

        JSON.stringify(

            report,

            null,

            2

        ) + '\n',

        'utf8'
    );

    return report;
}

// ---------- Print Report Summary ----------

function printEndToEndReport(report) {

    console.log(
        '\n=========================================='
    );

    console.log(
        ' STANDARDIZED END-TO-END REPORT'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Publication ID : ${report.publicationId}`
    );

    console.log(
        `Execution type : ${report.execution.executionType}`
    );

    console.log(
        `Browser        : ${report.execution.browser ?? 'Unavailable'}`
    );

    console.log(
        `Environment    : ${report.execution.environment ?? 'Unavailable'}`
    );

    console.log(
        `Status         : ${report.status}`
    );

    console.log(
        `Total          : ${report.metrics.total ?? 'Unavailable'}`
    );

    console.log(
        `Passed         : ${report.metrics.passed ?? 'Unavailable'}`
    );

    console.log(
        `Failed         : ${report.metrics.failed ?? 'Unavailable'}`
    );

    console.log(
        `Flaky          : ${report.metrics.flaky ?? 'Unavailable'}`
    );

    console.log(
        `Skipped        : ${report.metrics.skipped ?? 'Unavailable'}`
    );

    console.log(

        'Pass rate      : ' +

        (
            report.metrics.passRate === null

                ? 'Unavailable'

                : `${report.metrics.passRate}%`
        )
    );

    console.log(
        `Duration (ms)  : ${report.execution.durationMs ?? 'Unavailable'}`
    );

    console.log(
        `Analytics      : ${report.availability.analytics}`
    );

    console.log(
        `Playwright HTML: ${report.availability.playwrightHtml}`
    );

    console.log(
        `Allure HTML    : ${report.availability.allureHtml}`
    );

    console.log(
        `Reporting ready: ${report.readyForReportingValidation}`
    );

    if (report.issues.length > 0) {

        console.log('\nReporting issues:');

        for (const issue of report.issues) {

            console.log(

                `- [${issue.source}] ${issue.reason}`
            );
        }
    }

    console.log(
        '=========================================='
    );
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        const report =
            generateEndToEndReport();

        printEndToEndReport(report);

        // Reporting validity is independent of
        // whether the application tests passed.

        process.exitCode =

            report.readyForReportingValidation

                ? 0

                : 1;

    } catch (error) {

        console.error(

            `End-to-End report generation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// ---------- Exports ----------

module.exports = {

    generateEndToEndReport,

    printEndToEndReport
};