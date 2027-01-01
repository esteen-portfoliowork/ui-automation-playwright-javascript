import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import persistent from '../core/persistent-history.js';
import releaseArchives from '../core/release-archive.js';
import releaseCatalog from '../core/release-archive-catalog.js';
import suiteExecution from '../core/suite-execution.js';
import {
    SUITES, IDENTITY_KEYS, sameIdentity, validIdentity, percentage
} from '../../../site/assets/js/dashboard/multi-suite-contract.js';
import {
    archiveUrl, HISTORY_FIELDS, validateHistoricalExecutions
} from '../../../site/assets/js/dashboard/historical-execution-contract.js';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const identityOf = row => Object.fromEntries(IDENTITY_KEYS.map(key => [key, row[key]]));
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const key = row => `${row.runId}/${row.runAttempt}`;

function requireRegularFile(stage, relative) {
    let current = stage;
    for (const part of relative.split('/')) {
        current = path.join(current, part);
        assert.ok(!fs.lstatSync(current).isSymbolicLink(), 'Unsafe archived report path.');
    }
    const stat = fs.lstatSync(current);
    assert.ok(stat.isFile() && stat.size > 0, 'Archived report file is unavailable.');
}

export function buildHistoricalExecutions({ store, releases, detailedArchives, identity, stage }) {
    assert.ok(validIdentity(identity), 'Invalid current official publication identity.');
    persistent.validateStore(store, identity.repository);
    const current = store.archives.find(run => run.runId === identity.runId);
    assert.ok(current, 'Current official run missing from retained history.');
    for (const field of ['repository', 'commitSha', 'executionType', 'releaseTag'])
        assert.equal(current[field], identity[field], 'Current history identity mismatch: ' + field);
    assert.ok(BigInt(current.runAttempt) <= BigInt(identity.runAttempt), 'Future retained attempt.');
    if (current.runAttempt === identity.runAttempt)
        assert.ok(sameIdentity(current, identity), 'Current publication identity mismatch.');

    // The durable archive list is not the short active trend window.
    const records = new Map(store.archives.map(run => [key(run), run]));
    const seenTags = new Set();
    for (const archive of releases) {
        releaseArchives.validateReleaseArchive(archive);
        assert.equal(archive.repository, identity.repository);
        assert.ok(!seenTags.has(archive.releaseTag), 'Duplicate release archive.');
        seenTags.add(archive.releaseTag);
        const run = archive.history;
        const existing = records.get(key(run));
        if (existing) assert.deepEqual(existing, run, 'Release and historical record disagree.');
        else records.set(key(run), run);
    }

    // An archive may have expired, or may contain a DIFFERENT rerun attempt.
    // Never fall back to latest report URLs.
    assert.equal(detailedArchives.schemaVersion, '1.0.0');
    assert.ok(Array.isArray(detailedArchives.entries));
    const byAttempt = new Map();
    for (const entry of detailedArchives.entries) {
        assert.ok(validIdentity(entry) && entry.repository === identity.repository,
            'Invalid detailed archive identity.');
        assert.ok(!byAttempt.has(key(entry)), 'Duplicate detailed archive attempt.');
        byAttempt.set(key(entry), entry);
    }

    const executions = [...records.values()].map(run => {
        const archived = byAttempt.get(key(run));
        if (archived) assert.ok(sameIdentity(archived, run), 'Archive identity mismatch.');
        const suites = SUITES.map(({ id }) => {
            let reportUrl = null;
            if (archived) {
                reportUrl = archiveUrl(run, id);
                requireRegularFile(stage, reportUrl);
            }
            const source = run.suiteHistory?.find(s => s.suiteId === id);
            // Legacy history has real End-to-End metrics, and no other suite metrics.
            const legacy = run.schemaVersion === '1.0.0' && id === 'end-to-end';
            if (!source && !legacy) return {
                suiteId: id, available: false, status: null, metrics: null, reportUrl
            };
            const metrics = source ? source.metrics : {
                total: run.total, passed: run.passed, failed: run.failed, flaky: run.flaky,
                skipped: run.skipped, passRate: run.passRate, failureRate: run.failRate,
                flakyRate: run.flakyRate, durationMs: run.durationSeconds * 1000
            };
            return { suiteId: id, available: true, status: source?.status ?? run.status,
                metrics: Object.fromEntries(HISTORY_FIELDS.map(field => [field, metrics[field] ?? null])),
                reportUrl };
        });
        return { ...identityOf(run), generatedAt: run.generatedAt, suites };
    }).sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt) ||
        b.publicationId.localeCompare(a.publicationId));

    const data = { schemaVersion: '1.0.0', available: true, execution: identityOf(identity),
        historyUpdatedAt: store.updatedAt, executions };
    assert.ok(validateHistoricalExecutions(data), 'Invalid historical execution view contract.');
    return data;
}

export function generateHistoricalExecutions({ rootDir = project, identity, check = false }) {
    const output = path.join(rootDir, 'official-reporting-results');
    const stage = path.join(output, 'pages');
    const snapshot = path.join(output, 'publication-history-snapshot');
    const store = read(path.join(snapshot, 'official-history-store.json'));
    const releaseDir = path.join(snapshot, 'release-archives');
    const releases = fs.existsSync(releaseDir) ?
        fs.readdirSync(releaseDir, { withFileTypes: true }).filter(e => e.name.endsWith('.json')).map(e => {
            assert.ok(e.isFile(), 'Invalid release archive entry.');
            const archive = read(path.join(releaseDir, e.name));
            assert.equal(e.name, releaseArchives.getArchiveFilename(archive.releaseTag));
            return archive;
        }) : [];
    const published = read(path.join(stage, 'data/release-archives.json'));
    assert.deepEqual(published, releaseCatalog.buildReleaseArchiveCatalog({
        archives: releases, repository: identity.repository, generatedAt: published.generatedAt
    }), 'Staged release catalog does not match the retained snapshot.');
    const catalogPath = path.join(stage, 'reports/history/archive-catalog.json');
    // Disabled report retention intentionally has no catalog. The existing Pages
    // archive validator rejects a missing catalog when retention is enabled.
    const detailedArchives = fs.existsSync(catalogPath) ? read(catalogPath) :
        { schemaVersion: '1.0.0', entries: [] };
    const data = buildHistoricalExecutions({ store, releases, detailedArchives, identity, stage });
    const destination = path.join(stage, 'data/historical-executions.json');
    if (check) assert.deepEqual(read(destination), data, 'Historical view differs from retained evidence.');
    else fs.writeFileSync(destination, JSON.stringify(data, null, 2) + '\n');
    return data;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Official Actions only.');
        const context = read(path.join(project, 'official-reporting-results/execution-context.json'));
        const identity = suiteExecution.createPublicationIdentity(context);
        for (const [field, env] of Object.entries({
            repository: 'GITHUB_REPOSITORY', runId: 'GITHUB_RUN_ID',
            runAttempt: 'GITHUB_RUN_ATTEMPT', commitSha: 'SOURCE_SHA'
        })) assert.equal(identity[field], process.env[env], 'Workflow identity mismatch: ' + field);
        const data = generateHistoricalExecutions({ identity, check: process.argv.includes('--check') });
        console.log('Historical executions:', data.executions.length);
    } catch (error) {
        console.error('Historical execution view rejected:', error.message);
        process.exitCode = 1;
    }
}
