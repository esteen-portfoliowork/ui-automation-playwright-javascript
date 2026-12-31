// Read-only cross-validation of official source evidence and the assembled site.
// No history write or Pages deployment is performed here.
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { createHash } = require('node:crypto');
const {
    SUITE_IDS, createPublicationIdentity, validateSuiteConfiguration,
    readSuiteMetrics
} = require('../core/suite-execution');
const { evaluatePublicationEligibility } = require('../core/reporting-publication-policy');
const {
    readStandardizedEndToEndReport,
    readStandardizedIntegrationReport,
    readStandardizedPortalReport,
    validateSuiteResult
} = require('./generate-multi-suite-manifest');
const { readEndToEndAnalytics } = require('../core/end-to-end-reporting');
const { validateDetailedEvidence } = require('./detailed-suite-reports');
const { validateStore } = require('../core/persistent-history');
const { readSuiteHistoricalData } = require('../core/historical-data');
const { createSuiteHistoricalRecord } = require('../core/suite-history');
const { getArchiveFilename } = require('../core/release-archive');
const { buildReleaseArchiveCatalog } = require('../core/release-archive-catalog');
const { generateSuiteTrend } = require('../analytics/generate-suite-historical-trends');

// ---------- Individual Test Evidence ----------

const {
    buildIndividualTestResults
} = require('./individual-test-results');

const {
    readPlaywrightIndividualResults
} = require('./playwright-individual-results');

const {
    extractNodeTests
} = require('./node-individual-results');

const {
    readStructuredResults
} = require('../core/reporting-integration-results');

const STANDARDIZED = {
    'end-to-end': ['end-to-end-report.json', readStandardizedEndToEndReport],
    'reporting-integration': ['reporting-integration-report.json', readStandardizedIntegrationReport],
    'reporting-portal': ['reporting-portal-report.json', readStandardizedPortalReport]
};
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function requireThat(condition, message) {
    if (!condition) throw new Error(message);
}
function equal(actual, expected, message) {
    requireThat(isDeepStrictEqual(actual, expected), message);
}
function readJson(file) {
    const stat = fs.lstatSync(file);
    requireThat(stat.isFile() && stat.size > 0, 'Missing or unsafe JSON file: ' + path.basename(file));
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        throw new Error('Malformed JSON: ' + path.basename(file));
    }
}
function time(value, label, now) {
    requireThat(typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
        Date.parse(value) <= now + 5 * 60 * 1000, 'Invalid timestamp: ' + label);
    return Date.parse(value);
}
function matchIdentity(data, identity, label) {
    requireThat(isObject(data), 'Missing ' + label);
    for (const [key, value] of Object.entries(identity)) {
        requireThat(data[key] === value, label + ' identity mismatch: ' + key);
    }
}
function validateSourceContext({ context, expectedWorkflow, policyConfig, eventPayload }) {
    const identity = createPublicationIdentity(context);
    for (const key of ['repository', 'runId', 'runAttempt', 'commitSha', 'runNumber', 'eventName', 'ref']) {
        requireThat(expectedWorkflow?.[key] != null && String(expectedWorkflow[key]).length > 0 &&
            String(context[key]) === String(expectedWorkflow[key]), 'Source workflow identity mismatch: ' + key);
    }
    requireThat(expectedWorkflow.workflow === '📊 Official Reporting Execution' &&
        context.workflow === expectedWorkflow.workflow, 'Unexpected source workflow.');
    equal(identity.publicationId, context.repository.split('/').pop() + '-' +
        identity.runId + '-' + identity.runAttempt, 'Publication ID mismatch.');
    equal(context.executionSettings, policyConfig.execution, 'Official execution settings mismatch.');
    requireThat(context.officialReportingEligible === true && context.publicationEligible === true &&
        context.historicalRetentionEligible === true, 'Source workflow is not eligible for publication.');
    const decision = evaluatePublicationEligibility({
        executionContext: { ...context, eventPayload },
        config: policyConfig
    });
    requireThat(decision.officialReportingEligible && decision.publicationEligible &&
        decision.historicalRetentionEligible, 'Source workflow is not eligible for publication.');
    equal(context.publicationPolicy, decision, 'Source publication policy mismatch.');
    return { identity, decision };
}

