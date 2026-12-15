// Real Node.js Custom Reporter Regression Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    spawnSync

} = require('node:child_process');

const {

    readStructuredResults,

    determineIntegrationStatus

} = require(
    '../core/reporting-integration-results'
);

const REPORTER = path.resolve(

    __dirname,

    '../reporters/node-test-json-reporter.cjs'
);

// ---------- Execute Disposable Fixture ----------

function executeFixture(
    t,
    sources
) {

    const workspace = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'node-json-reporter-'
        )
    );

    t.after(() => {

        fs.rmSync(workspace, {

            recursive: true,

            force: true
        });
    });

    const files = Object.entries(
        sources
    ).map(([name, source]) => {

        const file = path.join(

            workspace,

            name
        );

        fs.writeFileSync(

            file,

            source,

            'utf8'
        );

        return file;
    });

    const tapFile = path.join(

        workspace,

        'results.tap'
    );

    const jsonFile = path.join(

        workspace,

        'results.json'
    );

    const env = {

        ...process.env
    };

    delete env.NODE_TEST_CONTEXT;

    const execution = spawnSync(

        process.execPath,

        [

            '--test',

            '--test-concurrency=1',

            '--test-reporter=tap',

            `--test-reporter-destination=${tapFile}`,

            `--test-reporter=${REPORTER}`,

            `--test-reporter-destination=${jsonFile}`,

            ...files
        ],

        {

            cwd: workspace,

            env,

            encoding: 'utf8',

            timeout: 30000,

            windowsHide: true
        }
    );

    if (execution.error) {

        throw execution.error;
    }

    assert.equal(

        fs.existsSync(jsonFile),

        true,

        execution.stderr
    );

    const report =
        readStructuredResults(jsonFile);

    return {

        execution,

        report,

        tapFile,

        jsonFile
    };
}

// ---------- Real Passing Test ----------

test('NJR-001: produces TAP and JSON in one execution', t => {

    const result = executeFixture(t, {

        'example.test.cjs': `

            const test = require('node:test');

            test('Real passing test', () => {});

        `
    });

    assert.equal(result.execution.status, 0);

    assert.equal(result.report.summary.total, 1);

    assert.equal(result.report.summary.passed, 1);

    assert.equal(result.report.tests.length, 1);

    assert.equal(

        fs.existsSync(result.tapFile),

        true
    );
});

// ---------- Real Assertion Failure ----------

test('NJR-002: captures a real assertion failure', t => {

    const result = executeFixture(t, {

        'example.test.cjs': `

            const test = require('node:test');

            const assert = require('node:assert/strict');

            test('Real failed assertion', () => {

                assert.equal(1, 2);
            });

        `
    });

    assert.notEqual(result.execution.status, 0);

    assert.equal(result.report.summary.failed, 1);

    assert.equal(result.report.executionErrors.length, 0);

    assert.equal(

        determineIntegrationStatus({

            exitCode: result.execution.status,

            report: result.report
        }),

        'FAILED'
    );
});

// ---------- Real Skipped and TODO Tests ----------

test('NJR-003: preserves skipped and TODO test counts', t => {

    const result = executeFixture(t, {

        'example.test.cjs': `

            const test = require('node:test');

            test('Passed', () => {});

            test('Skipped', { skip: true }, () => {});

            test('TODO', { todo: true }, () => {});

        `
    });

    assert.equal(result.report.summary.total, 3);

    assert.equal(result.report.summary.passed, 1);

    assert.equal(result.report.summary.skipped, 1);

    assert.equal(result.report.summary.todo, 1);
});

// ---------- Real Nested Tests ----------

test('NJR-004: nested tests are not counted twice', t => {

    const result = executeFixture(t, {

        'example.test.cjs': `

            const test = require('node:test');

            test('Parent', async t => {

                await t.test('Child A', () => {});

                await t.test('Child B', () => {});
            });

        `
    });

    assert.equal(result.report.summary.total, 3);

    assert.equal(result.report.tests.length, 3);

    assert.equal(result.report.validation.valid, true);
});

// ---------- Real Describe Suite ----------

test('NJR-005: structural suites are excluded from counts', t => {

    const result = executeFixture(t, {

        'example.test.cjs': `

            const { describe, it } = require('node:test');

            describe('Structural group', () => {

                it('Test A', () => {});

                it('Test B', () => {});
            });

        `
    });

    assert.equal(result.report.summary.total, 2);

    assert.equal(result.report.tests.length, 2);

    assert.equal(result.report.summary.suites, 1);
});

// ---------- Multiple Test Files ----------

test('NJR-006: multiple test-file summaries are not added together', t => {

    const result = executeFixture(t, {

        'first.test.cjs': `

            const test = require('node:test');

            test('First file test', () => {});

        `,

        'second.test.cjs': `

            const test = require('node:test');

            test('Second file test', () => {});

        `
    });

    assert.equal(result.report.summary.total, 2);

    assert.equal(result.report.tests.length, 2);
});

// ---------- File Loading Failure ----------

test('NJR-007: distinguishes a file-loading failure', t => {

    const result = executeFixture(t, {

        'broken.test.cjs': `

            throw new Error('Unable to load fixture');

        `
    });

    assert.notEqual(result.execution.status, 0);

    assert.ok(

        result.report.executionErrors.length > 0
    );

    assert.equal(

        determineIntegrationStatus({

            exitCode: result.execution.status,

            report: result.report
        }),

        'ERROR'
    );
});

// ---------- Real Test Timeout ----------

test('NJR-008: timeout is an execution error', t => {

    const result = executeFixture(t, {

        'timeout.test.cjs': `

            const test = require('node:test');

            test(

                'Timeout example',

                { timeout: 20 },

                async () => {

                    await new Promise(

                        resolve =>
                            setTimeout(resolve, 200)
                    );
                }
            );

        `
    });

    assert.notEqual(result.execution.status, 0);

    assert.ok(

        result.report.executionErrors.length > 0
    );

    assert.equal(

        determineIntegrationStatus({

            exitCode: result.execution.status,

            report: result.report
        }),

        'ERROR'
    );
});

// ---------- Duplicate Name Protection ----------

test('NJR-009: distinct tests may have the same name', t => {

    const result = executeFixture(t, {

        'first.test.cjs': `

            const test = require('node:test');

            test('Same name', () => {});

        `,

        'second.test.cjs': `

            const test = require('node:test');

            test('Same name', () => {});

        `
    });

    assert.equal(result.report.tests.length, 2);

    assert.notEqual(

        result.report.tests[0].id,

        result.report.tests[1].id
    );
});

// ---------- additional execution error regression coverage ----------

test('NJR-010: failed child identifies propagated parent failure', t => {

    const result = executeFixture(t, {

        'nested-failure.test.cjs': `

            const test = require('node:test');

            const assert = require('node:assert/strict');

            test('Parent', async t => {

                await t.test('Child', () => {

                    assert.equal(1, 2);
                });
            });

        `
    });

    assert.equal(result.report.summary.total, 2);

    assert.equal(result.report.summary.failed, 2);

    assert.ok(

        result.report.tests.some(

            item =>

                item.failure?.propagated === true
        )
    );
});

test('NJR-011: malformed test source produces an execution error', t => {

    const result = executeFixture(t, {

        'syntax-error.test.cjs': `

            const = invalid;

        `
    });

    assert.notEqual(result.execution.status, 0);

    assert.ok(

        result.report.executionErrors.length > 0
    );

    assert.equal(

        determineIntegrationStatus({

            exitCode: result.execution.status,

            report: result.report
        }),

        'ERROR'
    );
});