// Generate and verify the official public dashboard projection from current evidence.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import suiteExecution from '../core/suite-execution.js';
import manifestTools from './generate-multi-suite-manifest.js';
import e2eTools from '../core/end-to-end-reporting.js';
import dashboardTools from './generate-dashboard-data.js';
import { validateDashboardData } from '../../../site/assets/js/dashboard/dashboard-validation.js';
import {
    SUITES, IDENTITY_KEYS, COUNT_KEYS, STABLE_TAG, validIdentity, sameIdentity,
    validSuite, summarizeSuites, percentage, readMultiSuiteDashboard
} from '../../../site/assets/js/dashboard/multi-suite-contract.js';

const { createPublicationIdentity } = suiteExecution;
const { validateSuiteResult } = manifestTools;
const { readEndToEndAnalytics } = e2eTools;
const { buildDashboardData } = dashboardTools;
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const count = value => Number.isSafeInteger(value) && value >= 0;
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');

export function resolveVersion(rootDir, identity) {
    const git = args => execFileSync('git', args, { cwd: rootDir, encoding: 'utf8' }).trim();
    assert.equal(git(['rev-parse', 'HEAD']), identity.commitSha, 'Source checkout mismatch.');
    if (identity.executionType === 'RELEASE_TAG') {
        return { value: identity.releaseTag, source: 'RELEASE_TAG' };
    }
    assert.equal(git(['rev-parse', '--is-shallow-repository']), 'false', 'Full Git history is required.');
    const tags = git(['for-each-ref', '--merged=' + identity.commitSha, '--sort=-version:refname',
        '--format=%(refname:short)', 'refs/tags/']).split(/\r?\n/);
    const tag = tags.find(value => STABLE_TAG.test(value));
    return tag ? { value: tag, source: 'REACHABLE_STABLE_TAG' } : { value: null, source: 'UNAVAILABLE' };
}

export function buildMultiSuiteDashboard({ context, manifest, version }) {
    const identity = createPublicationIdentity(context);
    assert.ok(validIdentity(identity), 'Invalid official identity.');
    assert.ok(sameIdentity(manifest, identity), 'Manifest execution identity mismatch.');
    assert.ok(manifest.schemaVersion === '1.0.0' && manifest.commonSummarySchemaVersion === '1.0.0' &&
        manifest.publicationEligible === true && manifest.historicalRetentionEligible === true &&
        manifest.complete === true && manifest.reportingDataAvailable === true &&
        manifest.readyForReportingValidation === true && Array.isArray(manifest.suites) &&
        manifest.suites.length === SUITES.length, 'Incomplete official manifest.');
    const rows = SUITES.map(definition => {
        const matches = manifest.suites.filter(s => s?.suiteId === definition.id);
        assert.equal(matches.length, 1, 'Missing or duplicate suite: ' + definition.id);
        const entry = matches[0];
        validateSuiteResult(entry, identity);
        const standardized = entry.standardizedReport;
        const summary = standardized?.commonSummary;
        assert.ok(standardized?.available === true && standardized.ready === true &&
            summary?.schemaVersion === '1.0.0' && summary.suiteId === definition.id &&
            summary.readyForReportingValidation === true && summary.status === entry.status &&
            summary.availability?.results === true && summary.availability.metrics === true &&
            summary.availability.executionTiming === true && sameIdentity(summary.execution, identity) &&
            summary.execution.runner === definition.runner &&
            summary.execution.startedAt === entry.startedAt &&
            summary.execution.completedAt === entry.completedAt &&
            summary.execution.durationMs === entry.durationMs &&
            summary.execution.exitCode === entry.exitCode,
            'Invalid common summary: ' + definition.id);
        const node = definition.runner === 'node:test';
        const supported = [...COUNT_KEYS, ...(node ? ['cancelled','todo','ordinaryFailed','executionErrorCount'] : ['flaky'])];
        for (const key of supported) {
            assert.equal(summary.metrics?.[key], entry.metrics?.[key], 'Suite metric mismatch: ' + definition.id + '.' + key);
            assert.ok(count(summary.metrics[key]), 'Invalid suite metric: ' + key);
            assert.equal(summary.metricAvailability?.[key], true, 'Metric availability mismatch: ' + key);
        }
        for (const key of node ? ['flaky'] : ['cancelled', 'todo', 'ordinaryFailed', 'executionErrorCount']) {
            assert.equal(summary.metrics?.[key], null, 'Unsupported suite metric: ' + key);
            assert.equal(summary.metricAvailability?.[key], false, 'Unsupported metric availability: ' + key);
        }
        if (node) {
            assert.equal(summary.metrics.executionErrorCount, 0, 'Node execution error.');
            assert.equal(summary.metrics.ordinaryFailed, summary.metrics.failed, 'Node infrastructure failure.');
        }
        const metrics = Object.fromEntries([...COUNT_KEYS, 'flaky', 'cancelled', 'todo', 'passRate']
            .map(key => [key, summary.metrics[key]]));
        assert.equal(summary.metricAvailability?.passRate, true, 'Suite pass rate unavailable.');
        const row = {
            suiteId: definition.id, runner: definition.runner, available: true,
            execution: { ...identity }, status: entry.status,
            startedAt: entry.startedAt, completedAt: entry.completedAt,
            durationMs: entry.durationMs, metrics
        };
        assert.ok(validSuite(row, definition, identity, manifest.generatedAt), 'Invalid suite dashboard row: ' + definition.id);
        return row;
    });
    const overall = summarizeSuites(rows);
    assert.ok(overall && overall.status === manifest.status, 'Manifest test status mismatch.');
    const dataset = {
        schemaVersion: '1.0.0', available: true,
        execution: { ...identity, eventName: context.eventName, runNumber: String(context.runNumber) },
        version, generatedAt: manifest.generatedAt,
        completedAt: new Date(Math.max(...rows.map(row => Date.parse(row.completedAt)))).toISOString(),
        overall, suites: rows
    };
    assert.equal(readMultiSuiteDashboard(dataset).state, 'COMPLETE', 'Invalid dashboard dataset.');
    return dataset;
}

