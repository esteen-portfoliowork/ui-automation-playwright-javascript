// Versioned Release QA Archive

const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
    buildHistoricalRecord,
    validateOfficialRecord
} = require('./official-history');

const {
    SUITE_IDS
} = require('./suite-execution');

// ---------- Archive Policy ----------

function validateArchivePolicy(policy) {

    assert.equal(policy?.schemaVersion, '1.0.0');
    assert.equal(policy.enabled, true);
    assert.equal(policy.executionType, 'RELEASE_TAG');
    assert.equal(policy.rerunPolicy, 'FIRST_VALID_ATTEMPT');
    assert.equal(policy.retentionPolicy, 'INDEFINITE');

    assert.deepEqual(
        policy.requiredSuites,
        SUITE_IDS
    );
}

// ---------- Safe Release Filename ----------

function getArchiveFilename(tag) {

    if (
        typeof tag !== 'string' ||
        tag.length > 128 ||
        !/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(tag)
    ) {

        throw new Error('Invalid release archive tag.');
    }

    return `${tag}.json`;
}

// ---------- Archive Integrity ----------

function calculateArchiveChecksum(archive) {

    const {
        checksum,
        ...payload
    } = archive;

    return crypto
        .createHash('sha256')
        .update(JSON.stringify(payload))
        .digest('hex');
}

// ---------- Validate Archive ----------

function validateReleaseArchive(archive) {

    assert.ok(archive && typeof archive === 'object');

    assert.equal(archive.schemaVersion, '1.0.0');

    assert.equal(archive.executionType, 'RELEASE_TAG');

    getArchiveFilename(archive.releaseTag);

    assert.match(
        archive.repository,
        /^[^/\s]+\/[^/\s]+$/
    );

    assert.match(
        archive.commitSha,
        /^[a-f0-9]{40}$/i
    );

    assert.match(archive.runId, /^[1-9]\d*$/);
    assert.match(archive.runAttempt, /^[1-9]\d*$/);

    assert.ok(
        Number.isFinite(Date.parse(archive.generatedAt)),
        'Invalid archive timestamp.'
    );

    assert.equal(
        archive.retentionPolicy,
        'INDEFINITE'
    );

    assert.equal(
        archive.rerunPolicy,
        'FIRST_VALID_ATTEMPT'
    );

    assert.equal(
        archive.checksum,
        calculateArchiveChecksum(archive),
        'Release archive checksum mismatch.'
    );

    // Reuse the official historical record validator.

    validateOfficialRecord(archive.history, 0);

    assert.equal(
        archive.history.schemaVersion,
        '2.0.0',
        'Multi-suite historical record is required.'
    );

    const identityFields = [

        'publicationId',
        'repository',
        'releaseTag',
        'commitSha',
        'runId',
        'runAttempt',
        'executionType'
    ];

    for (const field of identityFields) {

        assert.equal(
            archive[field],
            archive.history[field],
            `Release archive identity mismatch: ${field}`
        );
    }

    assert.ok(
        Array.isArray(archive.history.suiteHistory)
    );

    assert.equal(
        archive.history.suiteHistory.length,
        SUITE_IDS.length
    );

    assert.deepEqual(

        archive.history.suiteHistory
            .map(suite => suite.suiteId)
            .sort(),

        [...SUITE_IDS].sort(),

        'Missing or duplicate release suite.'
    );

    for (const suite of archive.history.suiteHistory) {

        assert.ok(
            ['PASSED', 'FAILED'].includes(suite.status),
            'Invalid release suite status.'
        );

        for (const field of identityFields) {

            assert.equal(
                suite[field],
                archive[field],
                `Release suite identity mismatch: ${field}`
            );
        }
    }

    const expectedStatus =

        archive.history.suiteHistory.some(
            suite => suite.status === 'FAILED'
        )

            ? 'FAILED'
            : 'PASSED';

    assert.equal(
        archive.status,
        expectedStatus
    );

    assert.equal(
        archive.generatedAt,
        archive.history.generatedAt
    );

    return true;
}

// ---------- Build Release Archive ----------

function buildReleaseArchive(input, policy) {

    validateArchivePolicy(policy);

    // Existing official execution validation checks
    // eligibility, suite completeness and identity.

    const history = buildHistoricalRecord(input);

    if (history.executionType !== 'RELEASE_TAG') {

        return null;
    }

    if (
        history.schemaVersion !== '2.0.0' ||
        !Array.isArray(history.suiteHistory)
    ) {

        throw new Error(
            'Multi-suite historical data is required for release archives.'
        );
    }

    const archive = {

        schemaVersion: '1.0.0',

        repository: history.repository,

        publicationId: history.publicationId,

        releaseTag: history.releaseTag,

        commitSha: history.commitSha,

        runId: history.runId,

        runAttempt: history.runAttempt,

        executionType: history.executionType,

        generatedAt: history.generatedAt,

        status: input.manifest.status,

        retentionPolicy: policy.retentionPolicy,

        rerunPolicy: policy.rerunPolicy,

        history
    };

    archive.checksum =
        calculateArchiveChecksum(archive);

    validateReleaseArchive(archive);

    return archive;
}

// ---------- Resolve Archive Update ----------

function resolveArchiveUpdate(existing, candidate) {

    validateReleaseArchive(candidate);

    if (existing === null) {

        return {

            changed: true,

            archive: candidate,

            reason: 'NEW_RELEASE_ARCHIVE'
        };
    }

    validateReleaseArchive(existing);

    if (
        existing.repository !== candidate.repository ||
        existing.releaseTag !== candidate.releaseTag ||
        existing.commitSha !== candidate.commitSha
    ) {

        throw new Error(
            'Release archive identity conflict.'
        );
    }

    // Preserve the first valid archived execution,
    // including its original outcome.

    return {

        changed: false,

        archive: existing,

        reason: 'FIRST_VALID_ATTEMPT_RETAINED'
    };
}

// ---------- Exports ----------

module.exports = {

    validateArchivePolicy,

    getArchiveFilename,

    calculateArchiveChecksum,

    validateReleaseArchive,

    buildReleaseArchive,

    resolveArchiveUpdate
};