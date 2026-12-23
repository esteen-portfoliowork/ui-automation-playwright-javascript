// Historical Allure Retention Unit Tests

const {

    test

} = require('node:test');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    validateRetentionConfig,
    createCompatibilityKey,
    selectPreviousArchive,
    trimHistoryData,
    restoreAllureHistory,
    loadArchiveCatalog,
    writeJson,
    archiveId

} = require('../reporting/allure-history');

const {

    applyRetentionPolicy,
    generateArchivePage

} = require('../reporting/retain-allure-reports');

// ---------- Fixtures ----------

function createConfig() {

    return {

        schemaVersion: '1.0.0',

        compatibilityVersion: 1,

        enabled: true,

        scheduled: {
            maxReports: 2
        },

        release: {
            maxReports: 2
        },

        history: {
            maxEntries: 3
        }
    };
}

function createCompatibility(overrides = {}) {

    return createCompatibilityKey({

        suiteId: 'end-to-end',

        execution: {

            browser: 'chromium',

            environment: 'qa',

            mode: 'headless',

            workers: 2,

            retries: 1,

            excludedTag: '@skip'
        },

        reporterVersion: '3.4.1',

        cliVersion: '2.34.1',

        compatibilityVersion: 1,

        ...overrides
    });
}

function createEntry(overrides = {}) {

    return {

        repository: 'owner/repository',

        runId: '100',

        runAttempt: '1',

        executionType: 'SCHEDULED',

        releaseTag: null,

        generatedAt: '2026-12-20T00:00:00Z',

        compatibility: {

            'end-to-end':
                createCompatibility(),

            'reporting-portal':
                createCompatibility({
                    suiteId: 'reporting-portal'
                })
        },

        ...overrides
    };
}

function createTempDirectory(t) {

    const directory = fs.mkdtempSync(

        path.join(
            os.tmpdir(),
            'allure-history-'
        )
    );

    t.after(() => {

        fs.rmSync(directory, {

            recursive: true,
            force: true
        });
    });

    return directory;
}

// ---------- Configuration ----------

test(

    'AHR-001: accepts valid retention configuration',

    () => {

        const config = createConfig();

        assert.deepEqual(

            validateRetentionConfig(config),

            config
        );
    }
);

test(

    'AHR-002: rejects invalid retention limits',

    () => {

        const config = createConfig();

        config.scheduled.maxReports = -1;

        assert.throws(

            () => validateRetentionConfig(config),

            /Invalid Allure retention limit/
        );
    }
);

// ---------- Compatibility ----------

test(

    'AHR-003: isolates Allure history by suite',

    () => {

        const endToEnd =
            createCompatibility();

        const portal =
            createCompatibility({

                suiteId: 'reporting-portal'
            });

        assert.notEqual(
            endToEnd,
            portal
        );
    }
);

test(

    'AHR-004: separates incompatible browsers',

    () => {

        const chromium =
            createCompatibility();

        const firefox =
            createCompatibility({

                execution: {

                    browser: 'firefox',

                    environment: 'qa',

                    mode: 'headless'
                }
            });

        assert.notEqual(
            chromium,
            firefox
        );
    }
);

test(

    'AHR-005: resets compatibility after version change',

    () => {

        const previous =
            createCompatibility();

        const current =
            createCompatibility({

                compatibilityVersion: 2
            });

        assert.notEqual(
            previous,
            current
        );
    }
);

// ---------- Previous Archive Selection ----------

test(

    'AHR-006: selects the latest compatible archive',

    () => {

        const previous = createEntry();

        const newer = createEntry({

            runId: '101',

            generatedAt:
                '2026-12-21T00:00:00Z'
        });

        const result = selectPreviousArchive({

            entries: [
                previous,
                newer
            ],

            identity: {

                repository: 'owner/repository',

                runId: '102',

                releaseTag: null
            },

            suiteId: 'end-to-end',

            compatibilityKey:
                createCompatibility()
        });

        assert.equal(
            result.runId,
            '101'
        );
    }
);

test(

    'AHR-007: excludes the current workflow run',

    () => {

        const result = selectPreviousArchive({

            entries: [
                createEntry()
            ],

            identity: {

                repository: 'owner/repository',

                runId: '100',

                runAttempt: '2'
            },

            suiteId: 'end-to-end',

            compatibilityKey:
                createCompatibility()
        });

        assert.equal(
            result,
            null
        );
    }
);

test(

    'AHR-008: rejects incompatible historical archives',

    () => {

        const result = selectPreviousArchive({

            entries: [
                createEntry()
            ],

            identity: {

                repository: 'owner/repository',

                runId: '101'
            },

            suiteId: 'end-to-end',

            compatibilityKey:
                'incompatible-key'
        });

        assert.equal(
            result,
            null
        );
    }
);

// ---------- Historical Trend Limits ----------

test(

    'AHR-009: limits historical trend entries',

    () => {

        const data = [

            { buildOrder: 4 },

            { buildOrder: 3 },

            { buildOrder: 2 },

            { buildOrder: 1 }
        ];

        const result = trimHistoryData(

            'history-trend.json',

            data,

            2
        );

        assert.equal(
            result.length,
            2
        );

        assert.equal(
            result[0].buildOrder,
            4
        );
    }
);

