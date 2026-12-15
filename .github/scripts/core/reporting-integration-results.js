// Structured Node.js Reporting Integration Results

const fs = require('node:fs');
const path = require('node:path');

// ---------- Test Status ----------

const TEST_STATUS = Object.freeze({
    PASSED: 'PASSED',
    FAILED: 'FAILED',
    SKIPPED: 'SKIPPED',
    CANCELLED: 'CANCELLED',
    TODO: 'TODO',
    ERROR: 'ERROR'
});

// ---------- Count Fields ----------

const COUNT_FIELDS = [
    'total',
    'passed',
    'failed',
    'skipped',
    'cancelled',
    'todo'
];

// ---------- Cancellation Failure Types ----------

const CANCELLATION_TYPES = new Set([
    'cancelledByParent',
    'testTimeoutFailure',
    'testAborted',
    'pending'
]);

// ---------- Execution Error Types ----------

const EXECUTION_ERROR_TYPES = new Set([
    'hookFailed',
    'uncaughtException',
    'unhandledRejection',
    'testTimeoutFailure',
    'testAborted',
    'cancelledByParent',
    'pending'
]);

// ---------- Object Validation ----------

function isObject(value) {

    return (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
    );
}

// ---------- Normalize File Path ----------

function normalizeFilePath(
    file,
    rootDir = process.cwd()
) {

    if (
        typeof file !== 'string' ||
        !file
    ) {

        return null;
    }

    return path.relative(
        rootDir,
        path.resolve(rootDir, file)
    ).replace(/\\/g, '/');
}

// ---------- Serialize Failure ----------

function serializeFailure(error) {

    if (!error) {

        return null;
    }

    return {

        message:
            error.message || String(error),

        code:
            error.code || null,

        failureType:
            error.failureType || null,

        causeCode:
            error.cause?.code || null,

        stack:
            error.stack || null,

        propagated:
            error.failureType === 'subtestsFailed'
    };
}

// ---------- Identify Synthetic File Failure ----------

// A failed test process may be reported by Node.js
// as a file-level test record rather than an
// ordinary named test.

function isFileExecutionFailure(
    data,
    rootDir = process.cwd()
) {

    if (
        data.nesting !== 0 ||
        typeof data.file !== 'string' ||
        typeof data.name !== 'string'
    ) {

        return false;
    }

    if (
        data.line !== 1 ||
        data.column !== 1
    ) {

        return false;
    }

    const sourceFile = path.resolve(
        rootDir,
        data.file
    );

    const testName = path.resolve(
        rootDir,
        data.name
    );

    return sourceFile === testName;
}

// ---------- Resolve Native Count Category ----------

function resolveCountCategory(event) {

    const data = event.data || {};

    const failureType =
        data.details?.error?.failureType;

    if (
        data.skip === true ||
        typeof data.skip === 'string'
    ) {

        return 'skipped';
    }

    if (
        data.todo === true ||
        typeof data.todo === 'string'
    ) {

        return 'todo';
    }

    if (event.type === 'test:pass') {

        return 'passed';
    }

    if (
        CANCELLATION_TYPES.has(failureType)
    ) {

        return 'cancelled';
    }

    return 'failed';
}

// ---------- Normalize Test Event ----------

function normalizeTestEvent(
    event,
    index,
    rootDir = process.cwd()
) {

    if (
        !['test:pass', 'test:fail']
            .includes(event.type)
    ) {

        return null;
    }

    const data = event.data || {};

    // Structural describe() suites are not tests.

    if (data.details?.type === 'suite') {

        return null;
    }

    const failure = serializeFailure(
        data.details?.error
    );

    const countCategory =
        resolveCountCategory(event);

    const fileExecutionFailure =

        event.type === 'test:fail' &&

        isFileExecutionFailure(
            data,
            rootDir
        );

    const executionError =

        event.type === 'test:fail' &&

        !['skipped', 'todo']
            .includes(countCategory) &&

        (
            fileExecutionFailure ||

            EXECUTION_ERROR_TYPES.has(
                failure?.failureType
            )
        );

    const statuses = {
        passed: TEST_STATUS.PASSED,
        failed: TEST_STATUS.FAILED,
        skipped: TEST_STATUS.SKIPPED,
        cancelled: TEST_STATUS.CANCELLED,
        todo: TEST_STATUS.TODO
    };

    return {

        id: `test-${index}`,

        name:
            data.name || 'Unnamed test',

        file:
            normalizeFilePath(
                data.file,
                rootDir
            ),

        line:
            data.line ?? null,

        column:
            data.column ?? null,

        nesting:
            data.nesting ?? 0,

        testNumber:
            data.testNumber ?? null,

        kind:
            fileExecutionFailure
                ? 'FILE_EXECUTION'
                : 'TEST',

        status:
            executionError
                ? TEST_STATUS.ERROR
                : statuses[countCategory],

        countCategory,

        durationMs:

            Number.isFinite(
                data.details?.duration_ms
            ) &&

            data.details.duration_ms >= 0

                ? data.details.duration_ms

                : null,

        skipReason:

            typeof data.skip === 'string'

                ? data.skip

                : null,

        todoReason:

            typeof data.todo === 'string'

                ? data.todo

                : null,

        executionError,

        failure
    };
}

