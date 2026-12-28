import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
    buildMultiSuiteDashboard, processDashboard, projectApplications, resolveVersion
} from '../reporting/generate-multi-suite-dashboard.mjs';
import { readMultiSuiteDashboard } from '../../../site/assets/js/dashboard/multi-suite-contract.js';
import { validateDashboardData } from '../../../site/assets/js/dashboard/dashboard-validation.js';
const require = createRequire(import.meta.url);
const { createSuiteResult, createPublicationIdentity } = require('../core/suite-execution');
const { buildCommonSummary } = require('../core/suite-reporting-contract');
const { buildMultiSuiteManifest } = require('../reporting/generate-multi-suite-manifest');
const { buildDashboardData } = require('../reporting/generate-dashboard-data');
const { validateDashboardIdentity } = require('../reporting/validate-publication-evidence');
const config = require('../../config/reporting-suites.json');

function source({ release = false, failed = true } = {}) {
    const end = new Date(Date.now() - 10000).toISOString();
    const start = new Date(Date.parse(end) - 1000).toISOString();
    const context = {
        repository: 'example/qa-framework', runId: '123', runAttempt: '2', runNumber: 7,
        commitSha: 'a'.repeat(40), executionType: release ? 'RELEASE_TAG' : 'SCHEDULED',
        releaseTag: release ? 'v0.8.0' : null, eventName: release ? 'push' : 'schedule',
        ref: release ? 'refs/tags/v0.8.0' : 'refs/heads/main',
        officialReportingEligible: true, publicationEligible: true, historicalRetentionEligible: true,
        publicationPolicy: { status: 'ELIGIBLE' },
        executionSettings: { browser: 'chromium', environment: 'qa' }
    };
    const identity = createPublicationIdentity(context);
    const entries = config.suites.map(suite => {
        const metrics = suite.id === 'end-to-end'
            ? { total: 10, executed: 9, passed: failed ? 7 : 8, failed: failed ? 1 : 0, flaky: 1, skipped: 1 }
            : suite.id === 'reporting-integration'
                ? { total: 5, executed: 3, passed: 3, failed: 0, skipped: 1, cancelled: 0, todo: 1, ordinaryFailed: 0, executionErrorCount: 0 }
                : { total: 20, executed: 20, passed: 20, failed: 0, flaky: 0, skipped: 0 };
        const status = metrics.failed ? 'FAILED' : 'PASSED';
        const suiteResult = createSuiteResult({
            context, suite, status, exitCode: metrics.failed ? 1 : 0,
            startedAt: start, completedAt: end, durationMs: 1000, metrics, reportAvailable: true
        });
        const report = {
            schemaVersion: '1.0.0', publicationId: identity.publicationId,
            suiteId: suite.id, generatedAt: new Date(Date.parse(end) + 1000).toISOString(),
            status, execution: { ...identity, startedAt: start, completedAt: end, durationMs: 1000,
                browser: suite.runner === 'node' ? null : 'chromium',
                environment: suite.id === 'end-to-end' ? 'qa' : null },
            metrics, availability: { results: true, metrics: true, executionTiming: true },
            readyForReportingValidation: true
        };
        return { ...suiteResult, standardizedReport: { available: true, ready: true,
            commonSummary: buildCommonSummary({ context, suiteResult, report }) } };
    });
    const manifest = buildMultiSuiteManifest({ context, config, suiteResults: entries });
    const version = release ? { value: 'v0.8.0', source: 'RELEASE_TAG' } : { value: 'v0.7.1', source: 'REACHABLE_STABLE_TAG' };
    return { context, identity, manifest, version };
}
const build = options => buildMultiSuiteDashboard(source(options));
function put(file, data) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
}
function read(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function temp(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'multi-suite-dashboard-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    return dir;
}
function stage(t, options) {
    const input = source(options);
    const rootDir = temp(t);
    const root = path.join(rootDir, 'official-reporting-results');
    put(path.join(root, 'execution-context.json'), input.context);
    put(path.join(root, 'multi-suite-manifest.json'), input.manifest);
    const m = input.manifest.suites[0].metrics;
    const app = { application: 'SauceDemo', total: m.total, passed: m.passed, failed: m.failed, flaky: m.flaky, skipped: m.skipped,
        passRate: (100 * (m.passed + m.flaky) / m.total) };
    const analytics = {
        execution: input.identity, generatedAt: input.manifest.suites[0].standardizedReport.commonSummary.generatedAt,
        applications: [app], modules: [{ module: 'Auth', total: m.total }], tags: [],
        failedTests: [{ title: 'Private raw test detail' }]
    };
    const analyticsFile = path.join(root, 'downloaded-suites/official-suite-end-to-end-attempt-2/analytics.json');
    put(analyticsFile, analytics);
    const dataDir = path.join(root, 'pages/data');
    const legacy = path.join(dataDir, 'dashboard.json');
    const multi = path.join(dataDir, 'multi-suite-dashboard.json');
    put(legacy, buildDashboardData({}, {}));
    const args = { rootDir, expectedIdentity: input.identity, versionResolver: () => input.version };
    return { ...input, args, legacy, multi, analyticsFile };
}

test('MSD-001: aggregates independent suites with weighted pass rate', () => {
    const d = build();
    assert.equal(d.overall.total, 35);
    assert.equal(d.overall.executed, 32);
    assert.equal(d.overall.passed, 30);
    assert.equal(d.overall.failed, 1);
    assert.equal(d.overall.skipped, 2);
    assert.equal(d.overall.playwrightFlaky, 1);
    assert.equal(d.overall.nodeTodo, 1);
    assert.equal(d.overall.nodeCancelled, 0);
    assert.equal(d.overall.passRate, 88.57);
    assert.equal(d.overall.status, 'FAILED');
    assert.equal(d.suites[0].metrics.passRate, 80);
    assert.equal(d.suites[1].metrics.passRate, 60);
    assert.equal(d.suites[2].metrics.passRate, 100);
});
test('MSD-002: preserves supported zeros and unsupported nulls', () => {
    const d = build();
    assert.equal(d.suites[1].metrics.flaky, null);
    assert.equal(d.suites[1].metrics.cancelled, 0);
    assert.equal(d.suites[2].metrics.todo, null);
    assert.equal(d.suites[2].metrics.failed, 0);
});
test('MSD-003: completed passing execution is PASSED', () => {
    assert.equal(build({ failed: false }).overall.status, 'PASSED');
});
test('MSD-004: release execution displays exact release version', () => {
    const d = build({ release: true });
    assert.deepEqual(d.version, { value: 'v0.8.0', source: 'RELEASE_TAG' });
    assert.equal(d.execution.executionType, 'RELEASE_TAG');
});
test('MSD-005: scheduled execution version is explicitly unavailable if no tag exists', () => {
    const s = source();
    s.version = { value: null, source: 'UNAVAILABLE' };
    assert.equal(buildMultiSuiteDashboard(s).version.value, null);
});
test('MSD-006: rejects an ineligible execution', () => {
    const s = source();
    s.context.publicationEligible = false;
    assert.throws(() => buildMultiSuiteDashboard(s), /not eligible/);
});
test('MSD-007: rejects a foreign manifest', () => {
    const s = source();
    s.manifest.runAttempt = '1';
    assert.throws(() => buildMultiSuiteDashboard(s), /identity mismatch/);
});
test('MSD-008: rejects a missing required suite before publication', () => {
    const s = source();
    s.manifest.suites.pop();
    assert.throws(() => buildMultiSuiteDashboard(s), /Incomplete official manifest/);
});
test('MSD-009: rejects stale common summary identity', () => {
    const s = source();
    s.manifest.suites[1].standardizedReport.commonSummary.execution.commitSha = 'b'.repeat(40);
    assert.throws(() => buildMultiSuiteDashboard(s), /Invalid common summary/);
});
test('MSD-010: rejects inconsistent suite metrics', () => {
    const s = source();
    s.manifest.suites[0].standardizedReport.commonSummary.metrics.passed = 1;
    assert.throws(() => buildMultiSuiteDashboard(s), /Suite metric mismatch/);
});
test('MSD-011: missing browser suite suppresses aggregate, preserves other suites', () => {
    const d = build();
    d.suites.pop();
    const result = readMultiSuiteDashboard(d);
    assert.equal(result.state, 'PARTIAL');
    assert.equal(result.availableSuites, 2);
    assert.equal(result.overall, null);
    assert.equal(result.suites[0].metrics.total, 10);
    assert.equal(result.suites[2].available, false);
});
test('MSD-012: foreign browser suite is unavailable', () => {
    const d = build();
    d.suites[0].execution.runAttempt = '1';
    const result = readMultiSuiteDashboard(d);
    assert.equal(result.availableSuites, 2);
    assert.equal(result.overall, null);
});
test('MSD-013: duplicate browser suite is unavailable', () => {
    const d = build();
    d.suites.push(d.suites[0]);
    assert.equal(readMultiSuiteDashboard(d).availableSuites, 2);
});
test('MSD-014: rejects malformed counts without inventing zeros', () => {
    const d = build();
    d.suites[1].metrics.total = null;
    assert.equal(readMultiSuiteDashboard(d).suites[1].available, false);
    assert.equal(readMultiSuiteDashboard(d).overall, null);
});
test('MSD-015: altered aggregate is not displayed', () => {
    const d = build();
    d.overall.total++;
    assert.equal(readMultiSuiteDashboard(d).state, 'PARTIAL');
    assert.equal(readMultiSuiteDashboard(d).overall, null);
});
test('MSD-016: missing or unavailable root renders unavailable', () => {
    for (const value of [null, {}, { available: false }, []]) {
        const d = readMultiSuiteDashboard(value);
        assert.equal(d.state, 'UNAVAILABLE');
        assert.equal(d.availableSuites, 0);
        assert.equal(d.overall, null);
    }
});
test('MSD-017: deterministic staging output and existing E2E analytics are validated', t => {
    const f = stage(t);
    processDashboard(f.args);
    processDashboard({ ...f.args, check: true });
    const legacy = read(f.legacy);
    assert.equal(legacy.metrics.total, 10);
    assert.equal(legacy.applicationHealth.applications[0].application, 'SauceDemo');
    assert.equal(legacy.applicationHealth.applications[0].passRate, 80);
    assert.equal(legacy.metrics.testStabilityIndex, null);
    assert.equal(validateDashboardData(legacy).valid, true);
    assert.doesNotThrow(() => validateDashboardIdentity(legacy, f.identity, Date.now(), f.manifest.suites[0].metrics));
    assert.doesNotMatch(JSON.stringify(legacy), /Private raw test detail/);
    assert.equal(read(f.multi).overall.total, 35);
});
test('MSD-018: staging check detects modified public dataset', t => {
    const f = stage(t);
    processDashboard(f.args);
    const d = read(f.multi);
    d.overall.passRate = 100;
    put(f.multi, d);
    assert.throws(() => processDashboard({ ...f.args, check: true }), /does not match official manifest/);
});
test('MSD-019: stale available legacy dashboard must never be restamped', t => {
    const f = stage(t);
    const existing = read(f.legacy);
    existing.availability.analytics = true;
    existing.availability.dashboard = true;
    existing.execution.runAttempt = '1';
    put(f.legacy, existing);
    assert.throws(() => processDashboard(f.args), /execution identity mismatch/);
});
test('MSD-020: rejects stale analytics source', t => {
    const f = stage(t);
    const data = read(f.analyticsFile);
    data.execution.runId = '456';
    put(f.analyticsFile, data);
    assert.throws(() => processDashboard(f.args), /analytics unavailable/);
});
test('MSD-021: rejects inconsistent application rows', t => {
    const f = stage(t);
    const data = read(f.analyticsFile);
    data.applications[0].passed--;
    assert.throws(() => projectApplications(data.applications, f.manifest.suites[0].metrics), /Invalid application metrics/);
});
test('MSD-022: preserves richer current application data and quality analytics', t => {
    const f = stage(t);
    processDashboard(f.args);
    const d = read(f.legacy);
    d.applicationHealth.applications[0].moduleHealthScore = 90;
    d.availability.qualityScoring = true;
    d.metrics.qualityScore = 85;
    d.metricAvailability.qualityScore = true;
    put(f.legacy, d);
    processDashboard(f.args);
    assert.equal(read(f.legacy).metrics.qualityScore, 85);
    assert.equal(read(f.legacy).applicationHealth.applications[0].moduleHealthScore, 90);
});
test('MSD-023: highest reachable stable tag excludes prerelease and unreachable tags', t => {
    const dir = temp(t);
    const git = args => execFileSync('git', args, { cwd: dir, encoding:'utf8', stdio:['ignore','pipe','pipe'] }).trim();
    git(['init']);
    git(['-c','user.name=QA','-c','user.email=qa@example.invalid','commit','--allow-empty','-m','base']);
    git(['tag','v0.7.0']);
    git(['tag','v0.7.1']);
    git(['tag','v9.0.0-beta']);
    const sha = git(['rev-parse','HEAD']);
    git(['-c','user.name=QA','-c','user.email=qa@example.invalid','commit','--allow-empty','-m','future']);
    git(['tag','v9.0.0']);
    git(['checkout','--detach',sha]);
    assert.deepEqual(resolveVersion(dir, { commitSha: sha, executionType:'SCHEDULED' }),
        { value:'v0.7.1', source:'REACHABLE_STABLE_TAG' });
});
test('MSD-024: rejects changed public application counts', t => {
    const f = stage(t);
    processDashboard(f.args);
    const legacy = read(f.legacy);
    legacy.applicationHealth.applications[0].passRate = 100;
    put(f.legacy, legacy);
    assert.throws(() => processDashboard({ ...f.args, check: true }), /Application dashboard metric mismatch/);
});
