// Persistent history schema. Git is the durable store; checksum detects accidental corruption.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { validateOfficialRecord } = require('./official-history');
const { isValidReleaseTag } = require('./reporting-publication-policy');

const SCHEMA_VERSION = '2.0.0';
const DAY_MS = 24 * 60 * 60 * 1000;
const RECORD_FIELDS = [
    'schemaVersion', 'suiteId', 'publicationId', 'repository', 'runId',
    'runAttempt', 'runNumber', 'runUrl', 'commitSha', 'executionType',
    'eventName', 'releaseTag', 'browser', 'environment', 'status',
    'total', 'passed', 'failed', 'flaky', 'skipped', 'passRate',
    'failRate', 'flakyRate', 'durationSeconds', 'successful', 'generatedAt'
];

const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const decimal = value => typeof value === 'string' && /^[1-9]\d*$/.test(value);
const repositoryName = value => typeof value === 'string' && /^[^/\s]+\/[^/\s]+$/.test(value);

function validatePolicy(policy) {
    if (!object(policy) || policy.schemaVersion !== '1.0.0' ||
        !Number.isSafeInteger(policy.activeHistoryLimit) || policy.activeHistoryLimit < 1 ||
        !Number.isSafeInteger(policy.scheduledRetentionDays) || policy.scheduledRetentionDays < 1 ||
        policy.scheduledRetentionDays > 36500 || policy.releaseRetentionDays !== null ||
        Object.keys(policy).length !== 4) {
        throw new Error('Invalid historical retention policy.');
    }
    return policy;
}

// Sort object keys (arrays retain order), making checksum independent of pretty printing.
function canonical(value) {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (object(value)) return '{' + Object.keys(value).sort().map(
        key => JSON.stringify(key) + ':' + canonical(value[key])
    ).join(',') + '}';
    return JSON.stringify(value);
}

function checksum(payload) {
    return createHash('sha256').update(canonical(payload), 'utf8').digest('hex');
}

function compareRecords(a, b) {
    return Date.parse(a.generatedAt) - Date.parse(b.generatedAt) ||
        a.runId.localeCompare(b.runId);
}

function safeRecord(record, repository) {
    validateOfficialRecord(record, 0);
    assert.equal(record.repository, repository, 'Historical repository mismatch.');
    if (!decimal(record.runId) || !decimal(record.runAttempt) ||
        !Number.isSafeInteger(record.runNumber) || record.runNumber < 1 ||
        typeof record.publicationId !== 'string' ||
        !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(record.publicationId) ||
        record.runUrl !== 'https://github.com/' + repository + '/actions/runs/' + record.runId ||
        !timestamp(record.generatedAt)) {
        throw new Error('Invalid historical record identity.');
    }
    for (const field of ['browser', 'environment']) {
        if (record[field] != null && typeof record[field] !== 'string') {
            throw new Error('Invalid historical execution metadata: ' + field);
        }
    }
    const result = Object.fromEntries(

        RECORD_FIELDS.map(

            key => [key, record[key] ?? null]
        )
    );

    // Preserve the new multi-suite historical data.

    if (record.schemaVersion === '2.0.0') {

        result.suiteHistory =

            JSON.parse(

                JSON.stringify(record.suiteHistory)
            );
    }

    return result;
}

function identity(record) {
    return {
        runId: record.runId,
        runAttempt: record.runAttempt,
        commitSha: record.commitSha,
        publicationId: record.publicationId,
        executionType: record.executionType,
        releaseTag: record.releaseTag,
        generatedAt: record.generatedAt
    };
}

function expired(record, policy, asOf) {
    return record.executionType === 'SCHEDULED' &&
        Date.parse(record.generatedAt) < Date.parse(asOf) - policy.scheduledRetentionDays * DAY_MS;
}