function validateManifest(manifest, identity, decision, now) {
    matchIdentity(manifest, identity, 'Manifest');
    equal(manifest.publicationPolicy, decision, 'Manifest publication policy mismatch.');
    requireThat(manifest.schemaVersion === '1.0.0' &&
        manifest.commonSummarySchemaVersion === '1.0.0' &&
        manifest.publicationEligible === true && manifest.historicalRetentionEligible === true &&
        manifest.complete === true && manifest.reportingDataAvailable === true &&
        manifest.readyForReportingValidation === true &&
        ['PASSED', 'FAILED'].includes(manifest.status) &&
        Array.isArray(manifest.suites) && manifest.suites.length === SUITE_IDS.length,
    'Manifest is incomplete or invalid.');
    time(manifest.generatedAt, 'manifest', now);
    for (const id of SUITE_IDS) {
        requireThat(manifest.suites.filter(suite => suite?.suiteId === id).length === 1,
            'Missing or duplicate suite: ' + id);
    }
    const failed = manifest.suites.filter(s => s.status === 'FAILED').length;
    requireThat(manifest.suites.every(s => ['PASSED', 'FAILED'].includes(s.status)),
        'Incomplete or infrastructure-failed suite.');
    equal(manifest.status, failed ? 'FAILED' : 'PASSED', 'Manifest test status mismatch.');
    equal(manifest.summary, { totalSuites: 3, passedSuites: 3 - failed, failedSuites: failed,
        errorSuites: 0, skippedSuites: 0, cancelledSuites: 0 }, 'Manifest suite totals mismatch.');
}

// ---------- Validate Normalized Individual Test Evidence ----------

function validateIndividualEvidence({
    suite,
    artifact,
    identity
}) {

    const individualFile = path.join(
        artifact,
        'individual-test-results.json'
    );

    requireThat(
        fs.existsSync(individualFile),
        'Missing individual test evidence: ' + suite.id
    );

    const actual = readJson(individualFile);

    const nativeFile = path.join(
        artifact,
        suite.reportFile
    );

    let runner;
    let tests;

    if (suite.runner === 'playwright') {

        runner = 'PLAYWRIGHT';

        tests = readPlaywrightIndividualResults(
            nativeFile
        );

    } else if (suite.runner === 'node') {

        runner = 'NODE_TEST';

        const structuredReport =
            readStructuredResults(nativeFile);

        tests = extractNodeTests(
            structuredReport.tests
        );

    } else {

        throw new Error(
            'Unsupported individual evidence runner: ' +
            suite.id
        );
    }

    // Reconstruct expected evidence directly from
    // the original native test report.

    const expected = buildIndividualTestResults({

        suiteId: suite.id,

        runner,

        identity,

        tests
    });

    // Validate execution identity independently.

    matchIdentity(

        actual.identity,

        identity,

        'Individual test evidence: ' + suite.id
    );

    // Reject missing or additional test records.

    requireThat(

        Array.isArray(actual.tests) &&

        actual.tests.length === expected.tests.length,

        'Individual test count mismatch: ' + suite.id
    );

    // Reject altered statuses, durations, identifiers,
    // unsupported fields and other evidence differences.

    equal(

        actual,

        expected,

        'Individual test evidence differs from native results: ' +
        suite.id
    );

    return true;
}