test(

    'AHR-010: limits individual test history items',

    () => {

        const data = {

            testHistoryId: {

                statistic: {

                    passed: 3,

                    total: 3
                },

                items: [

                    { uid: '3' },

                    { uid: '2' },

                    { uid: '1' }
                ]
            }
        };

        const result = trimHistoryData(

            'history.json',

            data,

            2
        );

        assert.equal(

            result.testHistoryId.items.length,

            2
        );
    }
);

// ---------- History Restoration ----------

test(

    'AHR-011: bootstraps when no history exists',

    t => {

        const directory =
            createTempDirectory(t);

        const result = restoreAllureHistory({

            storeDir: directory,

            resultsDir:
                path.join(directory, 'results'),

            identity: {

                repository: 'owner/repository',

                runId: '101'
            },

            suiteId: 'end-to-end',

            compatibilityKey:
                createCompatibility(),

            config:
                createConfig()
        });

        assert.equal(
            result.restored,
            false
        );
    }
);

test(

    'AHR-012: restores previous compatible Allure history',

    t => {

        const directory =
            createTempDirectory(t);

        const entry =
            createEntry();

        writeJson(

            path.join(
                directory,
                'archive-catalog.json'
            ),

            {
                schemaVersion: '1.0.0',
                entries: [entry]
            }
        );

        const history = path.join(

            directory,

            'archives',

            archiveId(entry),

            'end-to-end',

            'history'
        );

        writeJson(

            path.join(
                history,
                'history.json'
            ),

            {}
        );

        writeJson(

            path.join(
                history,
                'history-trend.json'
            ),

            [

                { buildOrder: 3 },

                { buildOrder: 2 },

                { buildOrder: 1 }
            ]
        );

        const resultsDir = path.join(
            directory,
            'results'
        );

        const result = restoreAllureHistory({

            storeDir: directory,

            resultsDir,

            identity: {

                repository: 'owner/repository',

                runId: '101'
            },

            suiteId: 'end-to-end',

            compatibilityKey:
                createCompatibility(),

            config:
                createConfig()
        });

        assert.equal(
            result.restored,
            true
        );

        const restored = JSON.parse(

            fs.readFileSync(

                path.join(
                    resultsDir,
                    'history',
                    'history-trend.json'
                ),

                'utf8'
            )
        );

        assert.equal(
            restored.length,
            2
        );
    }
);

test(

    'AHR-013: rejects corrupted archive catalogs',

    t => {

        const directory =
            createTempDirectory(t);

        fs.writeFileSync(

            path.join(
                directory,
                'archive-catalog.json'
            ),

            '{invalid-json'
        );

        assert.throws(

            () => loadArchiveCatalog(directory)
        );
    }
);

// ---------- Archive Retention ----------

test(

    'AHR-014: enforces scheduled report retention',

    () => {

        const entries = [

            createEntry({

                runId: '100',

                generatedAt:
                    '2026-12-20T00:00:00Z'
            }),

            createEntry({

                runId: '101',

                generatedAt:
                    '2026-12-21T00:00:00Z'
            }),

            createEntry({

                runId: '102',

                generatedAt:
                    '2026-12-22T00:00:00Z'
            })
        ];

        const result = applyRetentionPolicy(

            entries,

            createConfig()
        );

        assert.deepEqual(

            result.map(entry => entry.runId),

            ['102', '101']
        );
    }
);

test(

    'AHR-015: preserves release reports independently',

    () => {

        const entries = [

            createEntry({

                runId: '100'
            }),

            createEntry({

                runId: '101',

                executionType: 'RELEASE_TAG',

                releaseTag: 'v0.8.0'
            }),

            createEntry({

                runId: '102',

                executionType: 'RELEASE_TAG',

                releaseTag: 'v0.9.0'
            }),

            createEntry({

                runId: '103',

                executionType: 'RELEASE_TAG',

                releaseTag: 'v1.0.0',

                generatedAt:
                    '2026-12-23T00:00:00Z'
            })
        ];

        const result = applyRetentionPolicy(

            entries,

            createConfig()
        );

        assert.equal(

            result.filter(

                entry =>
                    entry.executionType === 'SCHEDULED'

            ).length,

            1
        );

        assert.equal(

            result.filter(

                entry =>
                    entry.executionType === 'RELEASE_TAG'

            ).length,

            2
        );
    }
);

test(

    'AHR-016: generates historical report links',

    () => {

        const html = generateArchivePage([

            createEntry()
        ]);

        assert.ok(

            html.includes(
                'run-100-attempt-1/end-to-end/index.html'
            )
        );

        assert.ok(

            html.includes(
                'run-100-attempt-1/reporting-portal/index.html'
            )
        );

        assert.ok(

            html.includes(
                'run-100-attempt-1/reporting-integration/index.html'
            )
        );
    }
);

test(

    'AHR-017: escapes unsafe historical HTML values',

    () => {

        const html = generateArchivePage([

            createEntry({

                releaseTag:
                    '<script>alert(1)</script>'
            })
        ]);

        assert.ok(

            html.includes('&lt;script&gt;')
        );

        assert.ok(

            !html.includes('<script>')
        );
    }
);

test(

    'AHR-018: rejects unsafe archive identities',

    () => {

        assert.throws(

            () => archiveId({

                runId: '../unsafe',

                runAttempt: '1'
            }),

            /Invalid historical report identity/
        );
    }
);