function validateStore(store, expectedRepository) {
    if (!object(store) || store.schemaVersion !== SCHEMA_VERSION) {
        throw new Error('Unsupported historical storage schema.');
    }
    const { sha256, ...payload } = store;
    if (typeof sha256 !== 'string' || checksum(payload) !== sha256) {
        throw new Error('Historical storage checksum mismatch.');
    }
    if (Object.keys(store).length !== 8 || !repositoryName(store.repository) ||
        (expectedRepository && store.repository !== expectedRepository) ||
        !timestamp(store.updatedAt) ||
        !Array.isArray(store.archives) || !Array.isArray(store.runs) ||
        !Array.isArray(store.runIndex)) {
        throw new Error('Invalid historical storage structure.');
    }
    validatePolicy(store.policy);
    const index = new Map();
    for (const entry of store.runIndex) {
        if (!object(entry) || !decimal(entry.runId) || !decimal(entry.runAttempt) ||
            !/^[a-f0-9]{40}$/i.test(entry.commitSha || '') ||
            typeof entry.publicationId !== 'string' ||
            !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(entry.publicationId) ||
            !timestamp(entry.generatedAt) || Date.parse(entry.generatedAt) > Date.parse(store.updatedAt) ||
            !(entry.executionType === 'SCHEDULED' && entry.releaseTag === null ||
                entry.executionType === 'RELEASE_TAG' &&
                isValidReleaseTag(entry.releaseTag)) ||
            Object.keys(entry).length !== 7 || index.has(entry.runId)) {
            throw new Error('Invalid or duplicate historical run index entry.');
        }
        index.set(entry.runId, entry);
    }
    const retainedIds = new Set();
    for (const record of store.archives) {
        assert.deepStrictEqual(record, safeRecord(record, store.repository), 'Invalid archived record shape.');
        if (retainedIds.has(record.runId) || !index.has(record.runId) ||
            expired(record, store.policy, store.updatedAt)) {
            throw new Error('Invalid or expired historical archive.');
        }
        assert.deepStrictEqual(identity(record), index.get(record.runId), 'Archive/index identity mismatch.');
        retainedIds.add(record.runId);
    }
    for (const entry of index.values()) {
        if (!retainedIds.has(entry.runId) && !expired(entry, store.policy, store.updatedAt)) {
            // A previously expired scheduled record remains expired even if the policy is widened.
            // Retention policy changes are intentionally not automatic (see updateStore).
            throw new Error('A retained historical archive is missing.');
        }
    }
    assert.deepStrictEqual(store.archives, [...store.archives].sort(compareRecords), 'Archives are not ordered.');
    assert.deepStrictEqual(store.runs, store.archives.slice(-store.policy.activeHistoryLimit),
        'Historical trend projection mismatch.');
    return store;
}

function validateLegacyHistory(previous, repository) {
    if (!repositoryName(repository) || !object(previous) ||
        Object.keys(previous).length !== 1 || !Array.isArray(previous.runs)) {
        throw new Error('Invalid Ticket 10 historical snapshot; migration rejected.');
    }
    const archives = previous.runs.map(run => safeRecord(run, repository));
    if (new Set(archives.map(run => run.runId)).size !== archives.length) {
        throw new Error('Duplicate legacy historical run ID.');
    }
    return archives;
}

function updateStore({ previous, legacy = false, record, policy, now = new Date().toISOString() }) {
    validatePolicy(policy);
    if (!timestamp(now)) throw new Error('Invalid historical retention timestamp.');
    const repository = record.repository;
    if (!repositoryName(repository)) throw new Error('Invalid historical repository.');
    const newRecord = safeRecord(record, repository);

    let archives, runIndex;
    if (legacy) {
        archives = validateLegacyHistory(previous, repository);
        runIndex = archives.map(identity);
    } else {
        validateStore(previous, repository);
        // Do not let an older tag or a policy edit silently change retention semantics.
        assert.deepStrictEqual(previous.policy, policy, 'Retention policy migration is required.');
        if (Date.parse(now) < Date.parse(previous.updatedAt)) {
            throw new Error('Historical retention clock moved backwards.');
        }
        archives = [...previous.archives];
        runIndex = [...previous.runIndex];
    }

    if ([...runIndex, newRecord].some(entry => Date.parse(entry.generatedAt) > Date.parse(now))) {
        throw new Error('Historical completion timestamp is in the future.');
    }
    const existing = runIndex.find(entry => entry.runId === newRecord.runId);
    if (existing) {
        // Later attempts cannot overwrite the first retained attempt.
        for (const key of ['commitSha', 'executionType', 'releaseTag']) {
            assert.equal(newRecord[key], existing[key], 'Duplicate run identity conflict: ' + key);
        }
    } else {
        archives.push(newRecord);
        runIndex.push(identity(newRecord));
    }

    const retained = archives.filter(run => !expired(run, policy, now)).sort(compareRecords);
    const pruned = archives.length - retained.length;
    // Identical reruns do not create commits unless retention actually changes.
    if (!legacy && existing && pruned === 0) {
        return { store: previous, appended: false, changed: false, pruned: 0 };
    }
    const payload = {
        schemaVersion: SCHEMA_VERSION,
        repository,
        policy: { ...policy },
        updatedAt: now,
        runIndex,
        archives: retained,
        runs: retained.slice(-policy.activeHistoryLimit)
    };
    const store = { ...payload, sha256: checksum(payload) };
    validateStore(store, repository);
    return { store, appended: !existing, changed: true, pruned };
}

module.exports = { SCHEMA_VERSION, validatePolicy, validateStore, validateLegacyHistory, updateStore, checksum };
