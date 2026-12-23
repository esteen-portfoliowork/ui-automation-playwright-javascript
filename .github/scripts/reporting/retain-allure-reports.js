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

// ---------- Retain Official Reports ----------

function retainOfficialReports({

    rootDir,
    storeDir

}) {

    const config =
        loadRetentionConfig(rootDir);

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

    // Replace previous attempts of the same run.
    // Keep only one archive for each release tag.

    const previousEntries = entries.filter(entry =>

        !(
            entry.repository === identity.repository &&

            (
                String(entry.runId) ===
                    String(identity.runId) ||

                (
                    identity.releaseTag &&
                    entry.releaseTag ===
                        identity.releaseTag
                )
            )
        )
    );

    const retained = applyRetentionPolicy(

        [
            current,
            ...previousEntries
        ],

        config
    );

    const currentId = archiveId(current);

    if (
        !retained.some(
            entry => archiveId(entry) === currentId
        )
    ) {

        throw new Error(
            'Current execution is older than retained reports.'
        );
    }

    const archiveRoot = path.join(
        storeDir,
        'archives'
    );

    const currentArchive = path.join(
        archiveRoot,
        currentId
    );

    fs.rmSync(currentArchive, {

        recursive: true,
        force: true
    });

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

    // ---------- Apply Retention ----------

    const retainedIds = new Set(

        retained.map(archiveId)
    );

    for (const directory of fs.readdirSync(archiveRoot)) {

        if (
            !/^run-[1-9]\d*-attempt-[1-9]\d*$/
                .test(directory)
        ) {

            throw new Error(
                `Unexpected archive directory: ${directory}`
            );
        }

        if (!retainedIds.has(directory)) {

            fs.rmSync(

                path.join(
                    archiveRoot,
                    directory
                ),

                {
                    recursive: true,
                    force: true
                }
            );
        }
    }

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

    for (const entry of retained) {

        const id = archiveId(entry);

        copyTree(

            path.join(
                archiveRoot,
                id
            ),

            path.join(
                publicHistory,
                id
            )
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
    retainOfficialReports
};