// ---------- Calculate Individual Record Counts ----------

function calculateTestCounts(tests) {

    const counts = {

        total: 0,

        passed: 0,

        failed: 0,

        skipped: 0,

        cancelled: 0,

        todo: 0
    };

    for (const result of tests) {

        if (
            !COUNT_FIELDS
                .slice(1)
                .includes(result.countCategory)
        ) {

            throw new Error(
                `Invalid test count category: ${result.countCategory}`
            );
        }

        counts.total++;

        counts[result.countCategory]++;
    }

    return counts;
}

// ---------- Normalize Native Summary ----------

function normalizeNativeSummary(data) {

    const counts = data?.counts;

    if (!isObject(counts)) {

        throw new Error(
            'Final Node.js summary is unavailable.'
        );
    }

    const summary = {

        total: counts.tests,

        passed: counts.passed,

        failed: counts.failed,

        skipped: counts.skipped,

        cancelled: counts.cancelled,

        todo: counts.todo,

        suites: counts.suites,

        durationMs: data.duration_ms,

        success: data.success
    };

    for (const field of [
        ...COUNT_FIELDS,
        'suites'
    ]) {

        if (
            !Number.isSafeInteger(summary[field]) ||
            summary[field] < 0
        ) {

            throw new Error(
                `Invalid native summary field: ${field}`
            );
        }
    }

    const sum =

        summary.passed +

        summary.failed +

        summary.skipped +

        summary.cancelled +

        summary.todo;

    if (sum !== summary.total) {

        throw new Error(
            'Native Node.js summary counts are inconsistent.'
        );
    }

    if (
        typeof summary.success !== 'boolean' ||

        !Number.isFinite(summary.durationMs) ||

        summary.durationMs < 0
    ) {

        throw new Error(
            'Invalid Node.js summary metadata.'
        );
    }

    return summary;
}

// ---------- Build Structured Results ----------

function buildStructuredResults(
    events,
    {
        rootDir = process.cwd(),
        generatedAt = new Date().toISOString()
    } = {}
) {

    const tests = [];

    const executionErrors = [];

    const issues = [];

    const aggregateSummaries = [];

    for (const event of events) {

        // Only use terminal pass/fail events.
        // Never count test:complete or test:start.

        if (
            ['test:pass', 'test:fail']
                .includes(event.type)
        ) {

            // Capture suite-level execution failures,
            // without adding structural suites to counts.

            if (
                event.data?.details?.type === 'suite'
            ) {

                const failure = serializeFailure(
                    event.data.details.error
                );

                if (
                    event.type === 'test:fail' &&

                    failure?.failureType !==
                        'subtestsFailed'
                ) {

                    executionErrors.push({

                        name: event.data.name,

                        file: normalizeFilePath(
                            event.data.file,
                            rootDir
                        ),

                        kind: 'SUITE_EXECUTION',

                        failure
                    });
                }

                continue;
            }

            const result = normalizeTestEvent(

                event,

                tests.length + 1,

                rootDir
            );

            if (result) {

                tests.push(result);

                if (result.executionError) {

                    executionErrors.push({

                        testId: result.id,

                        name: result.name,

                        file: result.file,

                        kind: result.kind,

                        failure: result.failure
                    });
                }
            }
        }

        // Ignore per-file summaries.
        // Only retain the aggregate summary.

        if (
            event.type === 'test:summary' &&
            event.data?.file == null
        ) {

            aggregateSummaries.push(
                event.data
            );
        }
    }

    let summary = null;

    if (
        aggregateSummaries.length !== 1
    ) {

        issues.push(

            aggregateSummaries.length === 0

                ? 'Final Node.js summary is missing.'

                : 'Multiple final Node.js summaries detected.'
        );

    } else {

        try {

            summary = normalizeNativeSummary(
                aggregateSummaries[0]
            );

            const calculated =
                calculateTestCounts(tests);

            for (const field of COUNT_FIELDS) {

                if (
                    calculated[field] !==
                    summary[field]
                ) {

                    issues.push(
                        `Test count mismatch: ${field}. ` +
                        `Expected ${summary[field]}, ` +
                        `received ${calculated[field]}.`
                    );
                }
            }

        } catch (error) {

            issues.push(error.message);
        }
    }

    return {

        schemaVersion: '1.0.0',

        runner: 'node:test',

        nodeVersion: process.version,

        generatedAt,

        summary,

        tests,

        executionErrors,

        validation: {

            valid: issues.length === 0,

            issues
        }
    };
}

