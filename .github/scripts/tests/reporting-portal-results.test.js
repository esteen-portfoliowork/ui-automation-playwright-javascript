// Reporting Portal Result Utility Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    resolveTestDataSource,

    resolveSuiteDataSource,

    extractPortalTests,

    calculatePortalMetrics,

    validateNativeMetrics,

    resolveEvidencePath,

    normalizeAttachments,

    readPortalResults

} = require('../core/reporting-portal-results');

// ---------- Fixtures ----------

function createWorkspace(t) {

    const root = fs.mkdtempSync(

        path.join(

            os.tmpdir(),

            'portal-results-'
        )
    );

    t.after(() => {

        fs.rmSync(root, {

            recursive: true,

            force: true
        });
    });

    return root;
}

function createTest(overrides = {}) {

    return {

        projectName:
            'dashboard-chromium',

        projectId:
            'dashboard-chromium',

        status:
            'expected',

        expectedStatus:
            'passed',

        annotations: [

            {

                type: 'data-source',

                description: 'FIXTURE'
            }
        ],

        results: [

            {

                retry: 0,

                status: 'passed',

                duration: 100
            }
        ],

        ...overrides
    };
}

function createReport(

    tests = [createTest()],

    stats = {}

) {

    return {

        suites: [

            {

                title: 'Portal regression',

                file: 'availability.spec.js',

                specs: [

                    {

                        id: 'spec-001',

                        title:
                            'Dashboard availability',

                        tests
                    }
                ]
            }
        ],

        stats: {

            expected: 1,

            unexpected: 0,

            flaky: 0,

            skipped: 0,

            ...stats
        },

        errors: []
    };
}

function extract(report, root) {

    return extractPortalTests({

        report,

        suiteDirectory: root,

        repositoryRoot: root
    });
}

// ---------- Outcome Normalization ----------

test('PRR-001: normalizes a passed portal test', t => {

    const root = createWorkspace(t);

    const tests = extract(

        createReport(),

        root
    );

    assert.equal(tests.length, 1);

    assert.equal(tests[0].status, 'PASSED');

    assert.equal(

        tests[0].project,

        'dashboard-chromium'
    );
});

test('PRR-002: normalizes a failed portal test', t => {

    const root = createWorkspace(t);

    const tests = extract(

        createReport([

            createTest({

                status: 'unexpected',

                results: [

                    {

                        retry: 0,

                        status: 'failed',

                        duration: 100,

                        errors: [

                            {
                                message: 'Expected N/A'
                            }
                        ]
                    }
                ]
            })
        ]),

        root
    );

    assert.equal(tests[0].status, 'FAILED');

    assert.equal(

        tests[0].attempts[0].errors[0].message,

        'Expected N/A'
    );
});

test('PRR-003: retry attempts do not inflate test counts', t => {

    const root = createWorkspace(t);

    const tests = extract(

        createReport([

            createTest({

                status: 'flaky',

                results: [

                    {

                        retry: 0,

                        status: 'failed',

                        duration: 100
                    },

                    {

                        retry: 1,

                        status: 'passed',

                        duration: 200
                    }
                ]
            })
        ]),

        root
    );

    const metrics =
        calculatePortalMetrics(tests);

    assert.equal(metrics.total, 1);

    assert.equal(metrics.flaky, 1);

    assert.equal(metrics.failed, 0);

    assert.equal(metrics.passRate, 100);

    assert.equal(tests[0].attempts.length, 2);

    assert.equal(tests[0].durationMs, 300);
});

test('PRR-004: preserves skipped test outcomes', t => {

    const root = createWorkspace(t);

    const tests = extract(

        createReport([

            createTest({

                status: 'skipped',

                results: []
            })
        ]),

        root
    );

    assert.equal(tests[0].status, 'SKIPPED');

    assert.equal(

        calculatePortalMetrics(tests).skipped,

        1
    );
});

// ---------- Fixture Identification ----------

test('PRR-005: identifies fixture-based tests', () => {

    assert.equal(

        resolveTestDataSource([

            {

                type: 'data-source',

                description: 'FIXTURE'
            }
        ]),

        'FIXTURE'
    );
});

test('PRR-006: identifies live-data tests', () => {

    assert.equal(

        resolveTestDataSource([

            {

                type: 'data-source',

                description: 'LIVE'
            }
        ]),

        'LIVE'
    );
});

test('PRR-007: missing annotations remain UNKNOWN', () => {

    assert.equal(

        resolveTestDataSource([]),

        'UNKNOWN'
    );
});

test('PRR-008: conflicting annotations remain UNKNOWN', () => {

    assert.equal(

        resolveTestDataSource([

            {

                type: 'data-source',

                description: 'FIXTURE'
            },

            {

                type: 'data-source',

                description: 'LIVE'
            }
        ]),

        'UNKNOWN'
    );
});

