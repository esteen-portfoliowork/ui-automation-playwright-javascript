// Frontend Dashboard Contract Regression Tests

// ---------- Imports ----------

import test from 'node:test';
import assert from 'node:assert/strict';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
    spawnSync
} from 'node:child_process';

import {
    createRequire
} from 'node:module';

import {
    fileURLToPath
} from 'node:url';

import {
    validateDashboardData
} from '../../../site/assets/js/dashboard/dashboard-validation.js';

import {
    readDashboardDataset,
    evaluateFrontendContract,
    validateFrontendContract
} from '../validation/validate-frontend-contract.mjs';

// ---------- Repository Paths ----------

const CURRENT_DIRECTORY = path.dirname(
    fileURLToPath(import.meta.url)
);

const ROOT_DIR = path.resolve(
    CURRENT_DIRECTORY,
    '../../..'
);

const require = createRequire(
    import.meta.url
);

// ---------- Test Helpers ----------

function createWorkspace(t) {

    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'frontend-contract-'
        )
    );

    t.after(() => {

        fs.rmSync(
            workspace,
            {
                recursive: true,
                force: true
            }
        );
    });

    return workspace;
}

function createDataset(
    workspace,
    content
) {

    const dashboardPath = path.join(
        workspace,
        'dashboard.json'
    );

    fs.writeFileSync(
        dashboardPath,
        content,
        'utf8'
    );

    return dashboardPath;
}

function executeCli(dashboardPath) {

    const env = {
        ...process.env
    };

    delete env.NODE_TEST_CONTEXT;

    return spawnSync(
        process.execPath,
        [
            path.join(
                ROOT_DIR,
                '.github/scripts/validation/validate-frontend-contract.mjs'
            ),
            dashboardPath
        ],
        {
            cwd: ROOT_DIR,
            encoding: 'utf8',
            env,
            windowsHide: true,
            timeout: 15000
        }
    );
}

// ---------- Module Loading ----------

test('FCT-001: imports actual frontend validator', () => {

    assert.equal(
        typeof validateDashboardData,
        'function'
    );
});

test('FCT-002: frontend package declares ES module scope', () => {

    const configuration = JSON.parse(
        fs.readFileSync(
            path.join(
                ROOT_DIR,
                'site/assets/js/package.json'
            ),
            'utf8'
        )
    );

    assert.equal(
        configuration.type,
        'module'
    );
});

test('FCT-003: CommonJS reporting utilities remain compatible', () => {

    const metrics = require(
        '../core/metrics.js'
    );

    assert.equal(
        typeof metrics.calculateMetrics,
        'function'
    );
});

// ---------- Successful Contract ----------

test('FCT-004: accepts valid contract without warnings', () => {

    const result = evaluateFrontendContract(
        {},
        {
            validator: () => ({
                valid: true,
                errors: [],
                warnings: []
            })
        }
    );

    assert.equal(result.success, true);
    assert.equal(result.status, 'PASSED');
});

// ---------- Invalid Contract ----------

test('FCT-005: rejects invalid contract', () => {

    const result = evaluateFrontendContract(
        {},
        {
            validator: () => ({
                valid: false,
                errors: ['Invalid dashboard'],
                warnings: []
            })
        }
    );

    assert.equal(result.success, false);
    assert.equal(result.status, 'FAILED');
});

// ---------- Validation Errors ----------

test('FCT-006: rejects contract containing errors', () => {

    const result = evaluateFrontendContract(
        {},
        {
            validator: () => ({
                valid: true,
                errors: ['Invalid execution metrics'],
                warnings: []
            })
        }
    );

    assert.equal(result.success, false);
    assert.equal(result.summary.errors, 1);
});

// ---------- Strict Warning Policy ----------

test('FCT-007: rejects warnings under strict validation', () => {

    const result = evaluateFrontendContract(
        {},
        {
            strictWarnings: true,

            validator: () => ({
                valid: true,
                errors: [],
                warnings: ['Historical data unavailable']
            })
        }
    );

    assert.equal(result.success, false);
    assert.equal(result.summary.warnings, 1);
});

// ---------- Invalid Validator Result ----------

test('FCT-008: rejects invalid validator result structure', () => {

    assert.throws(
        () => evaluateFrontendContract(
            {},
            {
                validator: () => ({
                    valid: true
                })
            }
        ),
        /invalid result structure/
    );
});

// ---------- Missing Dataset ----------

test('FCT-009: rejects missing dashboard dataset', t => {

    const workspace = createWorkspace(t);

    assert.throws(
        () => readDashboardDataset(
            path.join(
                workspace,
                'missing.json'
            )
        ),
        /dataset was not found/
    );
});

// ---------- Malformed JSON ----------

test('FCT-010: rejects malformed dashboard JSON', t => {

    const workspace = createWorkspace(t);

    const dashboardPath = createDataset(
        workspace,
        '{"metrics":}'
    );

    assert.throws(
        () => readDashboardDataset(
            dashboardPath
        ),
        /Invalid dashboard JSON/
    );
});

// ---------- Invalid Dashboard Object ----------

test('FCT-011: rejects dashboard arrays and null values', t => {

    const workspace = createWorkspace(t);

    for (const content of [
        '[]',
        'null',
        '123',
        '"dashboard"'
    ]) {

        const dashboardPath = createDataset(
            workspace,
            content
        );

        assert.throws(
            () => readDashboardDataset(
                dashboardPath
            ),
            /JSON object/
        );
    }
});

// ---------- Valid JSON ----------

test('FCT-012: reads a valid dashboard JSON object', t => {

    const workspace = createWorkspace(t);

    const dashboardPath = createDataset(
        workspace,
        JSON.stringify({
            execution: {
                runId: '12345'
            }
        })
    );

    const result = readDashboardDataset(
        dashboardPath
    );

    assert.equal(
        result.execution.runId,
        '12345'
    );
});

// ---------- Actual Frontend Contract ----------

test('FCT-013: actual frontend validator rejects an empty dashboard', t => {

    const workspace = createWorkspace(t);

    const dashboardPath = createDataset(
        workspace,
        '{}'
    );

    const result = validateFrontendContract({
        dashboardPath,
        strictWarnings: true
    });

    assert.equal(result.success, false);
    assert.equal(result.status, 'FAILED');
});

// ---------- Missing Dataset CLI ----------

test('FCT-014: CLI returns non-zero for missing dashboard', t => {

    const workspace = createWorkspace(t);

    const result = executeCli(
        path.join(
            workspace,
            'missing.json'
        )
    );

    assert.equal(
        result.error,
        undefined
    );

    assert.equal(
        result.status,
        1
    );

    assert.match(
        result.stderr,
        /dataset was not found/
    );
});

// ---------- Malformed Dataset CLI ----------

test('FCT-015: CLI returns non-zero for malformed JSON', t => {

    const workspace = createWorkspace(t);

    const dashboardPath = createDataset(
        workspace,
        '{"invalid":}'
    );

    const result = executeCli(
        dashboardPath
    );

    assert.equal(
        result.error,
        undefined
    );

    assert.equal(
        result.status,
        1
    );

    assert.match(
        result.stderr,
        /Invalid dashboard JSON/
    );
});