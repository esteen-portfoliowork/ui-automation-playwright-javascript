import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import fixtureModule from './fixtures/official-history-fixture.js';
import official from '../core/official-history.js';
import persistent from '../core/persistent-history.js';
import release from '../core/release-archive.js';
import releaseCatalog from '../core/release-archive-catalog.js';
import { createRequire } from 'node:module';
import { buildHistoricalExecutions, generateHistoricalExecutions } from '../reporting/generate-historical-execution-views.mjs';
import { archiveUrl, validateHistoricalExecutions, selectHistoricalExecutions, historicalChartPoints }
    from '../../../site/assets/js/dashboard/historical-execution-contract.js';
import {
    validIdentity
} from '../../../site/assets/js/dashboard/multi-suite-contract.js';
const require = createRequire(import.meta.url);
// ---------- Structural Publication Validation ----------

const {

    REQUIRED_WEBSITE_FILES,

    requireFile,

    validateHistoricalExecutionDataset

} = require('../reporting/validate-pages-publication.js');
const policy = require('../../config/historical-retention.json');
const releasePolicy = require('../../config/release-archives.json');
const { fixture } = fixtureModule;
const now = '2026-12-17T12:00:00Z';
const ids = ['end-to-end', 'reporting-integration', 'reporting-portal'];
const identity = r => Object.fromEntries(['publicationId','repository','runId','runAttempt','commitSha',
    'executionType','releaseTag'].map(k => [k, r[k]]));
