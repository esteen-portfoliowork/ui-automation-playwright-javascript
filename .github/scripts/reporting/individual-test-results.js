const fs = require('node:fs');
const path = require('node:path');

// ---------- Supported Suites ----------

const SUPPORTED_SUITES = Object.freeze({
    'end-to-end': 'PLAYWRIGHT',
    'reporting-integration': 'NODE_TEST',
    'reporting-portal': 'PLAYWRIGHT'
});

// ---------- Supported Test Statuses ----------

const SUPPORTED_STATUSES = new Set([
    'PASSED',
    'FAILED',
    'FLAKY',
    'SKIPPED',
    'CANCELLED',
    'TODO'
]);

// ---------- Test Case ID Extraction ----------

function extractTestCaseIds(title) {
    if (typeof title !== 'string') {
        return [];
    }

    const matches = title.matchAll(
        /(?:^|\s)([A-Z][A-Z0-9]{1,11}-\d{3,6})(?=$|[\s:-])/g
    );

    return [
        ...new Set(
            Array.from(matches, match => match[1])
        )
    ];
}

// ---------- Duration Normalization ----------

function normalizeDuration(durationMs) {
    if (
        typeof durationMs !== 'number' ||
        !Number.isFinite(durationMs) ||
        durationMs < 0
    ) {
        return null;
    }

    return Math.round(durationMs);
}

// ---------- Individual Test Result ----------

function createIndividualTestResult({
    title,
    status,
    durationMs
}) {
    if (!SUPPORTED_STATUSES.has(status)) {
        throw new Error(
            `Unsupported individual test status: ${status}`
        );
    }

    const testCaseIds = extractTestCaseIds(title);

    return {
        testCaseId: testCaseIds[0] || null,
        testCaseIds,
        status,
        durationMs: normalizeDuration(durationMs)
    };
}

// ---------- Execution Identity Validation ----------

function validateExecutionIdentity(identity) {
    if (
        !identity ||
        typeof identity !== 'object' ||
        Array.isArray(identity)
    ) {
        throw new Error(
            'Individual test result identity is required.'
        );
    }

    const requiredFields = [
        'publicationId',
        'repository',
        'runId',
        'runAttempt',
        'commitSha',
        'executionType'
    ];

    for (const field of requiredFields) {
        if (
            typeof identity[field] !== 'string' ||
            identity[field].trim() === ''
        ) {
            throw new Error(
                `Invalid execution identity field: ${field}`
            );
        }
    }

    if (!/^[a-f0-9]{40}$/i.test(identity.commitSha)) {
        throw new Error('Invalid execution commit SHA.');
    }

    if (
        !/^[1-9]\d*$/.test(identity.runId) ||
        !/^[1-9]\d*$/.test(identity.runAttempt)
    ) {
        throw new Error('Invalid workflow run identity.');
    }

    if (
        !['SCHEDULED', 'RELEASE_TAG'].includes(
            identity.executionType
        )
    ) {
        throw new Error(
            'Unsupported official execution type.'
        );
    }

    if (
        identity.executionType === 'RELEASE_TAG' &&
        !/^v\d+\.\d+\.\d+$/.test(identity.releaseTag || '')
    ) {
        throw new Error('Invalid official release tag.');
    }

    return {
        publicationId: identity.publicationId,
        repository: identity.repository,
        runId: identity.runId,
        runAttempt: identity.runAttempt,
        commitSha: identity.commitSha,
        executionType: identity.executionType,
        releaseTag: identity.releaseTag ?? null
    };
}

// ---------- Individual Test Validation ----------

function validateIndividualTest(test, runner) {
    if (
        !test ||
        typeof test !== 'object' ||
        Array.isArray(test)
    ) {
        throw new Error('Invalid individual test result.');
    }

    if (!SUPPORTED_STATUSES.has(test.status)) {
        throw new Error(
            'Invalid individual test result status.'
        );
    }

    if (
        runner === 'PLAYWRIGHT' &&
        ['CANCELLED', 'TODO'].includes(test.status)
    ) {
        throw new Error(
            'Unsupported Playwright test status.'
        );
    }

    if (
        runner === 'NODE_TEST' &&
        test.status === 'FLAKY'
    ) {
        throw new Error(
            'Unsupported Node.js test status.'
        );
    }

    if (
        !Array.isArray(test.testCaseIds) ||
        test.testCaseIds.some(
            id =>
                typeof id !== 'string' ||
                !/^[A-Z][A-Z0-9]{1,11}-\d{3,6}$/.test(id)
        )
    ) {
        throw new Error('Invalid associated test case IDs.');
    }

    if (
        new Set(test.testCaseIds).size !==
        test.testCaseIds.length
    ) {
        throw new Error('Duplicate associated test case IDs.');
    }

    if (
        test.testCaseId !==
        (test.testCaseIds[0] || null)
    ) {
        throw new Error('Invalid primary test case ID.');
    }

    if (
        test.durationMs !== null &&
        (
            !Number.isInteger(test.durationMs) ||
            test.durationMs < 0
        )
    ) {
        throw new Error('Invalid test duration.');
    }

    return {
        testCaseId: test.testCaseId,
        testCaseIds: [...test.testCaseIds],
        status: test.status,
        durationMs: test.durationMs
    };
}

// ---------- Build Individual Test Results ----------

function buildIndividualTestResults({
    suiteId,
    runner,
    identity,
    tests
}) {
    if (
        !Object.hasOwn(SUPPORTED_SUITES, suiteId) ||
        SUPPORTED_SUITES[suiteId] !== runner
    ) {
        throw new Error(
            `Invalid suite or runner: ${suiteId}`
        );
    }

    if (!Array.isArray(tests)) {
        throw new Error(
            'Individual test results must be an array.'
        );
    }

    return {
        schemaVersion: '1.0.0',
        suiteId,
        runner,
        identity: validateExecutionIdentity(identity),
        tests: tests.map(
            test => validateIndividualTest(test, runner)
        )
    };
}

// ---------- Write Individual Test Results ----------

function writeIndividualTestResults({
    suiteDirectory,
    suiteId,
    runner,
    identity,
    tests
}) {
    const report = buildIndividualTestResults({
        suiteId,
        runner,
        identity,
        tests
    });

    fs.mkdirSync(suiteDirectory, {
        recursive: true
    });

    const outputPath = path.join(
        suiteDirectory,
        'individual-test-results.json'
    );

    fs.writeFileSync(
        outputPath,
        JSON.stringify(report, null, 4) + '\n',
        'utf8'
    );

    console.log(
        `Individual test results generated: ${outputPath}`
    );

    return report;
}

// ---------- Exports ----------

module.exports = {
    SUPPORTED_SUITES,
    extractTestCaseIds,
    normalizeDuration,
    createIndividualTestResult,
    validateExecutionIdentity,
    validateIndividualTest,
    buildIndividualTestResults,
    writeIndividualTestResults
};