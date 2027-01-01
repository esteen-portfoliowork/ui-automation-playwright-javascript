// Individual Node.js Test Results Extractor

const {
    createIndividualTestResult
} = require('./individual-test-results');

// ---------- Supported Node.js Statuses ----------

const NODE_STATUS_MAP = Object.freeze({
    passed: 'PASSED',
    failed: 'FAILED',
    skipped: 'SKIPPED',
    cancelled: 'CANCELLED',
    todo: 'TODO'
});

// ---------- Resolve Node.js Status ----------

function resolveNodeStatus(status) {

    if (typeof status !== 'string') {

        throw new Error(
            'Node.js test status is required.'
        );
    }

    const normalizedStatus =
        status.toLowerCase();

    if (
        !Object.hasOwn(
            NODE_STATUS_MAP,
            normalizedStatus
        )
    ) {

        throw new Error(
            `Unsupported Node.js test status: ${status}`
        );
    }

    return NODE_STATUS_MAP[normalizedStatus];
}

// ---------- Extract Individual Node.js Tests ----------

function extractNodeTests(records) {

    if (!Array.isArray(records)) {

        throw new Error(
            'Invalid Node.js individual test records.'
        );
    }

    return records.map(record => {

        // ---------- Validate Individual Record ----------

        if (

            !record ||

            typeof record !== 'object' ||

            Array.isArray(record)
        ) {

            throw new Error(
                'Invalid Node.js test record.'
            );
        }

        // ---------- Reject Execution Errors ----------

        if (

            record.executionError === true ||

            record.kind === 'FILE_EXECUTION'
        ) {

            throw new Error(
                'Node.js execution error records cannot be published.'
            );
        }

        // ---------- Validate Test Name ----------

        if (

            typeof record.name !== 'string' ||

            !record.name.trim()
        ) {

            throw new Error(
                'Node.js test name is required.'
            );
        }

        // ---------- Normalize Individual Result ----------

        return createIndividualTestResult({

            title:
                record.name,

            status:
                resolveNodeStatus(
                    record.status
                ),

            durationMs:
                record.durationMs
        });
    });
}

// ---------- Exports ----------

module.exports = {

    resolveNodeStatus,

    extractNodeTests
};