const makeRecord = options => official.buildHistoricalRecord(fixture(options));
function workspace(t) {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'historical-view-'));
    t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
    const output = path.join(rootDir, 'official-reporting-results');
    const stage = path.join(output, 'pages');
    const snapshot = path.join(output, 'publication-history-snapshot');
    const write = (file, data) => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
    };
    const scheduled = makeRecord({ runId: '100', failed: true });
    const archivedRelease = release.buildReleaseArchive(fixture({ release: true, runId: '101' }), releasePolicy);
    const releaseRun = archivedRelease.history;
    const legacy = { ...makeRecord({ runId: '99' }), schemaVersion: '1.0.0' };
    delete legacy.suiteHistory;
    let store = persistent.updateStore({ previous: { runs: [legacy] }, legacy: true, record: scheduled, policy, now }).store;
    store = persistent.updateStore({ previous: store, record: releaseRun, policy, now }).store;
    const releases = [archivedRelease];
    const detailedArchives = { schemaVersion: '1.0.0', entries: [identity(scheduled), identity(releaseRun)] };
    for (const row of [scheduled, releaseRun]) for (const id of ids)
        write(path.join(stage, archiveUrl(row, id)), '<html>Fixture</html>');
    write(path.join(stage, 'reports/history/archive-catalog.json'), detailedArchives);
    write(path.join(snapshot, 'official-history-store.json'), store);
    write(path.join(snapshot, 'release-archives', 'v0.8.0.json'), archivedRelease);
    write(path.join(stage, 'data/release-archives.json'), releaseCatalog.buildReleaseArchiveCatalog({
        archives: releases, repository: scheduled.repository, generatedAt: now
    }));
    return { rootDir, stage, store, releases, detailedArchives, identity: identity(releaseRun), write };
}
test('HEV-001: all retained runs including legacy and releases are projected', t => {
    const data = buildHistoricalExecutions(workspace(t));
    assert.equal(data.executions.length, 3);
    assert.ok(validateHistoricalExecutions(data));
    assert.equal(data.executions.find(r => r.runId === '100').suites[0].status, 'FAILED');
});
test('HEV-002: missing legacy suite and unsupported flaky metric stay null', t => {
    const data = buildHistoricalExecutions(workspace(t));
    const legacy = data.executions.find(r => r.runId === '99');
    assert.equal(legacy.suites[0].available, true);
    assert.equal(legacy.suites[1].metrics, null);
    assert.equal(data.executions.find(r => r.runId === '101').suites[1].metrics.flakyRate, null);
});
test('HEV-003: execution type, suite and release filters apply before chart limit', t => {
    const data = buildHistoricalExecutions(workspace(t));
    const rows = selectHistoricalExecutions(data, { type: 'RELEASE_TAG', release: 'v0.8.0', suiteId: 'reporting-integration' });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].suite.suiteId, 'reporting-integration');
    assert.equal(historicalChartPoints(rows, 'flakyRate')[0].value, null);
    const scheduled = selectHistoricalExecutions(data, { type: 'SCHEDULED' });
    assert.equal(scheduled.length, 2);
    assert.equal(historicalChartPoints(scheduled, 'failureRate', 1).length, 1);
});
test(

    'HEV-004: retained attempt never links to a different published attempt',

    t => {

        const w = workspace(t);

        const row = w.detailedArchives.entries[0];

        const original = { ...row };

        row.runAttempt = '2';

        row.publicationId = original.publicationId.replace(

            /-1$/,

            '-2'

        );

        // Create physical archive files for attempt 2.

        for (const suiteId of ids) {

            w.write(

                path.join(

                    w.stage,

                    archiveUrl(row, suiteId)

                ),

                '<html>Attempt 2 Fixture</html>'

            );
        }

        // Remove the original attempt 1 archive.

        fs.rmSync(

            path.join(

                w.stage,

                'reports/history/run-100-attempt-1'

            ),

            {

                recursive: true,

                force: true

            }
        );

        // Persist the updated archive catalog.

        w.write(

            path.join(

                w.stage,

                'reports/history/archive-catalog.json'

            ),

            w.detailedArchives

        );

        const data = buildHistoricalExecutions(w);

        const retained = data.executions.find(

            r => r.runId === '100'

        );

        assert.ok(retained);

        assert.equal(retained.runAttempt, '1');

        assert.ok(

            retained.suites.every(

                suite => suite.reportUrl === null

            )
        );
    }
);
test('HEV-005: exact archived links are exposed, pruned reports are unavailable', t => {
    const data = buildHistoricalExecutions(workspace(t));
    assert.equal(data.executions.find(r => r.runId === '100').suites[0].reportUrl,
        'reports/history/run-100-attempt-1/end-to-end/index.html');
    assert.equal(data.executions.find(r => r.runId === '99').suites[0].reportUrl, null);
});
test('HEV-006: missing archive file fails generation', t => {
    const w = workspace(t);
    fs.rmSync(path.join(w.stage, 'reports/history/run-100-attempt-1/end-to-end/index.html'));
    assert.throws(() => buildHistoricalExecutions(w));
});
test('HEV-007: corrupted store checksum fails generation', t => {
    const w = workspace(t);
    w.store.sha256 = 'bad';
    assert.throws(() => buildHistoricalExecutions(w), /checksum/i);
});
test(

    'HEV-008: cross-repository and forged archive identities are rejected',

    async t => {

        // ---------- Forged Commit Identity ----------

        await t.test(

            'Forged commit SHA is rejected',

            subtest => {

                const w = workspace(subtest);

                w.detailedArchives.entries[0].commitSha =
                    'b'.repeat(40);

                assert.throws(

                    () => buildHistoricalExecutions(w),

                    /identity mismatch/i

                );
            }
        );

        // ---------- Cross-Repository Identity ----------

        await t.test(

            'Cross-repository archive is rejected',

            subtest => {

                const w = workspace(subtest);

                const entry =
                    w.detailedArchives.entries[0];

                // Preserve the original trusted repository.

                const trustedRepository =
                    w.identity.repository;

                // Simulate an archive from another repository.

                entry.repository =
                    'unauthorized-repository/foreign-project';

                // Maintain a structurally valid publication identity.

                entry.publicationId =
                    `foreign-project-${entry.runId}-${entry.runAttempt}`;

                // Confirm that the archive belongs to another repository.

                assert.notEqual(

                    entry.repository,

                    trustedRepository

                );

                assert.equal(

                    validIdentity(entry),

                    true,

                    'Foreign archive fixture must have a structurally valid identity.'

                );

                // Reject the foreign archive even though its
                // publication identity is structurally consistent.

                assert.throws(

                    () => buildHistoricalExecutions(w),

                    {
                        name: 'AssertionError',
                        code: 'ERR_ASSERTION',
                        message: 'Invalid detailed archive identity.'
                    }

                );
            }
        );
    }
);
test(

    'HEV-009: unsafe report URL and fabricated flaky result are invalid',

    async t => {

        await t.test(

            'Unsafe archive URL is rejected',

            subtest => {

                const data =
                    buildHistoricalExecutions(

                        workspace(subtest)

                    );

                data.executions[0].suites[0].reportUrl =
                    'javascript:alert(1)';

                assert.equal(

                    validateHistoricalExecutions(data),

                    false

                );
            }
        );

        await t.test(

            'Fabricated Node.js flaky metrics are rejected',

            subtest => {

                const data =
                    buildHistoricalExecutions(

                        workspace(subtest)

                    );

                const nodeSuite = data.executions

                    .find(r => r.runId === '101')

                    .suites

                    .find(

                        suite =>
                            suite.suiteId === 'reporting-integration'

                    );

                assert.ok(nodeSuite);

                nodeSuite.metrics.flaky = 0;

                nodeSuite.metrics.flakyRate = 0;

                assert.equal(

                    validateHistoricalExecutions(data),

                    false

                );
            }
        );
    }
);
test(

    'HEV-010: check mode rejects tampered staged JSON without modifying it',

    t => {

        const w = workspace(t);

        const datasetPath = path.join(

            w.stage,

            'data/historical-executions.json'

        );

        // Generate the historical dataset.

        const data = generateHistoricalExecutions(w);

        const original = fs.readFileSync(datasetPath);

        // ---------- Valid Dataset Verification ----------

        assert.deepEqual(

            generateHistoricalExecutions({

                ...w,

                check: true

            }),

            data

        );

        assert.deepEqual(

            fs.readFileSync(datasetPath),

            original,

            'Successful verification must not modify the staged dataset.'

        );

        // ---------- Tampered Dataset Verification ----------

        data.executions.pop();

        w.write(datasetPath, data);

        const tampered = fs.readFileSync(datasetPath);

        assert.throws(

            () => generateHistoricalExecutions({

                ...w,

                check: true

            }),

            /differs from retained evidence/

        );

        assert.deepEqual(

            fs.readFileSync(datasetPath),

            tampered,

            'Failed verification must not silently repair the staged dataset.'

        );
    }
);
test(

    'HEV-011: missing detailed archive catalog produces unavailable report links',

    t => {

        const w = workspace(t);

        fs.rmSync(

            path.join(

                w.stage,

                'reports/history/archive-catalog.json'

            )
        );

        const data = generateHistoricalExecutions(w);

        assert.ok(data.executions.length > 0);

        assert.ok(

            data.executions.every(

                record => record.suites.every(

                    suite => suite.reportUrl === null

                )
            )
        );
    }
);
test('HEV-012: zero metric is not unavailable; null stays null', t => {
    const data = buildHistoricalExecutions(workspace(t));
    const rows = selectHistoricalExecutions(data, { suiteId: 'reporting-integration' });
    assert.ok(historicalChartPoints(rows, 'failureRate').some(p => p.value === 0));
    assert.ok(historicalChartPoints(rows, 'failureRate').some(p => p.value === null));
});
test('HEV-013: release archive corruption is rejected', t => {
    const w = workspace(t);
    w.releases[0].checksum = 'bad';
    assert.throws(() => buildHistoricalExecutions(w), /checksum/i);
});
test('HEV-014: current run identity cannot be replaced by an unrelated run', t => {
    const w = workspace(t);
    w.identity = { ...w.identity, runId: '404', publicationId: 'repo-404-1' };
    assert.throws(() => buildHistoricalExecutions(w), /current official run missing/i);
});
test(

    'HEV-015: malformed historical metric counts are rejected by the frontend',

    async t => {

        const invalidCounts = [

            {

                name: 'Negative count',

                value: -1

            },

            {

                name: 'Fractional count',

                value: 1.5

            },

            {

                name: 'String count',

                value: '10'

            }

        ];

        for (const invalid of invalidCounts) {

            await t.test(

                invalid.name,

                subtest => {

                    const data =
                        buildHistoricalExecutions(

                            workspace(subtest)

                        );

                    const suite = data.executions

                        .find(r => r.runId === '101')

                        .suites

                        .find(

                            entry =>
                                entry.suiteId === 'end-to-end'

                        );

                    assert.ok(suite);

                    suite.metrics.total = invalid.value;

                    assert.equal(

                        validateHistoricalExecutions(data),

                        false

                    );
                }
            );
        }
    }
);

