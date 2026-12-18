const fs = require('node:fs');

function validateHistoricalRun(run, index) {
    if (
        !run ||
        typeof run !== 'object' ||
        Array.isArray(run)
    ) {
        return `Historical run ${index + 1} must be an object.`;
    }

    const requiredCounts = [
        'total',
        'passed',
        'failed',
        'flaky'
    ];

    for (const field of requiredCounts) {
        if (
            typeof run[field] !== 'number' ||
            !Number.isFinite(run[field]) ||
            !Number.isInteger(run[field]) ||
            run[field] < 0
        ) {
            return `Historical run ${index + 1} has an invalid "${field}" value.`;
        }
    }

    if (run.total === 0) {
        return `Historical run ${index + 1} has no tests.`;
    }

    const executed =
        run.passed + run.failed + run.flaky;

    if (executed > run.total) {
        return `Historical run ${index + 1} has executed counts greater than its total.`;
    }

    if (run.skipped !== undefined) {
        if (
            typeof run.skipped !== 'number' ||
            !Number.isFinite(run.skipped) ||
            !Number.isInteger(run.skipped) ||
            run.skipped < 0 ||
            executed + run.skipped > run.total
        ) {
            return `Historical run ${index + 1} has an invalid "skipped" value.`;
        }
    }

    if (
        run.durationSeconds !== undefined &&
        (
            typeof run.durationSeconds !== 'number' ||
            !Number.isFinite(run.durationSeconds) ||
            run.durationSeconds < 0
        )
    ) {
        return `Historical run ${index + 1} has an invalid "durationSeconds" value.`;
    }

    if (
        run.successful !== undefined &&
        typeof run.successful !== 'boolean'
    ) {
        return `Historical run ${index + 1} has an invalid "successful" value.`;
    }

    return null;
}

function readHistoricalData(filePath) {
    if (!fs.existsSync(filePath)) {
        return {
            valid: true,
            exists: false,
            runs: [],
            reason: null
        };
    }

    let history;

    try {
        history = JSON.parse(
            fs.readFileSync(filePath, 'utf8')
        );
    } catch (error) {
        return {
            valid: false,
            exists: true,
            runs: [],
            reason: `Historical JSON could not be parsed: ${error.message}`
        };
    }

    if (
        !history ||
        typeof history !== 'object' ||
        Array.isArray(history) ||
        !Array.isArray(history.runs)
    ) {
        return {
            valid: false,
            exists: true,
            runs: [],
            reason: 'Historical data must contain a "runs" array.'
        };
    }

    // Ticket 11: validate the entire versioned store before exposing its projection.
    if (history.schemaVersion !== undefined || history.sha256 !== undefined ||
        history.archives !== undefined || history.runIndex !== undefined) {
        try {
            // Lazy import avoids the dependency cycle with the record validator.
            require('./persistent-history').validateStore(history);
        } catch (error) {
            return {
                valid: false,
                exists: true,
                runs: [],
                reason: error.message
            };
        }
    }

    for (
        let index = 0;
        index < history.runs.length;
        index++
    ) {
        const validationError = validateHistoricalRun(
            history.runs[index],
            index
        );

        if (validationError) {
            return {
                valid: false,
                exists: true,
                runs: [],
                reason: validationError
            };
        }
    }

    return {

        valid: true,
        exists: true,
        runs: history.runs,
        snapshot: history,
        reason: null
    };
}

// ---------- Extract Historical Suite Records ----------

// The caller must validate the historical snapshot
// before invoking this function.

function extractHistoricalSuiteRecords(history) {

    if (
        !history ||
        typeof history !== 'object' ||
        Array.isArray(history)
    ) {

        throw new Error(
            'Historical snapshot must be an object.'
        );
    }

    // Use retained archives so filtering is applied
    // before the per-suite historical limit.

    const runs =
        history.archives ??
        history.runs;

    if (!Array.isArray(runs)) {

        throw new Error(
            'Historical data must contain a valid runs array.'
        );
    }

    const {

        validateSuiteHistoricalRecord

    } = require('./suite-history');

    const {

        validateOfficialRecord

    } = require('./official-history');

    const records = [];

    let excludedLegacyRecords = 0;

    for (const [index, run] of runs.entries()) {

        if (
            !run ||
            typeof run !== 'object' ||
            Array.isArray(run)
        ) {

            throw new Error(
                `Historical run ${index + 1} must be an object.`
            );
        }

        // Legacy records do not contain sufficient
        // suite-specific execution configuration.

        if (run.schemaVersion !== '2.0.0') {

            excludedLegacyRecords++;

            continue;
        }

        // Validate the official historical record.

        validateOfficialRecord(run, index);

        // Validate and extract each suite record.

        for (const suite of run.suiteHistory) {

            validateSuiteHistoricalRecord(suite);

            records.push(suite);
        }
    }

    return {

        records,

        excludedLegacyRecords
    };
}

// ---------- Read Multi-Suite Historical Data ----------

function readSuiteHistoricalData(filePath) {

    const source = readHistoricalData(filePath);

    if (!source.valid || !source.exists) {

        return {

            valid: source.valid,

            available: false,

            records: [],

            excludedLegacyRecords: 0,

            reason:

                source.reason ??

                'Official historical storage is unavailable.'
        };
    }

    try {

        // Reuse the exact validated historical snapshot.
        // Do not independently reload the historical file.

        const {

            records,

            excludedLegacyRecords

        } = extractHistoricalSuiteRecords(

            source.snapshot
        );

        return {

            valid: true,

            available: true,

            records,

            excludedLegacyRecords,

            reason: null
        };

    } catch (error) {

        return {

            valid: false,

            available: false,

            records: [],

            excludedLegacyRecords: 0,

            reason: error.message
        };
    }
}

// ---------- Exports ----------

module.exports = {
    readHistoricalData,
    validateHistoricalRun,
    readSuiteHistoricalData,
    extractHistoricalSuiteRecords
};