// Publish only safe aggregate application rows from the verified E2E analytics.
// No failed/flaky test details, request payloads, raw results or attachments.
export function projectApplications(analytics, expected) {
    assert.ok(Array.isArray(analytics) && analytics.length > 0, 'Application analytics unavailable.');
    const names = new Set();
    const counts = ['total', 'passed', 'failed', 'flaky', 'skipped'];
    const rows = analytics.map(row => {
        assert.ok(typeof row?.application === 'string' && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}$/.test(row.application) &&
            !names.has(row.application), 'Invalid or duplicate application name.');
        names.add(row.application);
        assert.ok(counts.every(key => count(row[key])) &&
            row.total > 0 && row.total === row.passed + row.failed + row.flaky + row.skipped &&
            row.passRate === percentage(row.passed + row.flaky, row.total), 'Invalid application metrics.');
        return { application: row.application, ...Object.fromEntries(counts.map(key => [key, row[key]])), passRate: row.passRate };
    });
    for (const key of counts) {
        assert.equal(rows.reduce((sum, row) => sum + row[key], 0), expected[key], 'Application analytics count mismatch: ' + key);
    }
    return rows;
}

function verifyExistingApplicationRows(existing, projected) {
    assert.ok(Array.isArray(existing) && existing.length === projected.length, 'Application dashboard rows mismatch.');
    for (const row of projected) {
        const matches = existing.filter(candidate => candidate?.application === row.application);
        assert.equal(matches.length, 1, 'Missing or duplicate application dashboard row.');
        for (const key of ['total','passRate']) assert.equal(matches[0][key], row[key], 'Application dashboard metric mismatch: ' + key);
        for (const key of ['passed','failed','flaky','skipped']) {
            if (Object.hasOwn(matches[0], key)) assert.equal(matches[0][key], row[key], 'Application dashboard metric mismatch: ' + key);
        }
    }
}

function validateLegacy(dashboard, dataset, projected) {
    assert.ok(validateDashboardData(dashboard).valid, 'Invalid existing dashboard data.');
    assert.equal(dashboard.availability.dashboard, true, 'Application dashboard is unavailable.');
    assert.ok(sameIdentity(dashboard.execution, dataset.execution), 'Application dashboard execution identity mismatch.');
    const e2e = dataset.suites[0];
    assert.ok(Date.parse(dashboard.generatedAt) >= Date.parse(e2e.completedAt), 'Stale application dashboard.');
    for (const key of [...COUNT_KEYS, 'flaky', 'passRate']) {
        assert.equal(dashboard.metrics[key], e2e.metrics[key], 'Legacy dashboard metric mismatch: ' + key);
        assert.equal(dashboard.metricAvailability[key], true, 'Legacy dashboard metric unavailable: ' + key);
    }
    for (const [key, value] of Object.entries({
        failureRate: percentage(e2e.metrics.failed, e2e.metrics.total),
        flakyRate: percentage(e2e.metrics.flaky, e2e.metrics.total)
    })) {
        assert.equal(dashboard.metrics[key], value, 'Legacy dashboard rate mismatch: ' + key);
        assert.equal(dashboard.metricAvailability[key], true, 'Legacy dashboard rate unavailable: ' + key);
    }
    assert.equal(dashboard.applicationHealth?.available, true, 'Application health unavailable.');
    verifyExistingApplicationRows(dashboard.applicationHealth.applications, projected);
}