test('PRR-009: identifies a mixed data source suite', () => {

    assert.equal(

        resolveSuiteDataSource([

            {

                status: 'PASSED',

                dataSource: 'FIXTURE'
            },

            {

                status: 'PASSED',

                dataSource: 'LIVE'
            }
        ]),

        'MIXED'
    );
});

test('PRR-010: skipped tests do not invalidate source classification', () => {

    assert.equal(

        resolveSuiteDataSource([

            {

                status: 'PASSED',

                dataSource: 'FIXTURE'
            },

            {

                status: 'SKIPPED',

                dataSource: 'UNKNOWN'
            }
        ]),

        'FIXTURE'
    );
});

// ---------- Native Metric Consistency ----------

test('PRR-011: reconciles native Playwright statistics', t => {

    const root = createWorkspace(t);

    const report = createReport();

    const metrics = calculatePortalMetrics(

        extract(report, root)
    );

    assert.equal(

        validateNativeMetrics(

            report,

            metrics
        ),

        true
    );
});

test('PRR-012: rejects mismatched native counts', t => {

    const root = createWorkspace(t);

    const report = createReport(

        [createTest()],

        {
            expected: 999
        }
    );

    const metrics = calculatePortalMetrics(

        extract(report, root)
    );

    assert.throws(

        () => validateNativeMetrics(

            report,

            metrics
        ),

        /Portal metric mismatch/
    );
});

test('PRR-013: rejects duplicate portal test identities', t => {

    const root = createWorkspace(t);

    assert.throws(

        () => extract(

            createReport([

                createTest(),

                createTest()
            ]),

            root
        ),

        /Duplicate portal test execution/
    );
});

// ---------- Evidence Isolation ----------

test('PRR-014: preserves valid relative evidence paths', t => {

    const root = createWorkspace(t);

    const directory = path.join(

        root,

        'test-results'
    );

    fs.mkdirSync(directory);

    const file = path.join(

        directory,

        'trace.zip'
    );

    fs.writeFileSync(file, 'fixture');

    const relative = resolveEvidencePath({

        attachmentPath: file,

        suiteDirectory: root,

        repositoryRoot: root
    });

    assert.equal(

        relative,

        'test-results/trace.zip'
    );
});

test('PRR-015: rejects evidence outside the suite directory', t => {

    const root = createWorkspace(t);

    const directory = path.join(

        root,

        'portal'
    );

    fs.mkdirSync(directory);

    const outside = path.join(

        root,

        'external.txt'
    );

    fs.writeFileSync(outside, 'fixture');

    assert.equal(

        resolveEvidencePath({

            attachmentPath: outside,

            suiteDirectory: directory,

            repositoryRoot: root
        }),

        null
    );
});

test('PRR-016: missing evidence remains unavailable', t => {

    const root = createWorkspace(t);

    assert.equal(

        resolveEvidencePath({

            attachmentPath:

                path.join(root, 'missing.zip'),

            suiteDirectory: root,

            repositoryRoot: root
        }),

        null
    );
});

// ---------- Nested Test Groups ----------

test('PRR-017: traverses nested Playwright suites', t => {

    const root = createWorkspace(t);

    const report = createReport();

    report.suites = [

        {

            title: 'Parent suite',

            suites: report.suites
        }
    ];

    const results = extract(

        report,

        root
    );

    assert.equal(results.length, 1);

    assert.ok(

        results[0].titlePath.includes(
            'Parent suite'
        )
    );
});

// ---------- Missing Results ----------

test('PRR-018: rejects missing JSON result files', t => {

    const root = createWorkspace(t);

    assert.throws(

        () => readPortalResults({

            reportFile:

                path.join(root, 'missing.json'),

            suiteDirectory: root,

            repositoryRoot: root
        }),

        /ENOENT/
    );
});

test('PRR-019: rejects malformed JSON result files', t => {

    const root = createWorkspace(t);

    const file = path.join(

        root,

        'results.json'
    );

    fs.writeFileSync(file, '{"invalid":}');

    assert.throws(

        () => readPortalResults({

            reportFile: file,

            suiteDirectory: root,

            repositoryRoot: root
        }),

        SyntaxError
    );
});

test('PRR-020: preserves execution-level Playwright errors', t => {

    const root = createWorkspace(t);

    const file = path.join(

        root,

        'results.json'
    );

    const report = createReport();

    report.errors = [

        {
            message: 'Global setup failed'
        }
    ];

    fs.writeFileSync(

        file,

        JSON.stringify(report)
    );

    const result = readPortalResults({

        reportFile: file,

        suiteDirectory: root,

        repositoryRoot: root
    });

    assert.equal(

        result.executionErrors.length,

        1
    );
});

// ---------- Public Reporting Attachment Security ----------

