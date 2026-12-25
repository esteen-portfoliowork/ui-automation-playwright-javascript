// Build a fresh Pages artifact from the current eligible official attempt.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { SUITE_IDS, createPublicationIdentity } = require('../core/suite-execution');
const { validateSuiteResult } = require('./generate-multi-suite-manifest');
const { readJson, validateDetailedEvidence } = require('./detailed-suite-reports');
const { buildDashboardData } = require('./generate-dashboard-data');

const DETAILS = {
    'end-to-end': { title: 'End-to-End', format: 'ALLURE' },
    'reporting-integration': { title: 'Reporting Integration', format: 'NODE_HTML' },
    'reporting-portal': { title: 'Reporting Portal', format: 'ALLURE' }
};

// ---------- Publication File Safety ----------

const FORBIDDEN_PUBLICATION_NAMES = new Set([
    '.git',
    '.github',
    'node_modules',
    '.env',
    '.npmrc',
    '.git-credentials',
    'credentials.json'
]);

function validatePublicationFileName(source) {

    const name = path.basename(source).toLowerCase();

    if (
        FORBIDDEN_PUBLICATION_NAMES.has(name) ||
        name.startsWith('.env.')
    ) {
        throw new Error(
            'Forbidden publication file or directory: ' + source
        );
    }
}

// ---------- Safe Directory Copy ----------

function copyTree(source, destination) {

    validatePublicationFileName(source);

    const stat = fs.lstatSync(source);

    if (stat.isSymbolicLink()) {
        throw new Error(
            'Symbolic links are not allowed in publication: ' +
            source
        );
    }

    if (stat.isDirectory()) {
        fs.mkdirSync(destination, {
            recursive: true
        });

        for (const name of fs.readdirSync(source)) {
            copyTree(
                path.join(source, name),
                path.join(destination, name)
            );
        }

        return;
    }

    if (stat.isFile()) {
        fs.copyFileSync(
            source,
            destination
        );
        return;
    }

    throw new Error(
        'Unsafe publication file: ' + source
    );
}