// ==========================================
// Historical Publication Structural Validation
// ==========================================

test(

    'HEV-016: historical reporting files are mandatory publication files',

    () => {

        const requiredFiles = [

            'assets/js/dashboard/historical-execution-contract.js',

            'assets/js/dashboard/historical-execution-views.js',

            'data/historical-executions.json'

        ];

        for (const file of requiredFiles) {

            assert.ok(

                REQUIRED_WEBSITE_FILES.includes(file),

                `Required publication file is not registered: ${file}`

            );
        }
    }
);

test(

    'HEV-017: structural validation rejects a missing historical dataset',

    t => {

        const w = workspace(t);

        const datasetPath = path.join(

            w.stage,

            'data/historical-executions.json'

        );

        fs.rmSync(

            datasetPath,

            { force: true }

        );

        assert.throws(

            () => validateHistoricalExecutionDataset(w.stage),

            /Required publication file missing/

        );
    }
);

test(

    'HEV-018: structural validation rejects an empty historical dataset file',

    t => {

        const w = workspace(t);

        w.write(

            path.join(

                w.stage,

                'data/historical-executions.json'

            ),

            ''

        );

        assert.throws(

            () => validateHistoricalExecutionDataset(w.stage),

            /Invalid publication file/

        );
    }
);

test(

    'HEV-019: structural validation rejects malformed historical JSON',

    t => {

        const w = workspace(t);

        w.write(

            path.join(

                w.stage,

                'data/historical-executions.json'

            ),

            '{ invalid json'

        );

        assert.throws(

            () => validateHistoricalExecutionDataset(w.stage),

            SyntaxError

        );
    }
);

