const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    extractHistoricalSuiteRecords
} = require('./historical-data');

const { readHistoricalData } = require('./historical-data');

function withTempFile(content, callback) {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'historical-data-')
    );
    const file = path.join(directory, 'previous-summary.json');

    try {
        if (content !== undefined) {
            fs.writeFileSync(
                file,
                typeof content === 'string'
                    ? content
                    : JSON.stringify(content)
            );
        }

        callback(file);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

const validRun = {
    total: 10,
    passed: 9,
    failed: 0,
    flaky: 1,
    skipped: 0,
    durationSeconds: 12.5,
    successful: false
};

test('missing history is a valid empty baseline', () => {
    withTempFile(undefined, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, true);
        assert.equal(result.exists, false);
        assert.deepEqual(result.runs, []);
    });
});

test('valid historical runs are returned', () => {
    withTempFile({ runs: [validRun] }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, true);
        assert.equal(result.runs.length, 1);
        assert.deepEqual(result.runs[0], validRun);
    });
});

test('empty runs array is valid', () => {
    withTempFile({ runs: [] }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, true);
        assert.deepEqual(result.runs, []);
    });
});

test('malformed JSON is unavailable', () => {
    withTempFile('{ invalid json', file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /could not be parsed/i);
        assert.deepEqual(result.runs, []);
    });
});

test('missing runs array is invalid', () => {
    withTempFile({ history: [] }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /array/i);
    });
});

test('non-array runs is invalid', () => {
    withTempFile({ runs: {} }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
    });
});

test('invalid numeric fields are rejected', () => {
    withTempFile({
        runs: [{ ...validRun, flaky: 'one' }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /flaky/i);
    });
});

test('executed counts cannot exceed total', () => {
    withTempFile({
        runs: [{ ...validRun, passed: 10, failed: 1 }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /greater than its total/i);
    });
});

test('invalid optional duration is rejected', () => {
    withTempFile({
        runs: [{ ...validRun, durationSeconds: -1 }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /durationSeconds/i);
    });
});

test('negative counts are rejected', () => {
    withTempFile({
        runs: [{ ...validRun, failed: -1 }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
        assert.match(result.reason, /failed/i);
    });
});

test('missing required run properties are rejected', () => {
    withTempFile({
        runs: [{ total: 10, passed: 10 }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
    });
});

test('invalid successful flag is rejected', () => {
    withTempFile({
        runs: [{ ...validRun, successful: 'yes' }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
    });
});

test('multiple valid runs are accepted', () => {
    withTempFile({
        runs: [
            validRun,
            {
                total: 20,
                passed: 19,
                failed: 0,
                flaky: 1,
                skipped: 0,
                durationSeconds: 20,
                successful: false
            }
        ]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, true);
        assert.equal(result.runs.length, 2);
    });
});

test('successful run with failures is rejected', () => {
    withTempFile({
        runs: [{ ...validRun, successful: true, failed: 1 }]
    }, file => {
        const result = readHistoricalData(file);
        assert.equal(result.valid, false);
    });
});

// ---------- Shared Historical Extraction Tests ----------

test(
    'HD-015: extracts verified empty historical records',
    () => {

        const result =
            extractHistoricalSuiteRecords({

                runs: []
            });

        assert.deepEqual(result, {

            records: [],

            excludedLegacyRecords: 0
        });
    }
);

test(
    'HD-016: excludes legacy historical records',
    () => {

        const result =
            extractHistoricalSuiteRecords({

                runs: [
                    {
                        schemaVersion: '1.0.0'
                    }
                ]
            });

        assert.deepEqual(

            result.records,

            []
        );

        assert.equal(

            result.excludedLegacyRecords,

            1
        );
    }
);

test(
    'HD-017: prefers retained archives over active runs',
    () => {

        const result =
            extractHistoricalSuiteRecords({

                archives: [
                    {
                        schemaVersion: '1.0.0'
                    },
                    {
                        schemaVersion: '1.0.0'
                    }
                ],

                runs: []
            });

        assert.equal(

            result.excludedLegacyRecords,

            2
        );
    }
);

test(
    'HD-018: rejects a missing historical snapshot',
    () => {

        assert.throws(

            () => extractHistoricalSuiteRecords(null),

            /Historical snapshot must be an object/
        );
    }
);

test(
    'HD-019: rejects an invalid historical runs array',
    () => {

        assert.throws(

            () => extractHistoricalSuiteRecords({

                runs: {}
            }),

            /valid runs array/
        );
    }
);

test(
    'HD-020: rejects malformed historical records',
    () => {

        assert.throws(

            () => extractHistoricalSuiteRecords({

                runs: [null]
            }),

            /Historical run 1 must be an object/
        );
    }
);

test(
    'HD-021: rejects malformed multi-suite historical records',
    () => {

        assert.throws(

            () => extractHistoricalSuiteRecords({

                runs: [
                    {
                        schemaVersion: '2.0.0',
                        suiteHistory: []
                    }
                ]
            })
        );
    }
);