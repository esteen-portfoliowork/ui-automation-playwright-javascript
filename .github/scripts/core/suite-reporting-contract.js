// Shared, versioned summary contract for official QA suite reports.

const assert = require('node:assert/strict');

const {
    createPublicationIdentity,
    SUITE_IDS,
    SUITE_STATUS
} = require('./suite-execution');

const SCHEMA_VERSION = '1.0.0';

const BASE_COUNTS = [
    'total',
    'executed',
    'passed',
    'failed',
    'skipped'
];

const METRIC_KEYS = [
    ...BASE_COUNTS,
    'flaky',
    'cancelled',
    'todo',
    'ordinaryFailed',
    'executionErrorCount',
    'passRate',
    'failureRate',
    'flakyRate',
    'skippedRate'
];