function validateNativeSuite({ suite, artifact, context, identity, entry, manifestTime, now }) {
    const result = readJson(path.join(artifact, 'suite-result.json'));
    validateSuiteResult(result, identity);
    requireThat(result.suiteId === suite.id && result.schemaVersion === '1.0.0' &&
        result.runner === suite.runner && ['PASSED', 'FAILED'].includes(result.status) &&
        result.report?.available === true && result.report.file === suite.reportFile &&
        result.report.format === suite.reportFormat && result.error == null,
    'Invalid completed suite result: ' + suite.id);
    // The aggregation stage adds only standardizedReport to a complete suite.
    const { standardizedReport, ...manifestResult } = entry;
    equal(manifestResult, result, 'Manifest/result mismatch: ' + suite.id);
    const metrics = readSuiteMetrics(suite, path.join(artifact, suite.reportFile));
    equal(metrics, result.metrics, 'Native result metrics mismatch: ' + suite.id);
    requireThat(metrics.executed > 0, 'No executed tests: ' + suite.id);
    // ---------- Normalized Individual Test Evidence ----------

    validateIndividualEvidence({

        suite,

        artifact,

        identity
    });
    if (suite.id === 'reporting-integration') {
        requireThat(metrics.cancelled === 0 && metrics.executionErrorCount === 0 &&
            metrics.ordinaryFailed === metrics.failed, 'Integration infrastructure failure.');
    }
    const start = time(result.startedAt, suite.id + ' start', now);
    const end = time(result.completedAt, suite.id + ' completion', now);
    requireThat(end >= start && end <= manifestTime &&
        Number.isFinite(result.durationMs) && result.durationMs >= 0,
    'Invalid suite timing: ' + suite.id);

    const [fileName, reader] = STANDARDIZED[suite.id];
    const standardized = reader({ artifactDirectory: artifact, suiteResult: result, context });
    requireThat(standardized.available === true && standardized.ready === true &&
        standardizedReport?.available === true && standardizedReport.ready === true &&
        standardizedReport.relativePath === fileName &&
        standardizedReport.artifactName === 'official-suite-' + suite.id + '-attempt-' + identity.runAttempt,
    'Standardized evidence unavailable or invalid: ' + suite.id);
    equal(standardized.commonSummary, standardizedReport.commonSummary,
        'Standardized summary mismatch: ' + suite.id);
    const reportTime = time(standardized.commonSummary.generatedAt, suite.id + ' report', now);
    requireThat(reportTime >= end && reportTime <= manifestTime, 'Stale suite report: ' + suite.id);
    // The existing E2E reader checks presence of analytics.json; revalidate its
    // identity and aggregate counts against the native results at publication.
    if (suite.id === 'end-to-end') {
        const analytics = readEndToEndAnalytics(path.join(artifact, 'analytics.json'), identity, metrics);
        requireThat(analytics.available === true, 'Stale or invalid End-to-End analytics.');
    }
    const reportDirectory = validateDetailedEvidence(artifact, suite.id);
    if (suite.runner === 'playwright') {
        const statistic = readJson(path.join(reportDirectory, 'widgets/summary.json')).statistic;
        requireThat(statistic.total === metrics.total, 'Allure total differs from native suite: ' + suite.id);
    }
    if (suite.rawReportFile) {
        const raw = path.join(artifact, suite.rawReportFile);
        requireThat(fs.lstatSync(raw).isFile() && fs.statSync(raw).size > 0,
            'Missing raw suite evidence: ' + suite.id);
    }
    return { result, summary: standardized.commonSummary, reportDirectory };
}

// Compare full generated HTML trees, including widgets and attachments.
function inventory(root) {
    const entries = [];
    function visit(directory, prefix = '') {
        requireThat(fs.lstatSync(directory).isDirectory(), 'Unsafe report directory.');
        for (const name of fs.readdirSync(directory).sort()) {
            const file = path.join(directory, name);
            const relative = prefix + name;
            const stat = fs.lstatSync(file);
            if (stat.isDirectory()) visit(file, relative + '/');
            else {
                requireThat(stat.isFile(), 'Unsafe report file: ' + relative);
                entries.push([relative, createHash('sha256').update(fs.readFileSync(file)).digest('hex')]);
            }
        }
    }
    visit(root);
    return entries;
}

function validateStagedCatalog({ catalog, identity, manifest, suites, stage }) {
    matchIdentity(catalog, identity, 'Detailed catalog');
    requireThat(catalog.schemaVersion === '1.0.0' && catalog.available === true &&
        catalog.status === manifest.status && catalog.generatedAt === manifest.generatedAt &&
        Array.isArray(catalog.reports) && catalog.reports.length === SUITE_IDS.length,
    'Invalid or stale detailed report catalog.');
    for (const { result, reportDirectory } of suites) {
        const id = result.suiteId;
        const matches = catalog.reports.filter(r => r?.suiteId === id);
        requireThat(matches.length === 1, 'Missing or duplicate detailed report: ' + id);
        const entry = matches[0];
        requireThat(entry.format === (id === 'reporting-integration' ? 'NODE_HTML' : 'ALLURE') &&
            entry.url === 'reports/' + id + '/index.html' &&
            entry.status === result.status && entry.completedAt === result.completedAt &&
            entry.total === result.metrics.total && entry.failed === result.metrics.failed,
        'Detailed catalog does not match source results: ' + id);
        equal(inventory(path.join(stage, 'reports', id)), inventory(reportDirectory),
            'Published report tree differs from official artifact: ' + id);
    }
}