export function updateApplicationDashboard({ dashboard, dataset, applications, context }) {
    assert.ok(validateDashboardData(dashboard).valid, 'Invalid existing dashboard data.');
    const e2e = dataset.suites[0];
    const m = e2e.metrics;
    // If richer analytics were already generated, keep them only if they
    // already belong to the same official execution. Never restamp old fixtures.
    const hasSources = Object.entries(dashboard.availability).some(([key,value]) => key !== 'dashboard' && value === true);
    assert.equal(dashboard.availability.dashboard, hasSources, 'Existing dashboard availability mismatch.');
    if (hasSources) {
        assert.ok(sameIdentity(dashboard.execution, dataset.execution), 'Application dashboard execution identity mismatch.');
        assert.ok(Date.parse(dashboard.generatedAt) >= Date.parse(e2e.completedAt), 'Stale application dashboard.');
        for (const key of [...COUNT_KEYS,'flaky','passRate','failureRate','flakyRate']) {
            const expected = key === 'failureRate' ? percentage(m.failed, m.total)
                : key === 'flakyRate' ? percentage(m.flaky, m.total) : m[key];
            if (dashboard.metricAvailability[key]) assert.equal(dashboard.metrics[key], expected, 'Legacy dashboard metric mismatch: ' + key);
        }
    } else {
        assert.ok(Object.values(dashboard.metrics).every(value => value === null), 'Unavailable dashboard contains metrics.');
    }

    const next = hasSources ? structuredClone(dashboard) : buildDashboardData({}, {});
    // Current native E2E metrics are verified against manifest by publication validation.
    const base = Object.fromEntries([...COUNT_KEYS,'flaky','passRate'].map(key => [key, m[key]]));
    Object.assign(base, {
        failureRate: percentage(m.failed, m.total), flakyRate: percentage(m.flaky, m.total),
        executionDuration: (e2e.durationMs / 1000).toFixed(2) + 's',
        latestExecutionTimestamp: e2e.completedAt
    });
    Object.assign(next.metrics, base);
    for (const key of Object.keys(base)) next.metricAvailability[key] = true;
    next.generatedAt = new Date().toISOString();
    Object.assign(next.execution, Object.fromEntries(IDENTITY_KEYS.map(key => [key, dataset.execution[key]])), {
        runNumber: dataset.execution.runNumber, eventName: dataset.execution.eventName,
        browser: context.executionSettings?.browser ?? null,
        environment: context.executionSettings?.environment ?? null,
        executedTag: context.executionSettings?.tag ?? next.execution.executedTag ?? null,
        startedAt: e2e.startedAt, completedAt: e2e.completedAt,
        reportGeneratedAt: dataset.generatedAt
    });
    if (next.applicationHealth?.available === true) {
        verifyExistingApplicationRows(next.applicationHealth.applications, applications);
    } else {
        next.applicationHealth = { available: true, source: 'analytics.json', applications };
    }
    next.availability.analytics = true;
    next.availability.dashboard = true;
    if (next.sourceErrors) delete next.sourceErrors.analytics;
    validateLegacy(next, dataset, applications);
    return next;
}

export function processDashboard({ rootDir, expectedIdentity, check = false, versionResolver = resolveVersion }) {
    const root = path.join(rootDir, 'official-reporting-results');
    const stageData = path.join(root, 'pages', 'data');
    const context = read(path.join(root, 'execution-context.json'));
    const identity = createPublicationIdentity(context);
    for (const key of ['repository','runId','runAttempt','commitSha']) {
        assert.ok(expectedIdentity?.[key] && identity[key] === String(expectedIdentity[key]), 'Workflow identity mismatch: ' + key);
    }
    const manifest = read(path.join(root, 'multi-suite-manifest.json'));
    const dataset = buildMultiSuiteDashboard({ context, manifest, version: versionResolver(rootDir, identity) });
    const artifact = path.join(root, 'downloaded-suites', 'official-suite-end-to-end-attempt-' + identity.runAttempt);
    const source = readEndToEndAnalytics(path.join(artifact, 'analytics.json'), identity, dataset.suites[0].metrics);
    assert.equal(source.available, true, 'Verified End-to-End analytics unavailable.');
    assert.ok(typeof source.sourceGeneratedAt === 'string' &&
        Date.parse(source.sourceGeneratedAt) >= Date.parse(dataset.suites[0].completedAt) &&
        Date.parse(source.sourceGeneratedAt) <= Date.parse(dataset.generatedAt), 'Invalid official analytics timestamp.');
    const applications = projectApplications(source.applications, dataset.suites[0].metrics);
    const multiFile = path.join(stageData, 'multi-suite-dashboard.json');
    const legacyFile = path.join(stageData, 'dashboard.json');
    const dashboard = read(legacyFile);
    if (check) {
        assert.deepEqual(read(multiFile), dataset, 'Staged multi-suite dashboard does not match official manifest.');
        validateLegacy(dashboard, dataset, applications);
    } else {
        const updated = updateApplicationDashboard({ dashboard, dataset, applications, context });
        write(legacyFile, updated);
        write(multiFile, dataset);
    }
    return dataset;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Official dashboard CLI requires GitHub Actions.');
        const args = process.argv.slice(2);
        assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--check'), 'Invalid dashboard command.');
        const result = processDashboard({
            rootDir: ROOT, check: args[0] === '--check',
            expectedIdentity: { repository: process.env.GITHUB_REPOSITORY, runId: process.env.GITHUB_RUN_ID,
                runAttempt: process.env.GITHUB_RUN_ATTEMPT, commitSha: process.env.SOURCE_SHA }
        });
        console.log('Multi-suite dashboard ' + (args[0] === '--check' ? 'verified' : 'generated') +
            '; overall test outcome: ' + result.overall.status);
    } catch (error) {
        console.error('Official multi-suite dashboard failed:', error.message.split('\n')[0]);
        process.exitCode = 1;
    }
}
