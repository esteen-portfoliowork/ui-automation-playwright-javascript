// Release Archive Regression Tests

const test = require('node:test');

const assert = require('node:assert/strict');

const {

    fixture

} = require('./fixtures/official-history-fixture');

const {

    validateArchivePolicy,

    getArchiveFilename,

    calculateArchiveChecksum,

    validateReleaseArchive,

    buildReleaseArchive,

    resolveArchiveUpdate

} = require('../core/release-archive');

const {

    buildReleaseArchiveCatalog

} = require('../core/release-archive-catalog');

const policy = require(
    '../../config/release-archives.json'
);

// ---------- Release Fixture ----------

function releaseArchive(options = {}) {

    return buildReleaseArchive(

        fixture({

            ...options,

            release: true
        }),

        policy
    );
}

// ---------- Archive Catalog Fixture ----------

function catalog(archives = []) {

    return buildReleaseArchiveCatalog({

        archives,

        repository: 'owner/repo',

        generatedAt: '2026-12-17T12:00:00Z'
    });
}

// ---------- Recalculate Integrity Checksum ----------

function resign(archive) {

    archive.checksum =

        calculateArchiveChecksum(archive);

    return archive;
}

// ==================================================
// Archive Policy and Eligibility
// ==================================================

test('RAR-001 validates release archive policy', () => {

    assert.doesNotThrow(

        () => validateArchivePolicy(policy)
    );
});

test('RAR-002 creates eligible release archive', () => {

    const archive = releaseArchive();

    assert.equal(

        archive.releaseTag,

        'v0.8.0'
    );

    assert.equal(

        archive.executionType,

        'RELEASE_TAG'
    );

    assert.equal(

        archive.retentionPolicy,

        'INDEFINITE'
    );

    assert.equal(

        validateReleaseArchive(archive),

        true
    );
});

test('RAR-003 scheduled execution creates no archive', () => {

    const archive = buildReleaseArchive(

        fixture(),

        policy
    );

    assert.equal(archive, null);
});

test('RAR-004 rejects manual execution', () => {

    const input = fixture({ release: true });

    input.env.GITHUB_EVENT_NAME =

        'workflow_dispatch';

    assert.throws(

        () => buildReleaseArchive(input, policy)
    );
});

test('RAR-005 rejects pull request execution', () => {

    const input = fixture({ release: true });

    input.env.GITHUB_EVENT_NAME =

        'pull_request';

    assert.throws(

        () => buildReleaseArchive(input, policy)
    );
});

test('RAR-006 rejects incomplete execution', () => {

    const input = fixture({ release: true });

    input.manifest.complete = false;

    assert.throws(

        () => buildReleaseArchive(input, policy)
    );
});

// ==================================================
// Release Identity and Suite Results
// ==================================================

test('RAR-007 preserves release tag and commit SHA', () => {

    const archive = releaseArchive();

    assert.equal(

        archive.releaseTag,

        'v0.8.0'
    );

    assert.equal(

        archive.commitSha,

        'a'.repeat(40)
    );
});

test('RAR-008 retains all three suite results', () => {

    const archive = releaseArchive();

    assert.deepEqual(

        archive.history.suiteHistory
            .map(suite => suite.suiteId)
            .sort(),

        [

            'end-to-end',

            'reporting-integration',

            'reporting-portal'
        ]
    );
});

test('RAR-009 retains valid failed release execution', () => {

    const archive = releaseArchive({

        failed: true
    });

    assert.equal(archive.status, 'FAILED');

    assert.equal(archive.history.failed, 1);
});

test('RAR-010 preserves unsupported metrics as null', () => {

    const archive = releaseArchive();

    const integration =

        archive.history.suiteHistory.find(

            suite =>

                suite.suiteId === 'reporting-integration'
        );

    assert.equal(

        integration.metrics.flaky,

        null
    );

    assert.equal(

        integration.metrics.flakyRate,

        null
    );
});

test('RAR-011 rejects missing suite records', () => {

    const archive = releaseArchive();

    archive.history.suiteHistory.pop();

    resign(archive);

    assert.throws(

        () => validateReleaseArchive(archive)
    );
});

test('RAR-012 rejects duplicate suite records', () => {

    const archive = releaseArchive();

    archive.history.suiteHistory[2] =

        structuredClone(

            archive.history.suiteHistory[0]
        );

    resign(archive);

    assert.throws(

        () => validateReleaseArchive(archive)
    );
});

test('RAR-013 rejects mismatched suite identity', () => {

    const archive = releaseArchive();

    archive.history.suiteHistory[1].commitSha =

        'b'.repeat(40);

    resign(archive);

    assert.throws(

        () => validateReleaseArchive(archive)
    );
});