function validateDashboardIdentity(dashboard, identity, now = Date.now(), endToEndMetrics = null, earliest = null) {
    requireThat(dashboard?.schemaVersion === '1.0.0' &&
        isObject(dashboard.availability) && isObject(dashboard.metrics) &&
        isObject(dashboard.metricAvailability) && isObject(dashboard.execution) &&
        Object.values(dashboard.availability).every(v => typeof v === 'boolean') &&
        typeof dashboard.availability.dashboard === 'boolean',
    'Invalid dashboard availability structure.');
    const generated = time(dashboard.generatedAt, 'dashboard', now);
    if (earliest !== null) requireThat(generated >= Date.parse(earliest), 'Stale dashboard timestamp.');
    // The legacy generator uses null for an unavailable governance source.
    if (dashboard.releaseGovernance == null) {
        requireThat(dashboard.availability.releaseGovernance === false,
            'Missing available governance evidence.');
    } else {
        requireThat(dashboard.releaseGovernance.deploymentAuthorization === false &&
            dashboard.releaseGovernance.automaticDeployment === false,
        'Invalid dashboard governance configuration.');
    }
    const availableSources = Object.entries(dashboard.availability)
        .some(([key, value]) => key !== 'dashboard' && value === true);
    equal(dashboard.availability.dashboard, availableSources, 'Dashboard availability mismatch.');
    equal(Object.keys(dashboard.metricAvailability).sort(), Object.keys(dashboard.metrics).sort(),
        'Dashboard metric availability fields mismatch.');
    for (const key of ['total', 'executed', 'passed', 'failed', 'flaky', 'skipped']) {
        requireThat(Object.hasOwn(dashboard.metrics, key), 'Required dashboard metric missing: ' + key);
        if (dashboard.metricAvailability[key]) {
            const value = dashboard.metrics[key];
            requireThat(Number.isSafeInteger(value) && value >= 0, 'Invalid dashboard count: ' + key);
            if (endToEndMetrics) equal(value, endToEndMetrics[key], 'Dashboard count mismatch: ' + key);
        }
    }
    for (const [key, flag] of Object.entries(dashboard.metricAvailability)) {
        requireThat(typeof flag === 'boolean' && Object.hasOwn(dashboard.metrics, key) &&
            (flag ? dashboard.metrics[key] != null : dashboard.metrics[key] === null),
        'Metric availability mismatch: ' + key);
    }
    if (!availableSources) {
        requireThat(Object.values(dashboard.metrics).every(value => value === null),
            'Unavailable dashboard contains fabricated metrics.');
    } else {
        // Do not retrofit identity onto a stale fixture. The official producer
        // must supply the complete identity after checking the actual sources.
        matchIdentity(dashboard.execution, identity, 'Dashboard');
    }
}