function prepareOfficialReportSite({ rootDir, expectedIdentity }) {
    const root = path.join(rootDir, 'official-reporting-results');
    const context = readJson(path.join(root, 'execution-context.json'));
    const identity = createPublicationIdentity(context);
    for (const key of ['repository', 'runId', 'runAttempt', 'commitSha']) {
        if (!expectedIdentity?.[key] || identity[key] !== String(expectedIdentity[key])) {
            throw new Error('Current workflow identity mismatch: ' + key);
        }
    }
    const manifest = readJson(path.join(root, 'multi-suite-manifest.json'));
    for (const [key, value] of Object.entries(identity)) {
        if (manifest[key] !== value) throw new Error('Manifest identity mismatch: ' + key);
    }
    if (manifest.schemaVersion !== '1.0.0' ||
        manifest.publicationEligible !== true || manifest.complete !== true ||
        manifest.reportingDataAvailable !== true || manifest.readyForReportingValidation !== true ||
        !['PASSED', 'FAILED'].includes(manifest.status) ||
        !Array.isArray(manifest.suites) || manifest.suites.length !== SUITE_IDS.length ||
        !Number.isFinite(Date.parse(manifest.generatedAt))) {
        throw new Error('Official manifest is not ready for report publication.');
    }

    const archives = readJson(path.join(root, 'release-archives', 'release-archives.json'));
    if (archives.schemaVersion !== '1.0.0' || archives.available !== true ||
        archives.repository !== identity.repository || !Array.isArray(archives.releases) ||
        archives.totalReleases !== archives.releases.length) {
        throw new Error('Official release archive catalog is invalid.');
    }

    const reports = [];
    const sources = [];
    for (const suiteId of SUITE_IDS) {
        const matches = manifest.suites.filter(suite => suite.suiteId === suiteId);
        if (matches.length !== 1) throw new Error('Missing or duplicate manifest suite: ' + suiteId);
        const entry = matches[0];
        const artifact = path.join(root, 'downloaded-suites',
            'official-suite-' + suiteId + '-attempt-' + identity.runAttempt);
        const suite = readJson(path.join(artifact, 'suite-result.json'));
        validateSuiteResult(entry, identity);
        validateSuiteResult(suite, identity);
        if (suite.suiteId !== suiteId ||
            !['PASSED', 'FAILED'].includes(suite.status) ||
            entry.status !== suite.status || entry.standardizedReport?.ready !== true ||
            !Number.isFinite(Date.parse(suite.completedAt)) ||
            entry.completedAt !== suite.completedAt) {
            throw new Error('Suite is not ready for publication: ' + suiteId);
        }
        assert.deepStrictEqual(suite.metrics, entry.metrics, 'Suite metrics mismatch: ' + suiteId);
        const report = validateDetailedEvidence(artifact, suiteId);
        sources.push({ suiteId, report });
        reports.push({
            suiteId, ...DETAILS[suiteId], status: suite.status,
            completedAt: suite.completedAt,
            total: suite.metrics.total,
            failed: suite.metrics.failed,
            url: 'reports/' + suiteId + '/index.html'
        });
    }

    if ((reports.some(report => report.status === 'FAILED') ? 'FAILED' : 'PASSED') !== manifest.status) {
        throw new Error('Manifest overall status is inconsistent.');
    }

    // ---------- Website Source Validation ----------

const websiteSource = path.join(rootDir, 'site');

if (
    !fs.existsSync(websiteSource) ||
    !fs.lstatSync(websiteSource).isDirectory()
) {
    throw new Error(
        'Website source directory is missing or invalid.'
    );
}

const websiteEntryPoint = path.join(
    websiteSource,
    'index.html'
);

if (
    !fs.existsSync(websiteEntryPoint) ||
    !fs.lstatSync(websiteEntryPoint).isFile()
) {
    throw new Error(
        'Website entry point is missing or invalid.'
    );
}

// Reject committed or locally generated detailed reports.

const checkedInReports = path.join(
    websiteSource,
    'reports'
);

if (fs.existsSync(checkedInReports)) {
    throw new Error(
        'Unexpected checked-in reports directory.'
    );
}

// ---------- Prepare Fresh Pages Staging Directory ----------

const stage = path.join(root, 'pages');

if (fs.existsSync(stage)) {
    throw new Error(
        'Refusing to reuse existing Pages staging directory.'
    );
}

// Copy the dashboard website.

copyTree(
    websiteSource,
    stage
);

// ---------- Package Official Detailed Reports ----------

const publicReports = path.join(
    stage,
    'reports'
);

for (const { suiteId, report } of sources) {

    copyTree(
        report,
        path.join(publicReports, suiteId)
    );
}

    const catalog = {
        schemaVersion: '1.0.0', available: true,
        ...identity, generatedAt: manifest.generatedAt,
        status: manifest.status, reports
    };
    const dataDirectory = path.join(stage, 'data');
    fs.mkdirSync(dataDirectory, { recursive: true });
    // No official legacy dashboard dataset exists in this repository snapshot.
    // Replace any checked-in sample with explicit unavailable data. Do not
    // substitute fixture metrics or reports from a regular validation workflow.
    fs.writeFileSync(path.join(dataDirectory, 'dashboard.json'),
        JSON.stringify(buildDashboardData({}, {}), null, 2) + '\n');
    fs.writeFileSync(path.join(dataDirectory, 'release-archives.json'),
        JSON.stringify(archives, null, 2) + '\n');
    fs.writeFileSync(path.join(dataDirectory, 'detailed-reports.json'),
        JSON.stringify(catalog, null, 2) + '\n');
    return { stage, catalog };
}

if (require.main === module) {
    try {
        if (process.env.GITHUB_ACTIONS !== 'true') {
            throw new Error('Official deployment preparation requires GitHub Actions.');
        }
        const result = prepareOfficialReportSite({
            rootDir: path.resolve(__dirname, '../../..'),
            expectedIdentity: {
                repository: process.env.GITHUB_REPOSITORY,
                runId: process.env.GITHUB_RUN_ID,
                runAttempt: process.env.GITHUB_RUN_ATTEMPT,
                commitSha: process.env.SOURCE_SHA
            }
        });
        console.log('Prepared three detailed reports:', result.stage);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { prepareOfficialReportSite, copyTree };