// ==================================================
// Archive Persistence and Reruns
// ==================================================

test('RAR-014 creates new archive when none exists', () => {

    const candidate = releaseArchive();

    const result = resolveArchiveUpdate(

        null,

        candidate
    );

    assert.equal(result.changed, true);

    assert.deepEqual(result.archive, candidate);
});

test('RAR-015 does not overwrite duplicate release', () => {

    const existing = releaseArchive();

    const result = resolveArchiveUpdate(

        existing,

        releaseArchive()
    );

    assert.equal(result.changed, false);

    assert.deepEqual(result.archive, existing);
});

test('RAR-016 retains first valid rerun attempt', () => {

    const existing = releaseArchive({

        attempt: '1'
    });

    const candidate = releaseArchive({

        attempt: '2'
    });

    const result = resolveArchiveUpdate(

        existing,

        candidate
    );

    assert.equal(result.changed, false);

    assert.equal(

        result.archive.runAttempt,

        '1'
    );
});

test('RAR-017 successful rerun cannot replace failed archive', () => {

    const existing = releaseArchive({

        failed: true,

        attempt: '1'
    });

    const candidate = releaseArchive({

        failed: false,

        attempt: '2'
    });

    const result = resolveArchiveUpdate(

        existing,

        candidate
    );

    assert.equal(result.changed, false);

    assert.equal(

        result.archive.status,

        'FAILED'
    );
});

test('RAR-018 rejects same tag with different commit', () => {

    const existing = releaseArchive();

    const candidate = releaseArchive({

        runId: '124'
    });

    candidate.commitSha = 'b'.repeat(40);

    candidate.history.commitSha = candidate.commitSha;

    for (const suite of candidate.history.suiteHistory) {

        suite.commitSha = candidate.commitSha;
    }

    resign(candidate);

    // Confirm this is otherwise a valid archive.

    validateReleaseArchive(candidate);

    assert.throws(

        () => resolveArchiveUpdate(existing, candidate),

        /identity conflict/i
    );
});

// ==================================================
// Archive Integrity
// ==================================================

test('RAR-019 detects corrupted archive metrics', () => {

    const archive = releaseArchive();

    archive.history.suiteHistory[0].metrics.passed = 999;

    assert.throws(

        () => validateReleaseArchive(archive),

        /checksum mismatch/i
    );
});

test('RAR-020 rejects invalid release filenames', () => {

    for (const tag of [

        '../v0.8.0',

        '../../archive',

        'main',

        'v0.8.0/other',

        ''
    ]) {

        assert.throws(

            () => getArchiveFilename(tag)
        );
    }
});

test('RAR-021 supports release and prerelease filenames', () => {

    assert.equal(

        getArchiveFilename('v0.8.0'),

        'v0.8.0.json'
    );

    assert.equal(

        getArchiveFilename('v0.9.0-rc.1'),

        'v0.9.0-rc.1.json'
    );
});

// ==================================================
// Portal Archive Catalog
// ==================================================

test('RAR-022 generates initialized empty catalog', () => {

    const result = catalog();

    assert.equal(result.available, true);

    assert.equal(result.totalReleases, 0);

    assert.deepEqual(result.releases, []);
});

test('RAR-023 generates catalog with all suite results', () => {

    const result = catalog([

        releaseArchive()
    ]);

    assert.equal(result.totalReleases, 1);

    assert.equal(

        result.releases[0].releaseTag,

        'v0.8.0'
    );

    assert.equal(

        result.releases[0].suites.length,

        3
    );
});

test('RAR-024 rejects duplicate catalog release tags', () => {

    assert.throws(

        () => catalog([

            releaseArchive(),

            releaseArchive()
        ]),

        /duplicate release archive/i
    );
});

test('RAR-025 rejects corrupted archive in catalog', () => {

    const archive = releaseArchive();

    archive.status = 'INVALID';

    assert.throws(

        () => catalog([archive])
    );
});

test('RAR-026 rejects archives from another repository', () => {

    assert.throws(

        () => buildReleaseArchiveCatalog({

            archives: [releaseArchive()],

            repository: 'another/repo'
        }),

        /repository mismatch/i
    );
});

test('RAR-027 preserves original execution timestamp', () => {

    const archive = releaseArchive();

    const result = catalog([archive]);

    assert.equal(

        result.releases[0].generatedAt,

        archive.generatedAt
    );
});

test('RAR-028 catalog excludes internal archive payload', () => {

    const result = catalog([

        releaseArchive()
    ]);

    const release = result.releases[0];

    assert.equal(

        Object.hasOwn(release, 'history'),

        false
    );

    assert.equal(

        Object.hasOwn(release, 'checksum'),

        false
    );
});