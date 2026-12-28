// Historical Detailed Report Retention

const fs = require('node:fs');
const path = require('node:path');

const {

    ALLURE_SUITES,
    readJson,
    writeJson,
    archiveId,
    loadRetentionConfig,
    loadArchiveCatalog,
    resolveCompatibilityKey

} = require('./allure-history');

const {

    copyTree

} = require('./prepare-official-report-site');

const {

    createPublicationIdentity

} = require('../core/suite-execution');

const {

    loadSecurityConfig,
    createFileInventory,
    validateArchiveIntegrity

} = require('./publication-security');

const SUITES = [

    'end-to-end',
    'reporting-integration',
    'reporting-portal'
];

// ---------- Retention Selection ----------

function applyRetentionPolicy(
    entries,
    config
) {

    const sorted = [...entries].sort(

        (a, b) =>
            Date.parse(b.generatedAt) -
            Date.parse(a.generatedAt)
    );

    const scheduled = sorted

        .filter(
            entry =>
                entry.executionType === 'SCHEDULED'
        )

        .slice(
            0,
            config.scheduled.maxReports
        );

    const releases = sorted

        .filter(
            entry =>
                entry.executionType === 'RELEASE_TAG'
        )

        .slice(
            0,
            config.release.maxReports
        );

    return [

        ...scheduled,
        ...releases

    ].sort(

        (a, b) =>
            Date.parse(b.generatedAt) -
            Date.parse(a.generatedAt)
    );
}

// ---------- HTML Safety ----------