function validateHistory({ snapshotDir, trends, releaseCatalog, identity, summaries, now }) {
    const storeFile = path.join(snapshotDir, 'official-history-store.json');
    const store = readJson(storeFile);
    validateStore(store, identity.repository);
    time(store.updatedAt, 'historical storage', now);
    const record = store.archives.find(r => r.runId === identity.runId);
    requireThat(record && record.schemaVersion === '2.0.0', 'Current official run missing from retained history.');
    for (const key of ['repository', 'commitSha', 'executionType', 'releaseTag']) {
        equal(record[key], identity[key], 'Historical run identity mismatch: ' + key);
    }
    requireThat(BigInt(record.runAttempt) <= BigInt(identity.runAttempt), 'Historical attempt is newer than publication.');
    const expected = summaries.map(createSuiteHistoricalRecord);
    if (record.runAttempt === identity.runAttempt) {
        matchIdentity(record, identity, 'Retained history');
        for (const item of expected) {
            equal(record.suiteHistory.find(r => r.suiteId === item.suiteId), item,
                'Retained historical suite mismatch: ' + item.suiteId);
        }
    }
    // A rerun can legitimately retain the first valid historical attempt.
    const retainedAttempt = record.runAttempt;
    const source = readSuiteHistoricalData(storeFile);
    requireThat(source.valid && source.available, 'Invalid historical series.');
    requireThat(trends?.schemaVersion === '1.0.0', 'Invalid historical trends schema.');
    time(trends.generatedAt, 'historical trends', now);
    requireThat(Date.parse(trends.generatedAt) >= Date.parse(store.updatedAt),
        'Historical trends predate the retained snapshot.');
    equal(trends.history, { available: source.available, reason: source.reason,
        excludedLegacyRecords: source.excludedLegacyRecords }, 'Historical availability mismatch.');
    const expectedTrends = Object.fromEntries(SUITE_IDS.map(id => [
        id, Object.fromEntries([['all', 'ALL'], ['scheduled', 'SCHEDULED'], ['release', 'RELEASE_TAG']]
            .map(([key, executionType]) => [key, generateSuiteTrend({
                records: source.records, suiteId: id, executionType, limit: 30
            })]))
    ]));
    equal(trends.suites, expectedTrends, 'Historical trends do not match the retained snapshot.');

    const releaseDirectory = path.join(snapshotDir, 'release-archives');
    const archives = fs.existsSync(releaseDirectory)
        ? fs.readdirSync(releaseDirectory).filter(name => name.endsWith('.json')).map(name => {
            const archive = readJson(path.join(releaseDirectory, name));
            equal(name, getArchiveFilename(archive.releaseTag), 'Release archive filename mismatch.');
            return archive;
        }) : [];
    time(releaseCatalog?.generatedAt, 'release archive catalog', now);
    requireThat(Date.parse(releaseCatalog.generatedAt) >= Date.parse(store.updatedAt),
        'Release archive catalog predates the retained snapshot.');
    const expectedCatalog = buildReleaseArchiveCatalog({
        archives, repository: identity.repository, generatedAt: releaseCatalog.generatedAt
    });
    equal(releaseCatalog, expectedCatalog, 'Release archive catalog does not match retained evidence.');
    if (identity.executionType === 'RELEASE_TAG') {
        const release = archives.find(a => a.releaseTag === identity.releaseTag);
        requireThat(release && release.commitSha === identity.commitSha,
            'Current release is missing or has a different commit.');
        if (release.publicationId === identity.publicationId) {
            for (const item of expected) {
                equal(release.history.suiteHistory.find(r => r.suiteId === item.suiteId), item,
                    'Release archive suite mismatch: ' + item.suiteId);
            }
        }
    }
    return { retainedAttempt, releaseCount: archives.length, recordCount: source.records.length };
}