// ---------- Validate Structured Result Dataset ----------

function validateStructuredResults(report) {

    if (
        !isObject(report) ||

        report.schemaVersion !== '1.0.0' ||

        report.runner !== 'node:test' ||

        !Array.isArray(report.tests) ||

        !Array.isArray(report.executionErrors) ||

        report.validation?.valid !== true ||

        !isObject(report.summary)
    ) {

        throw new Error(
            'Structured Node.js results are unavailable or invalid.'
        );
    }

    const summary = report.summary;

    for (const field of COUNT_FIELDS) {

        if (
            !Number.isSafeInteger(summary[field]) ||
            summary[field] < 0
        ) {

            throw new Error(
                `Invalid structured result count: ${field}`
            );
        }
    }

    const ids = new Set();

    for (const result of report.tests) {

        if (

            !isObject(result) ||

            typeof result.id !== 'string' ||

            typeof result.name !== 'string' ||

            !Object.values(TEST_STATUS)
                .includes(result.status)
        ) {

            throw new Error(
                'Invalid individual test result.'
            );
        }

        if (ids.has(result.id)) {

            throw new Error(
                `Duplicate test result ID: ${result.id}`
            );
        }

        ids.add(result.id);

        const expectedCategory = {

            PASSED: 'passed',

            FAILED: 'failed',

            SKIPPED: 'skipped',

            CANCELLED: 'cancelled',

            TODO: 'todo'

        }[result.status];

        if (

            result.status !== 'ERROR' &&

            result.countCategory !== expectedCategory
        ) {

            throw new Error(
                `Inconsistent test status: ${result.id}`
            );
        }

        if (

            result.status === 'ERROR' &&

            (
                result.executionError !== true ||

                !['failed', 'cancelled']
                    .includes(result.countCategory)
            )
        ) {

            throw new Error(
                `Invalid execution error record: ${result.id}`
            );
        }
    }

    const calculated = calculateTestCounts(
        report.tests
    );

    for (const field of COUNT_FIELDS) {

        if (
            calculated[field] !==
            summary[field]
        ) {

            throw new Error(
                `Structured test count mismatch: ${field}`
            );
        }
    }

    if (
        typeof summary.success !== 'boolean' ||

        !Number.isFinite(summary.durationMs) ||

        summary.durationMs < 0
    ) {

        throw new Error(
            'Invalid structured summary metadata.'
        );
    }

    if (summary.total === 0) {

        throw new Error(
            'No reporting integration tests were recorded.'
        );
    }

    return report;
}

// ---------- Read Structured Results ----------

function readStructuredResults(file) {

    const report = JSON.parse(

        fs.readFileSync(file, 'utf8')
    );

    return validateStructuredResults(
        report
    );
}

// ---------- Create Standardized Metrics ----------

function createIntegrationMetrics(report) {

    validateStructuredResults(report);

    const summary = report.summary;

    const executionErrorCount =
        report.executionErrors.length;

    const ordinaryFailed = report.tests.filter(
        result =>

            result.status === TEST_STATUS.FAILED &&

            result.failure?.propagated !== true
    ).length;

    return {

        total:
            summary.total,

        executed:
            summary.passed + summary.failed,

        passed:
            summary.passed,

        failed:
            summary.failed,

        skipped:
            summary.skipped,

        cancelled:
            summary.cancelled,

        todo:
            summary.todo,

        flaky:
            null,

        ordinaryFailed,

        executionErrorCount
    };
}

// ---------- Determine Integration Suite Status ----------

function determineIntegrationStatus({

    exitCode,

    report,

    executionError = null

} = {}) {

    if (
        executionError ||
        !Number.isInteger(exitCode)
    ) {

        return 'ERROR';
    }

    try {

        validateStructuredResults(report);

    } catch {

        return 'ERROR';
    }

    const summary = report.summary;

    if (

        report.executionErrors.length > 0 ||

        summary.cancelled > 0 ||

        report.tests.some(
            result => result.executionError === true
        )
    ) {

        return 'ERROR';
    }

    if (
        summary.passed + summary.failed === 0
    ) {

        return 'ERROR';
    }

    if (

        exitCode === 0 &&

        summary.success === true &&

        summary.failed === 0
    ) {

        return 'PASSED';
    }

    if (

        exitCode !== 0 &&

        summary.success === false &&

        summary.failed > 0
    ) {

        return 'FAILED';
    }

    return 'ERROR';
}

// ---------- Exports ----------

module.exports = {

    TEST_STATUS,

    COUNT_FIELDS,

    normalizeFilePath,

    serializeFailure,

    isFileExecutionFailure,

    resolveCountCategory,

    normalizeTestEvent,

    calculateTestCounts,

    normalizeNativeSummary,

    buildStructuredResults,

    validateStructuredResults,

    readStructuredResults,

    createIntegrationMetrics,

    determineIntegrationStatus
};