test(

    'HEV-020: structural validation accepts a valid empty historical dataset',

    t => {

        const w = workspace(t);

        const dataset = {

            schemaVersion: '1.0.0',

            available: false,

            execution: null,

            historyUpdatedAt: null,

            executions: []

        };

        w.write(

            path.join(

                w.stage,

                'data/historical-executions.json'

            ),

            dataset

        );

        assert.deepEqual(

            validateHistoricalExecutionDataset(w.stage),

            dataset

        );
    }
);

test(

    'HEV-021: generated historical dataset passes structural publication validation',

    t => {

        const w = workspace(t);

        const generated = generateHistoricalExecutions(w);

        const validated =
            validateHistoricalExecutionDataset(w.stage);

        assert.deepEqual(

            validated,

            generated

        );

        assert.equal(

            validated.executions.length,

            3

        );
    }
);

test(

    'HEV-022: structural validation rejects invalid historical dataset structures',

    async t => {

        const valid = {

            schemaVersion: '1.0.0',

            available: false,

            execution: null,

            historyUpdatedAt: null,

            executions: []

        };

        const invalidDatasets = [

            {

                name: 'Null dataset',

                value: null

            },

            {

                name: 'Array dataset',

                value: []

            },

            {

                name: 'Unsupported schema version',

                value: {

                    ...valid,

                    schemaVersion: '9.0.0'

                }

            },

            {

                name: 'Invalid availability flag',

                value: {

                    ...valid,

                    available: 'false'

                }

            },

            {

                name: 'Invalid execution collection',

                value: {

                    ...valid,

                    executions: {}

                }

            },

            {

                name: 'Unavailable dataset contains executions',

                value: {

                    ...valid,

                    executions: [

                        { runId: '100' }

                    ]

                }

            }

        ];

        for (const invalid of invalidDatasets) {

            await t.test(

                invalid.name,

                subtest => {

                    const w = workspace(subtest);

                    w.write(

                        path.join(

                            w.stage,

                            'data/historical-executions.json'

                        ),

                        invalid.value

                    );

                    assert.throws(

                        () => validateHistoricalExecutionDataset(w.stage),

                        /Invalid historical execution publication dataset|Unavailable historical dataset/

                    );
                }
            );
        }
    }
);

test(

    'HEV-023: missing historical frontend publication files are rejected',

    t => {

        const w = workspace(t);

        const files = [

            'assets/js/dashboard/historical-execution-contract.js',

            'assets/js/dashboard/historical-execution-views.js'

        ];

        for (const file of files) {

            assert.throws(

                () => requireFile(w.stage, file),

                /Required publication file missing/

            );

            w.write(

                path.join(w.stage, file),

                'export {};'

            );

            assert.equal(

                requireFile(w.stage, file),

                path.join(w.stage, file)

            );
        }
    }
);

test(

    'HEV-024: structural validation rejects symbolic historical datasets',

    t => {

        const w = workspace(t);

        const datasetPath = path.join(

            w.stage,

            'data/historical-executions.json'

        );

        const targetPath = path.join(

            w.rootDir,

            'external-history.json'

        );

        w.write(

            targetPath,

            {

                schemaVersion: '1.0.0',

                available: false,

                executions: []

            }
        );

        fs.mkdirSync(

            path.dirname(datasetPath),

            { recursive: true }

        );

        try {

            fs.symlinkSync(

                targetPath,

                datasetPath,

                'file'

            );

        } catch (error) {

            if (

                process.platform === 'win32' &&

                ['EPERM', 'EACCES'].includes(error.code)

            ) {

                t.skip(

                    'Symbolic link creation requires additional Windows permissions.'

                );

                return;
            }

            throw error;
        }

        assert.throws(

            () => validateHistoricalExecutionDataset(w.stage),

            /Invalid publication file/

        );
    }
);