function escapeHtml(value) {

    return String(value)

        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// ---------- Historical Archive Page ----------

function generateArchivePage(entries) {

    const rows = entries.map(entry => {

        const id = archiveId(entry);

        const links = SUITES.map(suiteId => {

            return `
                <a href="${id}/${suiteId}/index.html">
                    ${escapeHtml(suiteId)}
                </a>
            `;

        }).join(' | ');

        return `
            <tr>
                <td>
                    ${escapeHtml(entry.executionType)}
                </td>
                <td>
                    ${escapeHtml(entry.releaseTag || '—')}
                </td>
                <td>
                    ${escapeHtml(entry.generatedAt)}
                </td>
                <td>
                    ${escapeHtml(entry.runId)}
                </td>
                <td>${links}</td>
            </tr>
        `;

    }).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1">
    <title>Historical QA Reports</title>
    <style>
        body {
            font-family: system-ui, sans-serif;
            max-width: 1200px;
            margin: 32px auto;
            padding: 16px;
            color: #19352a;
        }

        table {
            width: 100%;
            border-collapse: collapse;
        }

        th, td {
            padding: 12px;
            border: 1px solid #ccd8d1;
            text-align: left;
        }

        th {
            background: #e7f3eb;
        }

        a {
            color: #17643e;
        }

        a:focus-visible {
            outline: 3px solid #b34f42;
        }

        .table-container {
            overflow-x: auto;
        }
    </style>
</head>
<body>
    <main>
        <h1>Historical QA Reports</h1>

        <p>
            <a href="../../index.html#allure">
                Return to QA Reporting Portal
            </a>
        </p>

        <p>
            Scheduled and release-specific detailed
            reports retained under the configured
            historical reporting policy.
        </p>

        <div class="table-container">
            <table>
                <caption>
                    Retained official execution reports
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Execution</th>
                        <th scope="col">Release</th>
                        <th scope="col">Generated at</th>
                        <th scope="col">Run ID</th>
                        <th scope="col">Reports</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows || `
                        <tr>
                            <td colspan="5">
                                No historical reports available.
                            </td>
                        </tr>
                    `}
                </tbody>
            </table>
        </div>
    </main>
</body>
</html>`;
}

// ---------- Historical Archive Identifier Validation ----------

function validateArchiveIdentifier(id) {

    if (
        typeof id !== 'string' ||
        !/^run-[1-9]\d*-attempt-[1-9]\d*$/.test(id)
    ) {

        throw new Error(
            'Invalid historical archive identifier.'
        );
    }

    return id;
}

// ---------- Archive Catalog Consistency ----------

function validateArchiveCatalogConsistency(
    archiveRoot,
    entries
) {

    const expectedIds = new Set();

    for (const entry of entries) {

        const id = validateArchiveIdentifier(
            archiveId(entry)
        );

        if (expectedIds.has(id)) {

            throw new Error(
                'Duplicate historical archive identifier.'
            );
        }

        expectedIds.add(id);
    }

    if (!fs.existsSync(archiveRoot)) {

        if (expectedIds.size > 0) {

            throw new Error(
                'Historical archive storage is missing.'
            );
        }

        return;
    }

    const rootStats = fs.lstatSync(archiveRoot);

    if (
        rootStats.isSymbolicLink() ||
        !rootStats.isDirectory()
    ) {

        throw new Error(
            'Invalid historical archive storage.'
        );
    }

    const actualIds = new Set();

    for (
        const entry of fs.readdirSync(
            archiveRoot,
            { withFileTypes: true }
        )
    ) {

        validateArchiveIdentifier(entry.name);

        if (
            entry.isSymbolicLink() ||
            !entry.isDirectory()
        ) {

            throw new Error(
                'Invalid historical archive directory.'
            );
        }

        if (!expectedIds.has(entry.name)) {

            throw new Error(
                'Unregistered historical archive detected.'
            );
        }

        actualIds.add(entry.name);

        for (const suiteId of SUITES) {

            const indexFile = path.join(

                archiveRoot,
                entry.name,
                suiteId,
                'index.html'
            );

            if (
                !fs.existsSync(indexFile) ||
                !fs.lstatSync(indexFile).isFile()
            ) {

                throw new Error(
                    'Historical archive report is incomplete.'
                );
            }
        }
    }

    for (const id of expectedIds) {

        if (!actualIds.has(id)) {

            throw new Error(
                'Registered historical archive is missing.'
            );
        }
    }
}

// ---------- Archive Inventory Comparison ----------

function assertIdenticalArchiveInventories(
    existing,
    incoming
) {

    const existingFiles =
        Object.keys(existing).sort();

    const incomingFiles =
        Object.keys(incoming).sort();

    if (
        existingFiles.length !== incomingFiles.length
    ) {

        throw new Error(
            'Existing archive content mismatch.'
        );
    }

    for (let i = 0; i < existingFiles.length; i++) {

        const file = existingFiles[i];

        if (
            file !== incomingFiles[i] ||
            existing[file] !== incoming[file]
        ) {

            throw new Error(
                'Existing archive content mismatch.'
            );
        }
    }

    return true;
}

// ---------- Incoming Report Inventory ----------

function createIncomingReportInventory(stage) {

    const inventory = Object.create(null);

    for (const suiteId of SUITES) {

        const suiteInventory =
            createFileInventory(

                path.join(
                    stage,
                    'reports',
                    suiteId
                )
            );

        if (
            !Object.hasOwn(
                suiteInventory,
                'index.html'
            )
        ) {

            throw new Error(
                'Incoming detailed report is incomplete.'
            );
        }

        for (
            const [file, digest] of
            Object.entries(suiteInventory)
        ) {

            inventory[`${suiteId}/${file}`] =
                digest;
        }
    }

    return inventory;
}

// ---------- Authorized Archive Retention Removals ----------

function determineAuthorizedArchiveRemovals(
    entries,
    retained
) {

    const retainedIds = new Set(

        retained.map(entry =>
            validateArchiveIdentifier(
                archiveId(entry)
            )
        )
    );

    return entries

        .map(entry =>
            validateArchiveIdentifier(
                archiveId(entry)
            )
        )

        .filter(id => !retainedIds.has(id));
}

// ---------- Retain Official Reports ----------

function retainOfficialReports({

    rootDir,
    storeDir

}) {

    const config =
        loadRetentionConfig(rootDir);

    // ---------- Enforce Archive Security Policy ----------

    const securityConfig =
        loadSecurityConfig(rootDir);

    if (
        securityConfig.archiveProtection
            ?.protectExistingArchives !== true
    ) {

        throw new Error(
            'Historical archive protection must be enabled.'
        );
    }

    const outputDir = path.join(

        rootDir,
        'official-reporting-results'
    );

    const stage = path.join(
        outputDir,
        'pages'
    );

    const publicHistory = path.join(

        stage,
        'reports',
        'history'
    );

    if (!config.enabled) {

        fs.mkdirSync(
            publicHistory,
            { recursive: true }
        );

        fs.writeFileSync(

            path.join(
                publicHistory,
                'index.html'
            ),

            generateArchivePage([])
        );

        return {
            enabled: false
        };
    }

    const context = readJson(

        path.join(
            outputDir,
            'execution-context.json'
        )
    );

    // Reuse the existing eligibility validation.

    const identity =
        createPublicationIdentity(context);

    const catalog = readJson(

        path.join(
            stage,
            'data',
            'detailed-reports.json'
        )
    );

    for (const [key, value] of Object.entries(identity)) {

        if (catalog[key] !== value) {

            throw new Error(
                `Historical publication identity mismatch: ${key}`
            );
        }
    }

    if (
        catalog.available !== true ||
        !['PASSED', 'FAILED'].includes(catalog.status) ||
        !Number.isFinite(
            Date.parse(catalog.generatedAt)
        )
    ) {

        throw new Error(
            'Detailed reports are not ready for retention.'
        );
    }

    const entries =
        loadArchiveCatalog(storeDir);

    const compatibility = {};

    for (const suiteId of ALLURE_SUITES) {

        compatibility[suiteId] =
            resolveCompatibilityKey(
                rootDir,
                suiteId,
                config
            );
    }

    const current = {

        ...identity,

        generatedAt:
            catalog.generatedAt,

        status:
            catalog.status,

        compatibility
    };

    // Validate all current reports before modifying
    // the durable archive working tree.

    for (const suiteId of SUITES) {

        const source = path.join(
            stage,
            'reports',
            suiteId
        );

        if (
            !fs.existsSync(
                path.join(source, 'index.html')
            )
        ) {

            throw new Error(
                `Missing detailed report: ${suiteId}`
            );
        }

        if (ALLURE_SUITES.includes(suiteId)) {

            for (const fileName of [

                'history.json',
                'history-trend.json'

            ]) {

                readJson(

                    path.join(
                        source,
                        'history',
                        fileName
                    )
                );
            }
        }
    }

    // ---------- Historical Archive Protection ----------

    const archiveRoot = path.join(

        storeDir,
        'archives'
    );

    const currentId = validateArchiveIdentifier(

        archiveId(current)
    );

    const currentArchive = path.join(

        archiveRoot,
        currentId
    );

    // ---------- Validate Existing Archive Storage ----------

    validateArchiveCatalogConsistency(

        archiveRoot,
        entries
    );

    // ---------- Capture Original Archive Integrity ----------

    const beforeInventory =
        createFileInventory(archiveRoot);

    // ---------- Capture Incoming Report Integrity ----------

    const incomingInventory =
        createIncomingReportInventory(stage);

    // ---------- Identify Existing Execution Archive ----------

    const existingEntry = entries.find(

        entry =>
            archiveId(entry) === currentId
    );

    const archiveAlreadyExists =
        Boolean(existingEntry);

    // ---------- Prevent Existing Archive Replacement ----------

    if (archiveAlreadyExists) {

        for (
            const [key, value] of
            Object.entries(identity)
        ) {

            if (existingEntry[key] !== value) {

                throw new Error(
                    `Existing archive identity mismatch: ${key}`
                );
            }
        }

        if (
            existingEntry.generatedAt !==
                current.generatedAt ||

            existingEntry.status !==
                current.status
        ) {

            throw new Error(
                'Existing archive metadata mismatch.'
            );
        }

        for (const suiteId of ALLURE_SUITES) {

            if (
                existingEntry.compatibility?.[suiteId] !==
                    current.compatibility?.[suiteId]
            ) {

                throw new Error(
                    'Existing archive compatibility mismatch.'
                );
            }
        }

        const existingInventory =
            createFileInventory(currentArchive);

        assertIdenticalArchiveInventories(

            existingInventory,

            incomingInventory
        );
    }

    // ---------- Preserve Existing Historical Entries ----------

    const candidates = archiveAlreadyExists

        ? [...entries]

        : [
            current,
            ...entries
        ];

    // ---------- Apply Configured Retention Policy ----------

    const retained = applyRetentionPolicy(

        candidates,

        config
    );

    const retainedIds = new Set(

        retained.map(entry =>
            validateArchiveIdentifier(
                archiveId(entry)
            )
        )
    );

    if (!retainedIds.has(currentId)) {

        throw new Error(
            'Current execution is older than retained reports.'
        );
    }

    // ---------- Determine Authorized Complete Removals ----------

    const authorizedRemovedArchives =
        determineAuthorizedArchiveRemovals(

            entries,

            retained
        );

    // ---------- Create New Archive Only ----------

    if (!archiveAlreadyExists) {

        fs.mkdirSync(

            archiveRoot,

            { recursive: true }
        );

        // Fail if an unexpected archive already exists.

        fs.mkdirSync(currentArchive);

        try {

            for (const suiteId of SUITES) {

                copyTree(

                    path.join(

                        stage,
                        'reports',
                        suiteId
                    ),

                    path.join(

                        currentArchive,
                        suiteId
                    )
                );
            }

            // Verify that all incoming files were copied
            // without modification.

            assertIdenticalArchiveInventories(

                incomingInventory,

                createFileInventory(currentArchive)
            );

        } catch (error) {

            // Only remove the newly created archive.
            // Never remove a previously retained archive.

            fs.rmSync(currentArchive, {

                recursive: true,
                force: true
            });

            throw error;
        }
    }

    // ---------- Verify Integrity Before Retention Removal ----------

    validateArchiveIntegrity({

        before: beforeInventory,

        after: createFileInventory(archiveRoot),

        authorizedRemovedArchives: []
    });

    // ---------- Apply Authorized Retention Removals ----------

    for (const id of authorizedRemovedArchives) {

        validateArchiveIdentifier(id);

        fs.rmSync(

            path.join(
                archiveRoot,
                id
            ),

            {

                recursive: true,
                force: false
            }
        );
    }

    // ---------- Verify Final Historical Archive Integrity ----------

    const afterInventory =
        createFileInventory(archiveRoot);

    validateArchiveIntegrity({

        before: beforeInventory,

        after: afterInventory,

        authorizedRemovedArchives
    });

    // ---------- Verify Final Archive Catalog Consistency ----------

    validateArchiveCatalogConsistency(

        archiveRoot,

        retained
    );

    // ---------- Persist Catalog ----------

    writeJson(

        path.join(
            storeDir,
            'archive-catalog.json'
        ),

        {
            schemaVersion: '1.0.0',
            entries: retained
        }
    );

    // ---------- Prepare Historical Pages ----------

    fs.mkdirSync(

        publicHistory,

        { recursive: true }
    );

    for (const entry of retained) {

        const id = validateArchiveIdentifier(

            archiveId(entry)
        );

        const source = path.join(

            archiveRoot,

            id
        );

        const destination = path.join(

            publicHistory,

            id
        );

        if (fs.existsSync(destination)) {

            throw new Error(
                'Historical Pages archive destination already exists.'
            );
        }

        copyTree(

            source,

            destination
        );

        // ---------- Verify Published Archive Integrity ----------

        assertIdenticalArchiveInventories(

            createFileInventory(source),

            createFileInventory(destination)
        );
    }

    fs.writeFileSync(

        path.join(
            publicHistory,
            'index.html'
        ),

        generateArchivePage(retained)
    );

    writeJson(

        path.join(
            publicHistory,
            'archive-catalog.json'
        ),

        {
            schemaVersion: '1.0.0',
            entries: retained
        }
    );

    return {

        enabled: true,

        archiveIntegrityVerified: true,

        archiveId: currentId,

        archiveCreated: !archiveAlreadyExists,

        archiveReused: archiveAlreadyExists,

        authorizedRemovedArchives,

        removedArchiveCount:
            authorizedRemovedArchives.length,

        retainedReports:
            retained.length,

        scheduledReports:
            retained.filter(
                entry =>
                    entry.executionType === 'SCHEDULED'
            ).length,

        releaseReports:
            retained.filter(
                entry =>
                    entry.executionType === 'RELEASE_TAG'
            ).length
    };
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        const rootDir = path.resolve(
            __dirname,
            '../../..'
        );

        const result = retainOfficialReports({

            rootDir,

            storeDir:
                path.join(
                    rootDir,
                    'allure-history-store'
                )
        });

        console.log(
            JSON.stringify(result, null, 2)
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;
    }
}

module.exports = {

    applyRetentionPolicy,
    generateArchivePage,
    retainOfficialReports,
    validateArchiveIdentifier,
    validateArchiveCatalogConsistency,
    assertIdenticalArchiveInventories,
    createIncomingReportInventory,
    determineAuthorizedArchiveRemovals
};