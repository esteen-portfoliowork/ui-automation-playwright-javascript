// Unified GitHub Pages Publication Validation

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

// ---------- Required Report Suites ----------

const REQUIRED_SUITES = [

    'end-to-end',
    'reporting-integration',
    'reporting-portal'
];

// ---------- Required Website Files ----------

const REQUIRED_WEBSITE_FILES = [

    'index.html',

    // ---------- Stylesheets ----------

    'assets/css/styles.css',
    'assets/css/dashboard.css',

    // ---------- Frontend Application ----------

    'assets/js/package.json',
    'assets/js/app.js',

    // ---------- Dashboard Modules ----------

    'assets/js/dashboard/data-utils.js',
    'assets/js/dashboard/dashboard-state.js',
    'assets/js/dashboard/dashboard-validation.js',
    'assets/js/dashboard/execution-charts.js',
    'assets/js/dashboard/module-analysis.js',
    'assets/js/dashboard/risk-analysis.js',
    'assets/js/dashboard/release-analysis.js',
    'assets/js/dashboard/release-archives.js',
    'assets/js/dashboard/detailed-reports.js',

    // ---------- Centralized Multi-Suite Dashboard ----------

    'assets/js/dashboard/multi-suite-contract.js',
    'assets/js/dashboard/multi-suite-dashboard.js',

    // ---------- Dedicated Suite Result Views ----------

    'assets/js/dashboard/suite-result-views.js',

    // ---------- Historical Execution and Release Reporting ----------

    'assets/js/dashboard/historical-execution-contract.js',
    'assets/js/dashboard/historical-execution-views.js',

    // ---------- Published Reporting Datasets ----------

    'data/dashboard.json',
    'data/release-archives.json',
    'data/detailed-reports.json',
    'data/multi-suite-dashboard.json',
    'data/suite-result-views.json',
    'data/historical-executions.json'

];

// ---------- JSON Utilities ----------

