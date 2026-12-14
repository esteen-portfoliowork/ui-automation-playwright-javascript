// Frontend Dashboard Contract Validation

// ---------- Imports ----------

import fs from 'node:fs';
import path from 'node:path';

import {
    fileURLToPath
} from 'node:url';

import {
    validateDashboardData
} from '../../../site/assets/js/dashboard/dashboard-validation.js';

// ---------- Repository Root ----------

const CURRENT_FILE = fileURLToPath(
    import.meta.url
);

const ROOT_DIR = path.resolve(
    path.dirname(CURRENT_FILE),
    '../../..'
);

// ---------- Default Dashboard Dataset ----------

const DEFAULT_DASHBOARD_PATH = path.join(
    ROOT_DIR,
    'site/data/dashboard.json'
);

// ---------- Read Dashboard Dataset ----------

export function readDashboardDataset(
    dashboardPath = DEFAULT_DASHBOARD_PATH
) {

    let content;

    try {

        content = fs.readFileSync(
            dashboardPath,
            'utf8'
        );

    } catch (error) {

        if (error.code === 'ENOENT') {
            throw new Error(
                `Dashboard dataset was not found: ${dashboardPath}`
            );
        }

        throw new Error(
            `Unable to read dashboard dataset: ${error.message}`
        );
    }

    let dashboard;

    try {

        dashboard = JSON.parse(content);

    } catch (error) {

        throw new Error(
            `Invalid dashboard JSON: ${error.message}`
        );
    }

    if (
        dashboard === null ||
        typeof dashboard !== 'object' ||
        Array.isArray(dashboard)
    ) {
        throw new Error(
            'Dashboard dataset must contain a JSON object.'
        );
    }

    return dashboard;
}

// ---------- Evaluate Frontend Contract ----------

export function evaluateFrontendContract(
    dashboard,
    {
        validator = validateDashboardData,
        strictWarnings = true
    } = {}
) {

    const result = validator(dashboard);

    if (
        !result ||
        typeof result !== 'object' ||
        typeof result.valid !== 'boolean' ||
        !Array.isArray(result.errors) ||
        !Array.isArray(result.warnings)
    ) {
        throw new Error(
            'Frontend validator returned an invalid result structure.'
        );
    }

    const errors = result.errors;
    const warnings = result.warnings;

    const success =
        result.valid === true &&
        errors.length === 0 &&
        (
            !strictWarnings ||
            warnings.length === 0
        );

    return {
        success,

        status: success
            ? 'PASSED'
            : 'FAILED',

        valid: result.valid,

        strictWarnings,

        errors,

        warnings,

        summary: {
            errors: errors.length,
            warnings: warnings.length
        }
    };
}

// ---------- Validate Frontend Contract ----------

export function validateFrontendContract({
    dashboardPath = DEFAULT_DASHBOARD_PATH,
    validator = validateDashboardData,
    strictWarnings = true
} = {}) {

    const startedAt = Date.now();

    const dashboard = readDashboardDataset(
        dashboardPath
    );

    const result = evaluateFrontendContract(
        dashboard,
        {
            validator,
            strictWarnings
        }
    );

    return {
        ...result,

        dashboardPath,

        generatedAt: new Date().toISOString(),

        durationMs: Date.now() - startedAt
    };
}

// ---------- Print Validation Results ----------

export function printFrontendContractResults(report) {

    console.log(
        '\n=========================================='
    );

    console.log(
        ' FRONTEND DASHBOARD CONTRACT VALIDATION'
    );

    console.log(
        '=========================================='
    );

    console.log(
        `Dataset: ${report.dashboardPath}`
    );

    console.log(
        `Strict warnings: ${report.strictWarnings}`
    );

    console.log('');

    if (report.errors.length > 0) {

        console.error(
            'Dashboard validation errors:'
        );

        for (const error of report.errors) {

            console.error(
                '-',
                error
            );
        }
    }

    if (report.warnings.length > 0) {

        console.warn(
            'Dashboard validation warnings:'
        );

        for (const warning of report.warnings) {

            console.warn(
                '-',
                warning
            );
        }
    }

    console.log(
        '\n------------------------------------------'
    );

    console.log(
        `Contract valid : ${report.valid}`
    );

    console.log(
        `Errors         : ${report.summary.errors}`
    );

    console.log(
        `Warnings       : ${report.summary.warnings}`
    );

    console.log(
        `Duration       : ${report.durationMs}ms`
    );

    console.log(
        `Final status   : ${report.status}`
    );

    console.log(
        '------------------------------------------'
    );

    if (report.success) {

        console.log(
            'Frontend dashboard contract validation passed.'
        );

    } else {

        console.error(
            'Frontend dashboard contract validation failed.'
        );
    }
}

// ---------- CLI Execution ----------

function main() {

    try {

        const dashboardPath =
            process.argv[2]
                ? path.resolve(process.argv[2])
                : DEFAULT_DASHBOARD_PATH;

        const report = validateFrontendContract({
            dashboardPath,
            strictWarnings: true
        });

        printFrontendContractResults(report);

        process.exitCode =
            report.success ? 0 : 1;

    } catch (error) {

        console.error(
            `Frontend contract validation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

// Execute only when invoked directly.

if (
    process.argv[1] &&
    path.resolve(process.argv[1]) === CURRENT_FILE
) {
    main();
}