function validatePublicationEvidence({ rootDir, expectedWorkflow, eventPayload, now = Date.now(), onCheck = () => {} }) {
    const output = path.join(rootDir, 'official-reporting-results');
    const stage = path.join(output, 'pages');
    const context = readJson(path.join(output, 'execution-context.json'));
    const { identity, decision } = validateSourceContext({
        context, expectedWorkflow,
        policyConfig: readJson(path.join(rootDir, '.github/config/official-reporting.json')),
        eventPayload
    });
    onCheck('SOURCE_ELIGIBILITY');
    const manifest = readJson(path.join(output, 'multi-suite-manifest.json'));
    validateManifest(manifest, identity, decision, now);
    const config = validateSuiteConfiguration(readJson(path.join(rootDir, '.github/config/reporting-suites.json')));
    const suites = config.suites.map(suite => validateNativeSuite({
        suite, context, identity,
        entry: manifest.suites.find(s => s.suiteId === suite.id),
        artifact: path.join(output, 'downloaded-suites', 'official-suite-' + suite.id + '-attempt-' + identity.runAttempt),
        manifestTime: Date.parse(manifest.generatedAt), now
    }));
    onCheck('NATIVE_AND_STANDARDIZED_SUITE_EVIDENCE');
    onCheck('NORMALIZED_INDIVIDUAL_TEST_EVIDENCE');
    validateStagedCatalog({
        catalog: readJson(path.join(stage, 'data/detailed-reports.json')),
        identity, manifest, suites, stage
    });
    const dashboard = readJson(path.join(stage, 'data/dashboard.json'));
    const endToEnd = suites.find(s => s.result.suiteId === 'end-to-end').result;
    validateDashboardIdentity(dashboard, identity, now, endToEnd.metrics, endToEnd.completedAt);
    onCheck('STAGED_REPORTS_AND_DASHBOARD');
    const trends = readJson(path.join(output, 'historical-trends/suite-historical-trends.json'));
    const releases = readJson(path.join(output, 'release-archives/release-archives.json'));
    equal(readJson(path.join(stage, 'data/release-archives.json')), releases, 'Staged release catalog differs from source.');
    const stagedTrends = path.join(stage, 'data/suite-historical-trends.json');
    // If the portal already publishes trends, compare the published dataset.
    if (fs.existsSync(stagedTrends)) equal(readJson(stagedTrends), trends, 'Staged trends differ from source.');
    const history = validateHistory({
        snapshotDir: path.join(output, 'publication-history-snapshot'),
        trends, releaseCatalog: releases, identity,
        summaries: suites.map(s => s.summary), now
    });
    onCheck('STRUCTURED_HISTORY_AND_RELEASE_ARCHIVES');
    return {
        schemaVersion: '1.0.0', ...identity,
        validatedAt: new Date(now).toISOString(),
        manifestGeneratedAt: manifest.generatedAt,
        evidenceStatus: 'VALID', testStatus: manifest.status,
        dashboardAvailable: dashboard.availability.dashboard,
        history,
        suites: suites.map(({ summary }) => ({
            suiteId: summary.suiteId, status: summary.status, metrics: summary.metrics
        }))
    };
}

if (require.main === module) {
    const rootDir = path.resolve(__dirname, '../../..');
    const output = path.join(rootDir, 'official-reporting-results');
    const diagnostics = path.join(output, 'publication-validation.json');
    const checks = [];
    let result;
    try {
        requireThat(process.env.GITHUB_ACTIONS === 'true', 'Official publication requires GitHub Actions.');
        result = validatePublicationEvidence({
            rootDir,
            eventPayload: readJson(process.env.GITHUB_EVENT_PATH),
            expectedWorkflow: {
                workflow: process.env.GITHUB_WORKFLOW,
                repository: process.env.GITHUB_REPOSITORY,
                runId: process.env.GITHUB_RUN_ID,
                runAttempt: process.env.GITHUB_RUN_ATTEMPT,
                commitSha: process.env.SOURCE_SHA,
                runNumber: process.env.GITHUB_RUN_NUMBER,
                eventName: process.env.GITHUB_EVENT_NAME,
                ref: process.env.GITHUB_REF
            },
            onCheck: check => checks.push(check)
        });
        // Validation evidence, not a claim of successful deployment.
        fs.writeFileSync(path.join(output, 'pages/data/publication.json'), JSON.stringify(result, null, 2) + '\n');
        fs.writeFileSync(diagnostics, JSON.stringify({ ...result, checks }, null, 2) + '\n');
        console.log('Publication evidence valid; test outcome: ' + result.testStatus);
    } catch (error) {
        fs.mkdirSync(output, { recursive: true });
        // CI-only diagnostic. Never copy this file or arbitrary exception text into Pages.
        fs.writeFileSync(diagnostics, JSON.stringify({
            schemaVersion: '1.0.0', evidenceStatus: 'INVALID', testStatus: null,
            runId: process.env.GITHUB_RUN_ID ?? null,
            runAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
            checks, reason: error.message
        }, null, 2) + '\n');
        console.error('Publication evidence rejected: ' + error.message);
        process.exitCode = 1;
    }
}

module.exports = {

    validateSourceContext,

    validateManifest,

    validateNativeSuite,

    validateIndividualEvidence,

    validateStagedCatalog,

    validateDashboardIdentity,

    validateHistory,

    validatePublicationEvidence,

    inventory
};