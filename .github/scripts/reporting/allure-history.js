// Historical Allure Report Utilities

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const {
    createPublicationIdentity
} = require('../core/suite-execution');

// ---------- Supported Allure Suites ----------

const ALLURE_SUITES = [
    'end-to-end',
    'reporting-portal'
];

const ALLURE_HISTORY_FILES = [
    'history.json',
    'history-trend.json',
    'duration-trend.json',
    'retry-trend.json',
    'categories-trend.json'
];

// ---------- JSON Utilities ----------

function readJson(file) {

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

function writeJson(file, data) {

    fs.mkdirSync(
        path.dirname(file),
        { recursive: true }
    );

    fs.writeFileSync(
        file,
        JSON.stringify(data, null, 2) + '\n'
    );
}

// ---------- Retention Configuration ----------

function validateRetentionConfig(config) {

    if (
        config?.schemaVersion !== '1.0.0' ||
        typeof config.enabled !== 'boolean'
    ) {

        throw new Error(
            'Invalid Allure retention configuration.'
        );
    }

    const limits = [
        config.compatibilityVersion,
        config.scheduled?.maxReports,
        config.release?.maxReports,
        config.history?.maxEntries
    ];

    for (const value of limits) {

        if (
            !Number.isSafeInteger(value) ||
            value < 1
        ) {

            throw new Error(
                'Invalid Allure retention limit.'
            );
        }
    }

    return config;
}

function loadRetentionConfig(rootDir) {

    return validateRetentionConfig(

        readJson(
            path.join(
                rootDir,
                '.github/config/allure-retention.json'
            )
        )
    );
}

// ---------- Compatibility ----------

function createCompatibilityKey({

    suiteId,
    execution,
    reporterVersion,
    cliVersion,
    compatibilityVersion

}) {

    if (!ALLURE_SUITES.includes(suiteId)) {

        throw new Error(
            `Unsupported Allure suite: ${suiteId}`
        );
    }

    if (
        !execution?.browser ||
        !execution?.environment ||
        !execution?.mode ||
        !reporterVersion ||
        !cliVersion
    ) {

        throw new Error(
            'Allure compatibility information is incomplete.'
        );
    }

    const compatibility = {

        suiteId,

        browser:
            suiteId === 'reporting-portal'
                ? 'chromium'
                : execution.browser,

        environment:
            execution.environment,

        mode:
            execution.mode,

        workers:
            execution.workers ?? null,

        retries:
            execution.retries ?? null,

        excludedTag:
            execution.excludedTag ?? null,

        reporterVersion,
        cliVersion,
        compatibilityVersion
    };

    return crypto
        .createHash('sha256')
        .update(JSON.stringify(compatibility))
        .digest('hex');
}

function resolveCompatibilityKey(
    rootDir,
    suiteId,
    config
) {

    const officialConfig = readJson(

        path.join(
            rootDir,
            '.github/config/official-reporting.json'
        )
    );

    const lock = readJson(

        path.join(
            rootDir,
            'package-lock.json'
        )
    );

    return createCompatibilityKey({

        suiteId,

        execution:
            officialConfig.execution,

        reporterVersion:
            lock.packages?.[
                'node_modules/allure-playwright'
            ]?.version,

        cliVersion:
            lock.packages?.[
                'node_modules/allure-commandline'
            ]?.version,

        compatibilityVersion:
            config.compatibilityVersion
    });
}

// ---------- Archive Catalog ----------

function archiveId(entry) {

    const id = String(entry.runId);
    const attempt = String(entry.runAttempt);

    if (
        !/^[1-9]\d*$/.test(id) ||
        !/^[1-9]\d*$/.test(attempt)
    ) {

        throw new Error(
            'Invalid historical report identity.'
        );
    }

    return `run-${id}-attempt-${attempt}`;
}

function loadArchiveCatalog(storeDir) {

    const file = path.join(
        storeDir,
        'archive-catalog.json'
    );

    if (!fs.existsSync(file)) {

        // Only an empty store can bootstrap.
        const archives = path.join(
            storeDir,
            'archives'
        );

        if (
            fs.existsSync(archives) &&
            fs.readdirSync(archives).length > 0
        ) {

            throw new Error(
                'Archive catalog is missing.'
            );
        }

        return [];
    }

    const catalog = readJson(file);

    if (
        catalog.schemaVersion !== '1.0.0' ||
        !Array.isArray(catalog.entries)
    ) {

        throw new Error(
            'Invalid historical Allure catalog.'
        );
    }

    const ids = new Set();

    for (const entry of catalog.entries) {

        if (
            !['SCHEDULED', 'RELEASE_TAG']
                .includes(entry.executionType) ||

            !Number.isFinite(
                Date.parse(entry.generatedAt)
            ) ||

            typeof entry.repository !== 'string' ||

            !entry.compatibility ||
            typeof entry.compatibility !== 'object'
        ) {

            throw new Error(
                'Invalid historical archive entry.'
            );
        }

        if (
            entry.executionType === 'RELEASE_TAG' &&
            !/^v\d+\.\d+\.\d+$/.test(
                entry.releaseTag || ''
            )
        ) {

            throw new Error(
                'Invalid archived release tag.'
            );
        }

        const id = archiveId(entry);

        if (ids.has(id)) {

            throw new Error(
                'Duplicate historical archive identity.'
            );
        }

        ids.add(id);
    }

    return catalog.entries;
}

// ---------- Select Compatible History ----------

function selectPreviousArchive({

    entries,
    identity,
    suiteId,
    compatibilityKey

}) {

    return entries

        .filter(entry =>

            entry.repository ===
                identity.repository &&

            String(entry.runId) !==
                String(identity.runId) &&

            !(
                identity.releaseTag &&
                entry.releaseTag ===
                    identity.releaseTag
            ) &&

            entry.compatibility?.[suiteId] ===
                compatibilityKey
        )

        .sort(
            (a, b) =>
                Date.parse(b.generatedAt) -
                Date.parse(a.generatedAt)
        )[0] || null;
}

// ---------- Trim Allure History ----------

function trimHistoryData(
    fileName,
    data,
    maxPreviousEntries
) {

    if (
        !Number.isSafeInteger(maxPreviousEntries) ||
        maxPreviousEntries < 0
    ) {

        throw new Error(
            'Invalid historical trend limit.'
        );
    }

    if (fileName === 'history.json') {

        if (
            !data ||
            typeof data !== 'object' ||
            Array.isArray(data)
        ) {

            throw new Error(
                'Invalid Allure test history.'
            );
        }

        const output = {};

        for (const [key, value] of Object.entries(data)) {

            if (
                !value ||
                !Array.isArray(value.items)
            ) {

                throw new Error(
                    'Invalid Allure history items.'
                );
            }

            output[key] = {

                ...value,

                items:
                    value.items.slice(
                        0,
                        maxPreviousEntries
                    )
            };
        }

        return output;
    }

    if (!Array.isArray(data)) {

        throw new Error(
            `Invalid Allure trend file: ${fileName}`
        );
    }

    return data.slice(
        0,
        maxPreviousEntries
    );
}

// ---------- Restore Previous History ----------

function restoreAllureHistory({

    storeDir,
    resultsDir,
    identity,
    suiteId,
    compatibilityKey,
    config

}) {

    validateRetentionConfig(config);

    if (!ALLURE_SUITES.includes(suiteId)) {

        throw new Error(
            `Unsupported Allure suite: ${suiteId}`
        );
    }

    if (!config.enabled) {

        return {
            restored: false,
            reason: 'Historical retention disabled.'
        };
    }

    const entries = loadArchiveCatalog(storeDir);

    const previous = selectPreviousArchive({

        entries,
        identity,
        suiteId,
        compatibilityKey
    });

    const destination = path.join(
        resultsDir,
        'history'
    );

    // The official suite output directory is isolated.
    // Never combine leftover history with restored history.

    fs.rmSync(destination, {

        recursive: true,
        force: true
    });

    if (!previous) {

        return {

            restored: false,

            reason:
                'No previous compatible Allure history.'
        };
    }

    const source = path.join(

        storeDir,
        'archives',
        archiveId(previous),
        suiteId,
        'history'
    );

    if (!fs.existsSync(source)) {

        throw new Error(
            'Compatible archive history is missing.'
        );
    }

    const restoredFiles = [];

    for (const fileName of ALLURE_HISTORY_FILES) {

        const sourceFile = path.join(
            source,
            fileName
        );

        if (!fs.existsSync(sourceFile)) {

            continue;
        }

        const data = readJson(sourceFile);

        const trimmed = trimHistoryData(

            fileName,
            data,
            config.history.maxEntries - 1
        );

        writeJson(

            path.join(destination, fileName),
            trimmed
        );

        restoredFiles.push(fileName);
    }

    if (
        !restoredFiles.includes('history.json') ||
        !restoredFiles.includes('history-trend.json')
    ) {

        throw new Error(
            'Required Allure history files are missing.'
        );
    }

    return {

        restored: true,

        archiveId:
            archiveId(previous),

        restoredFiles
    };
}

// ---------- CLI ----------

if (require.main === module) {

    try {

        const rootDir = path.resolve(
            __dirname,
            '../../..'
        );

        const suiteId = process.argv[2];

        const config =
            loadRetentionConfig(rootDir);

        const context = readJson(

            path.join(
                rootDir,
                'official-reporting-results',
                'execution-context.json'
            )
        );

        const identity =
            createPublicationIdentity(context);

        const result = restoreAllureHistory({

            storeDir:
                path.join(
                    rootDir,
                    'allure-history-store'
                ),

            resultsDir:
                path.join(
                    rootDir,
                    'official-reporting-results',
                    'suites',
                    suiteId,
                    'allure-results'
                ),

            identity,
            suiteId,
            config,

            compatibilityKey:
                resolveCompatibilityKey(
                    rootDir,
                    suiteId,
                    config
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

    ALLURE_SUITES,
    readJson,
    writeJson,
    archiveId,
    validateRetentionConfig,
    loadRetentionConfig,
    loadArchiveCatalog,
    createCompatibilityKey,
    resolveCompatibilityKey,
    selectPreviousArchive,
    trimHistoryData,
    restoreAllureHistory
};