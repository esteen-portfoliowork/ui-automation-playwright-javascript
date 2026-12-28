// Publication Security Integration Tests

const { test } = require('node:test');

const assert = require('node:assert/strict');

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    inspectPublicationFiles,
    createFileInventory,
    validateArchiveIntegrity
} = require(
    '../../.github/scripts/reporting/publication-security'
);

function createFixture(t) {

    const root = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'security-integration-'
        )
    );

    t.after(() => {

        fs.rmSync(
            root,
            {
                recursive: true,
                force: true
            }
        );
    });

    const stage = path.join(
        root,
        'pages'
    );

    const published = path.join(
        root,
        'published'
    );

    function write(directory, relative, content) {

        const file = path.join(
            directory,
            relative
        );

        fs.mkdirSync(
            path.dirname(file),
            { recursive: true }
        );

        fs.writeFileSync(file, content);
    }

    write(
        stage,
        'index.html',
        '<html>QA Reporting Portal</html>'
    );

    for (const suite of [

        'end-to-end',

        'reporting-integration',

        'reporting-portal'

    ]) {

        write(
            stage,
            `reports/${suite}/index.html`,
            `<html>${suite}</html>`
        );
    }

    write(
        published,
        'index.html',
        '<html>Last Valid Publication</html>'
    );

    return {
        stage,
        published,
        write
    };
}

test(
    'PSI-001: safe unified website passes security validation',
    t => {

        const { stage } =
            createFixture(t);

        assert.equal(
            inspectPublicationFiles({ stage }).valid,
            true
        );
    }
);

test(
    'PSI-002: failed test evidence remains publishable',
    t => {

        const { stage, write } =
            createFixture(t);

        write(
            stage,
            'data/dashboard.json',
            '{"status":"FAILED","total":14,"failed":1}'
        );

        assert.equal(
            inspectPublicationFiles({ stage }).valid,
            true
        );
    }
);

const suiteScenarios = [

    {
        id: 'PSI-003',
        suite: 'end-to-end'
    },

    {
        id: 'PSI-004',
        suite: 'reporting-integration'
    },

    {
        id: 'PSI-005',
        suite: 'reporting-portal'
    }
];

for (const scenario of suiteScenarios) {

    test(

        `${scenario.id}: rejects sensitive ${scenario.suite} report`,

        t => {

            const { stage, write } =
                createFixture(t);

            write(
                stage,
                `reports/${scenario.suite}/index.html`,
                'ghp_' + 'A'.repeat(36)
            );

            assert.equal(
                inspectPublicationFiles({ stage }).valid,
                false
            );
        }
    );
}

test(
    'PSI-006: rejects sensitive historical report',
    t => {

        const { stage, write } =
            createFixture(t);

        write(
            stage,
            'reports/history/run-123-attempt-1/end-to-end/index.html',
            'Bearer ' + 'A'.repeat(32)
        );

        assert.equal(
            inspectPublicationFiles({ stage }).valid,
            false
        );
    }
);

test(
    'PSI-007: detects modified retained archive',
    t => {

        const { stage, write } =
            createFixture(t);

        const history = path.join(
            stage,
            'reports',
            'history'
        );

        write(
            history,
            'run-123-attempt-1/index.html',
            'Original archive'
        );

        const before =
            createFileInventory(history);

        write(
            history,
            'run-123-attempt-1/index.html',
            'Modified archive'
        );

        assert.throws(

            () => validateArchiveIntegrity({

                before,

                after:
                    createFileInventory(history)
            }),

            /Unauthorized archive modification/
        );
    }
);

test(
    'PSI-009: rejected staging validation preserves existing website',
    t => {

        const {
            stage,
            published,
            write
        } = createFixture(t);

        const before =
            createFileInventory(published);

        write(
            stage,
            '.env',
            'SYNTHETIC_TEST_VALUE=example'
        );

        assert.equal(
            inspectPublicationFiles({ stage }).valid,
            false
        );

        assert.deepEqual(

            createFileInventory(published),

            before
        );
    }
);