test(
    'PRR-021: excludes attachments during public reporting',
    t => {

        const root = createWorkspace(t);

        const file = path.join(
            root,
            'screenshot.png'
        );

        fs.writeFileSync(
            file,
            'synthetic screenshot fixture'
        );

        const attachments = normalizeAttachments({

            attachments: [

                {
                    name: 'Failure Screenshot',

                    contentType: 'image/png',

                    path: file
                }
            ],

            suiteDirectory: root,

            repositoryRoot: root,

            publicReporting: true
        });

        assert.deepEqual(
            attachments,
            []
        );
    }
);

test(
    'PRR-022: preserves attachments during regular validation',
    t => {

        const root = createWorkspace(t);

        const file = path.join(
            root,
            'screenshot.png'
        );

        fs.writeFileSync(
            file,
            'synthetic screenshot fixture'
        );

        const attachments = normalizeAttachments({

            attachments: [

                {
                    name: 'Failure Screenshot',

                    contentType: 'image/png',

                    path: file
                }
            ],

            suiteDirectory: root,

            repositoryRoot: root,

            publicReporting: false
        });

        assert.equal(
            attachments.length,
            1
        );

        assert.equal(
            attachments[0].available,
            true
        );

        assert.equal(
            attachments[0].relativePath,
            'screenshot.png'
        );

        assert.equal(
            attachments[0].url,
            null
        );
    }
);

test(
    'PRR-023: missing attachments remain unavailable',
    t => {

        const root = createWorkspace(t);

        const attachments = normalizeAttachments({

            attachments: [

                {
                    name: 'Missing Screenshot',

                    contentType: 'image/png',

                    path: path.join(
                        root,
                        'missing.png'
                    )
                }
            ],

            suiteDirectory: root,

            repositoryRoot: root,

            publicReporting: false
        });

        assert.equal(
            attachments.length,
            1
        );

        assert.equal(
            attachments[0].available,
            false
        );

        assert.equal(
            attachments[0].relativePath,
            null
        );

        assert.equal(
            attachments[0].url,
            null
        );
    }
);

test(
    'PRR-024: ignores malformed attachment records',
    t => {

        const root = createWorkspace(t);

        const attachments = normalizeAttachments({

            attachments: [

                null,

                undefined,

                'invalid attachment',

                123,

                []
            ],

            suiteDirectory: root,

            repositoryRoot: root,

            publicReporting: false
        });

        assert.deepEqual(
            attachments,
            []
        );
    }
);

test(
    'PRR-025: prevents unauthorized attachment paths',
    t => {

        const root = createWorkspace(t);

        const suiteDirectory = path.join(
            root,
            'portal'
        );

        fs.mkdirSync(
            suiteDirectory
        );

        const outsideFile = path.join(
            root,
            'external.png'
        );

        fs.writeFileSync(
            outsideFile,
            'synthetic external evidence'
        );

        const attachments = normalizeAttachments({

            attachments: [

                {
                    name: 'External Evidence',

                    contentType: 'image/png',

                    path: outsideFile
                }
            ],

            suiteDirectory,

            repositoryRoot: root,

            publicReporting: false
        });

        assert.equal(
            attachments.length,
            1
        );

        assert.equal(
            attachments[0].available,
            false
        );

        assert.equal(
            attachments[0].relativePath,
            null
        );

        assert.equal(
            attachments[0].url,
            null
        );
    }
);

test(
    'PRR-026: preserves failed test results without public attachments',
    t => {

        const root = createWorkspace(t);

        const previousValue =
            process.env.QA_PUBLIC_REPORTING;

        process.env.QA_PUBLIC_REPORTING = 'true';

        t.after(() => {

            if (previousValue === undefined) {

                delete process.env.QA_PUBLIC_REPORTING;

            } else {

                process.env.QA_PUBLIC_REPORTING =
                    previousValue;
            }
        });

        const file = path.join(
            root,
            'screenshot.png'
        );

        fs.writeFileSync(
            file,
            'synthetic screenshot fixture'
        );

        const report = createReport(

            [

                createTest({

                    status: 'unexpected',

                    results: [

                        {

                            retry: 0,

                            status: 'failed',

                            duration: 100,

                            errors: [

                                {
                                    message:
                                        'Synthetic assertion failure'
                                }
                            ],

                            attachments: [

                                {
                                    name:
                                        'Failure Screenshot',

                                    contentType:
                                        'image/png',

                                    path: file
                                }
                            ]
                        }
                    ]
                })
            ],

            {

                expected: 0,

                unexpected: 1
            }
        );

        const tests = extract(
            report,
            root
        );

        const metrics =
            calculatePortalMetrics(tests);

        assert.equal(
            tests.length,
            1
        );

        assert.equal(
            tests[0].status,
            'FAILED'
        );

        assert.deepEqual(
            tests[0].attempts[0].attachments,
            []
        );

        assert.equal(
            tests[0].attempts[0].errors[0].message,
            'Synthetic assertion failure'
        );

        assert.equal(
            metrics.total,
            1
        );

        assert.equal(
            metrics.failed,
            1
        );

        assert.equal(
            validateNativeMetrics(
                report,
                metrics
            ),
            true
        );
    }
);