function readJson(file) {

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

// ---------- File Validation ----------

function requireFile(root, relativePath) {

    const file = path.join(
        root,
        relativePath
    );

    if (!fs.existsSync(file)) {

        throw new Error(
            `Required publication file missing: ${relativePath}`
        );
    }

    const stat = fs.lstatSync(file);

    if (
        !stat.isFile() ||
        stat.size === 0
    ) {

        throw new Error(
            `Invalid publication file: ${relativePath}`
        );
    }

    return file;
}

// ---------- Publication Tree Safety ----------

function validatePublicationTree(directory) {

    for (const entry of fs.readdirSync(directory)) {

        const target = path.join(
            directory,
            entry
        );

        const stat = fs.lstatSync(target);

        if (
            stat.isSymbolicLink() ||
            entry === '.git' ||
            entry === '.env' ||
            entry.startsWith('.env.') ||
            entry === 'node_modules'
        ) {

            throw new Error(
                `Unsafe publication entry: ${target}`
            );
        }

        if (stat.isDirectory()) {

            validatePublicationTree(target);

        } else if (!stat.isFile()) {

            throw new Error(
                `Unsupported publication entry: ${target}`
            );
        }
    }
}

// ---------- Archive Identity ----------

function archiveId(entry) {

    const runId = String(entry.runId);
    const attempt = String(entry.runAttempt);

    if (
        !/^[1-9]\d*$/.test(runId) ||
        !/^[1-9]\d*$/.test(attempt)
    ) {

        throw new Error(
            'Invalid historical archive identity.'
        );
    }

    return `run-${runId}-attempt-${attempt}`;
}

// ---------- Archive Integrity ----------

function createDirectoryInventory(root) {

    const inventory = {};

    function visit(directory, prefix = '') {

        for (const name of fs.readdirSync(directory)) {

            const relativePath = prefix
                ? `${prefix}/${name}`
                : name;

            const target = path.join(
                directory,
                name
            );

            const stat = fs.lstatSync(target);

            if (stat.isDirectory()) {

                visit(target, relativePath);

            } else if (stat.isFile()) {

                inventory[relativePath] = crypto

                    .createHash('sha256')

                    .update(
                        fs.readFileSync(target)
                    )

                    .digest('hex');

            } else {

                throw new Error(
                    `Unsafe archive entry: ${relativePath}`
                );
            }
        }
    }

    visit(root);

    return inventory;
}

// ---------- Detailed Report Validation ----------

function validateDetailedReports(
    stage,
    identity
) {

    const catalog = readJson(

        requireFile(
            stage,
            'data/detailed-reports.json'
        )
    );

    if (
        catalog.schemaVersion !== '1.0.0' ||
        catalog.available !== true ||
        !['PASSED', 'FAILED'].includes(catalog.status) ||
        !Number.isFinite(Date.parse(catalog.generatedAt)) ||
        !Array.isArray(catalog.reports) ||
        catalog.reports.length !== REQUIRED_SUITES.length
    ) {

        throw new Error(
            'Invalid detailed report publication catalog.'
        );
    }

    for (const [key, value] of Object.entries(identity)) {

        if (catalog[key] !== value) {

            throw new Error(
                `Detailed report publication identity mismatch: ${key}`
            );
        }
    }

    for (const suiteId of REQUIRED_SUITES) {

        const matches = catalog.reports.filter(

            report =>
                report.suiteId === suiteId
        );

        if (matches.length !== 1) {

            throw new Error(
                `Missing or duplicate report suite: ${suiteId}`
            );
        }

        const report = matches[0];

        const expectedUrl =
            `reports/${suiteId}/index.html`;

        if (report.url !== expectedUrl) {

            throw new Error(
                `Invalid report URL: ${suiteId}`
            );
        }

        requireFile(
            stage,
            expectedUrl
        );

        if (suiteId !== 'reporting-integration') {

            requireFile(

                stage,

                `reports/${suiteId}/widgets/summary.json`
            );
        }
    }

    return catalog;
}

// ---------- Dashboard Validation ----------

function validateDashboardIdentity(
    dashboard,
    identity
) {

    if (
        !dashboard ||
        typeof dashboard !== 'object' ||
        Array.isArray(dashboard)
    ) {

        throw new Error(
            'Invalid dashboard publication dataset.'
        );
    }

    if (dashboard.releaseGovernance == null) {

        if (
            dashboard.availability?.releaseGovernance !== false
        ) {
            throw new Error(
                'Missing available governance evidence.'
            );
        }

    } else if (

        dashboard.releaseGovernance.deploymentAuthorization !== false ||
        dashboard.releaseGovernance.automaticDeployment !== false

    ) {
        throw new Error(
            'Invalid dashboard governance configuration.'
        );
    }

    const availability = dashboard.availability;

    if (
        !availability ||
        typeof availability !== 'object' ||
        Array.isArray(availability)
    ) {

        throw new Error(
            'Dashboard availability metadata is missing.'
        );
    }

    const hasAvailableData = Object.values(
        availability
    ).some(value => value !== false);

    // An unavailable-state dashboard is permitted.
    // Available reporting data must belong to the
    // current official publication.

    if (hasAvailableData) {

        const execution = dashboard.execution;

        for (const key of [

            'runId',
            'runAttempt',
            'commitSha'

        ]) {

            if (
                !execution?.[key] ||
                String(execution[key]) !==
                    String(identity[key])
            ) {

                throw new Error(
                    `Dashboard publication identity mismatch: ${key}`
                );
            }
        }
    }
}

// ---------- Historical Archive Validation ----------

function validateHistoricalArchives({

    stage,
    storeDir,
    identity,
    retentionConfig

}) {

    const historyRoot = path.join(
        stage,
        'reports',
        'history'
    );

    requireFile(
        historyRoot,
        'index.html'
    );

    if (retentionConfig.enabled !== true) {

        // Disabled retention must not accidentally
        // publish old archive directories.

        const unexpected = fs.readdirSync(historyRoot)

            .filter(name =>
                name !== 'index.html'
            );

        if (unexpected.length > 0) {

            throw new Error(
                'Unexpected historical content while retention is disabled.'
            );
        }

        return 0;
    }

    const publicCatalog = readJson(

        requireFile(
            historyRoot,
            'archive-catalog.json'
        )
    );

    const storedCatalog = readJson(

        requireFile(
            storeDir,
            'archive-catalog.json'
        )
    );

    assert.deepStrictEqual(

        publicCatalog,

        storedCatalog,

        'Published historical catalog differs from persistent storage.'
    );

    if (
        publicCatalog.schemaVersion !== '1.0.0' ||
        !Array.isArray(publicCatalog.entries)
    ) {

        throw new Error(
            'Invalid historical publication catalog.'
        );
    }

    const entries = publicCatalog.entries;

    const ids = new Set();
    const runIds = new Set();
    const releaseTags = new Set();

    let scheduledCount = 0;
    let releaseCount = 0;

    for (const entry of entries) {

        if (entry.repository !== identity.repository) {

            throw new Error(
                'Historical archive repository mismatch.'
            );
        }

        const id = archiveId(entry);

        if (
            ids.has(id) ||
            runIds.has(String(entry.runId))
        ) {

            throw new Error(
                'Duplicate historical archive identity.'
            );
        }

        ids.add(id);
        runIds.add(String(entry.runId));

        if (entry.executionType === 'SCHEDULED') {

            scheduledCount++;

        } else if (entry.executionType === 'RELEASE_TAG') {

            if (
                typeof entry.releaseTag !== 'string' ||
                !/^v\d+\.\d+\.\d+$/.test(entry.releaseTag) ||
                releaseTags.has(entry.releaseTag)
            ) {

                throw new Error(
                    'Invalid or duplicate archived release tag.'
                );
            }

            releaseTags.add(entry.releaseTag);
            releaseCount++;

        } else {

            throw new Error(
                'Ineligible historical archive execution type.'
            );
        }

        const publicArchive = path.join(
            historyRoot,
            id
        );

        const storedArchive = path.join(
            storeDir,
            'archives',
            id
        );

        for (const suiteId of REQUIRED_SUITES) {

            requireFile(

                publicArchive,

                `${suiteId}/index.html`
            );

            requireFile(

                storedArchive,

                `${suiteId}/index.html`
            );
        }

        // Validate complete archived content,
        // not only the HTML entry point.

        assert.deepStrictEqual(

            createDirectoryInventory(publicArchive),

            createDirectoryInventory(storedArchive),

            `Archived report content mismatch: ${id}`
        );
    }

    if (
        scheduledCount >
            retentionConfig.scheduled.maxReports ||

        releaseCount >
            retentionConfig.release.maxReports
    ) {

        throw new Error(
            'Historical report retention limit exceeded.'
        );
    }

    const currentId = archiveId(identity);

    if (!ids.has(currentId)) {

        throw new Error(
            'Current publication is missing from historical archives.'
        );
    }

    // Ensure that the archived current report
    // matches the stable latest report.

    for (const suiteId of REQUIRED_SUITES) {

        assert.deepStrictEqual(

            createDirectoryInventory(

                path.join(
                    stage,
                    'reports',
                    suiteId
                )
            ),

            createDirectoryInventory(

                path.join(
                    historyRoot,
                    currentId,
                    suiteId
                )
            ),

            `Latest report and current archive differ: ${suiteId}`
        );
    }

    // Reject untracked or expired public archives.

    for (const name of fs.readdirSync(historyRoot)) {

        if (
            name === 'index.html' ||
            name === 'archive-catalog.json'
        ) {

            continue;
        }

        if (!ids.has(name)) {

            throw new Error(
                `Unexpected historical publication entry: ${name}`
            );
        }
    }

    return entries.length;
}

// ---------- Historical Execution Dataset Validation ----------

function validateHistoricalExecutionDataset(stage) {

    const dataset = readJson(

        requireFile(

            stage,

            'data/historical-executions.json'

        )
    );

    if (

        !dataset ||

        typeof dataset !== 'object' ||

        Array.isArray(dataset) ||

        dataset.schemaVersion !== '1.0.0' ||

        typeof dataset.available !== 'boolean' ||

        !Array.isArray(dataset.executions)

    ) {

        throw new Error(

            'Invalid historical execution publication dataset.'

        );
    }

    if (

        dataset.available === false &&

        dataset.executions.length !== 0

    ) {

        throw new Error(

            'Unavailable historical dataset contains execution records.'

        );
    }

    return dataset;
}

// ---------- Unified Publication Validation ----------

function validatePagesPublication({

    stage,
    context,
    expectedIdentity,
    storeDir,
    retentionConfig

}) {

    const identity =
        createPublicationIdentity(context);

    for (const key of [

        'repository',
        'runId',
        'runAttempt',
        'commitSha'

    ]) {

        if (
            !expectedIdentity?.[key] ||
            identity[key] !==
                String(expectedIdentity[key])
        ) {

            throw new Error(
                `Current workflow identity mismatch: ${key}`
            );
        }
    }

    validatePublicationTree(stage);

    for (const relativePath of REQUIRED_WEBSITE_FILES) {

        requireFile(
            stage,
            relativePath
        );
    }

    const frontendPackage = readJson(

        path.join(
            stage,
            'assets/js/package.json'
        )
    );

    if (frontendPackage.type !== 'module') {

        throw new Error(
            'Frontend package must declare ES module scope.'
        );
    }

    const dashboard = readJson(

        path.join(
            stage,
            'data/dashboard.json'
        )
    );

    validateDashboardIdentity(
        dashboard,
        identity
    );

    const releases = readJson(

        path.join(
            stage,
            'data/release-archives.json'
        )
    );

    if (
        releases.schemaVersion !== '1.0.0' ||
        releases.available !== true ||
        releases.repository !== identity.repository ||
        !Array.isArray(releases.releases) ||
        releases.totalReleases !== releases.releases.length
    ) {

        throw new Error(
            'Invalid release archive publication dataset.'
        );
    }

    const detailedReports = validateDetailedReports(

        stage,
        identity
    );

    const historicalReports = validateHistoricalArchives({

        stage,
        storeDir,
        identity,
        retentionConfig
    });

    // ---------- Historical Execution Dataset ----------

    const historicalExecutions =
        validateHistoricalExecutionDataset(stage);

    return {

        valid: true,

        publicationId:
            identity.publicationId,

        repository:
            identity.repository,

        runId:
            identity.runId,

        runAttempt:
            identity.runAttempt,

        executionType:
            identity.executionType,

        detailedReports:
            detailedReports.reports.length,

        historicalReports,

        // ---------- Historical Execution Reporting ----------

        historicalExecutionDataAvailable:
            historicalExecutions.available,

        historicalExecutionCount:
            historicalExecutions.executions.length
    };
}

// ---------- CLI Execution ----------

if (require.main === module) {

    try {

        if (process.env.GITHUB_ACTIONS !== 'true') {

            throw new Error(
                'Publication validation requires GitHub Actions.'
            );
        }

        const rootDir = path.resolve(
            __dirname,
            '../../..'
        );

        const output = path.join(
            rootDir,
            'official-reporting-results'
        );

        const {

            loadRetentionConfig

        } = require('./allure-history');

        const result = validatePagesPublication({

            stage:
                path.join(output, 'pages'),

            context:
                readJson(

                    path.join(
                        output,
                        'execution-context.json'
                    )
                ),

            expectedIdentity: {

                repository:
                    process.env.GITHUB_REPOSITORY,

                runId:
                    process.env.GITHUB_RUN_ID,

                runAttempt:
                    process.env.GITHUB_RUN_ATTEMPT,

                commitSha:
                    process.env.SOURCE_SHA
            },

            storeDir:
                path.join(
                    rootDir,
                    'allure-history-store'
                ),

            retentionConfig:
                loadRetentionConfig(rootDir)
        });

        console.log(
            JSON.stringify(result, null, 2)
        );

    } catch (error) {

        console.error(
            `Pages publication validation failed: ${error.message}`
        );

        process.exitCode = 1;
    }
}

module.exports = {

    REQUIRED_SUITES,
    REQUIRED_WEBSITE_FILES,
    requireFile,
    archiveId,
    validatePublicationTree,
    createDirectoryInventory,
    validateDetailedReports,
    validateDashboardIdentity,
    validateHistoricalArchives,
    validateHistoricalExecutionDataset,
    validatePagesPublication
};