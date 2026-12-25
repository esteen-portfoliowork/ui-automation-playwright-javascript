// GitHub Pages Deployment Ownership Tests

const test = require('node:test');
const assert = require('node:assert/strict');

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(
    __dirname,
    '../../..'
);

const WORKFLOW_DIRECTORY = path.join(

    ROOT_DIR,

    '.github/workflows'
);

const AUTHORITATIVE_WORKFLOW =
    'official-reporting.yml';

// ---------- Workflow Utilities ----------

function readWorkflows() {

    return fs.readdirSync(WORKFLOW_DIRECTORY)

        .filter(name =>
            /\.(yml|yaml)$/.test(name)
        )

        .map(name => ({

            name,

            content: fs.readFileSync(

                path.join(
                    WORKFLOW_DIRECTORY,
                    name
                ),

                'utf8'
            )
        }));
}

function countMatches(content, expression) {

    return [
        ...content.matchAll(expression)
    ].length;
}

function getOfficialWorkflow() {

    return fs.readFileSync(

        path.join(

            WORKFLOW_DIRECTORY,

            AUTHORITATIVE_WORKFLOW
        ),

        'utf8'
    );
}

function getPublicationJob() {

    const workflow =
        getOfficialWorkflow();

    const match = workflow.match(

        /^ {4}publish-official-reports:\s*$/m
    );

    assert.ok(

        match,

        'Authoritative publication job is missing.'
    );

    const remaining = workflow.slice(

        match.index + match[0].length
    );

    const nextJob = remaining.search(

        /^ {4}[A-Za-z0-9_-]+:\s*$/m
    );

    return nextJob === -1

        ? remaining

        : remaining.slice(0, nextJob);
}

// ---------- Deployment Ownership ----------

test(

    'PDO-001: only one GitHub Pages deployment action exists',

    () => {

        const deployments = readWorkflows()

            .map(workflow => ({

                name: workflow.name,

                count: countMatches(

                    workflow.content,

                    /^\s*uses:\s*['"]?actions\/deploy-pages@/gm
                )
            }))

            .filter(workflow =>
                workflow.count > 0
            );

        assert.deepEqual(

            deployments,

            [
                {
                    name: AUTHORITATIVE_WORKFLOW,
                    count: 1
                }
            ]
        );
    }
);

test(

    'PDO-002: only one Pages artifact upload action exists',

    () => {

        const uploads = readWorkflows()

            .map(workflow => ({

                name: workflow.name,

                count: countMatches(

                    workflow.content,

                    /^\s*uses:\s*['"]?actions\/upload-pages-artifact@/gm
                )
            }))

            .filter(workflow =>
                workflow.count > 0
            );

        assert.deepEqual(

            uploads,

            [
                {
                    name: AUTHORITATIVE_WORKFLOW,
                    count: 1
                }
            ]
        );
    }
);

test(

    'PDO-003: legacy branch deployment actions are absent',

    () => {

        for (const workflow of readWorkflows()) {

            assert.doesNotMatch(

                workflow.content,

                /^\s*uses:\s*['"]?(?:peaceiris\/actions-gh-pages|JamesIves\/github-pages-deploy-action)@/gim,

                `Legacy deployment action in ${workflow.name}`
            );
        }
    }
);

test(

    'PDO-004: legacy dashboard deployment workflow is removed',

    () => {

        assert.equal(

            fs.existsSync(

                path.join(

                    WORKFLOW_DIRECTORY,

                    'deploy-pages.yml'
                )
            ),

            false
        );
    }
);

// ---------- Deployment Concurrency ----------

test(

    'PDO-005: Pages deployment uses shared concurrency group',

    () => {

        const job = getPublicationJob();

        assert.match(

            job,

            /^\s*group:\s*qa-reporting-pages\s*$/m
        );

        assert.match(

            job,

            /^\s*cancel-in-progress:\s*false\s*$/m
        );
    }
);

// ---------- Publication Eligibility ----------

test(

    'PDO-006: publication retains official eligibility guards',

    () => {

        const job = getPublicationJob();

        const requiredGuards = [

            "!cancelled()",

            "vars.QA_PUBLISH_DETAILED_REPORTS == 'true'",

            "needs.validate-execution.result == 'success'",

            "needs.validate-execution.outputs.official_eligible == 'true'",

            "needs.validate-execution.outputs.publication_eligible == 'true'",

            "needs.retain-official-history.result == 'success'"
        ];

        for (const guard of requiredGuards) {

            assert.ok(

                job.includes(guard),

                `Missing publication guard: ${guard}`
            );
        }
    }
);

// ---------- Unified Artifact ----------

test(

    'PDO-007: Pages artifact uses complete staging directory',

    () => {

        const job = getPublicationJob();

        assert.match(

            job,

            /^\s*path:\s*official-reporting-results\/pages\/?\s*$/m
        );
    }
);

// ---------- Validation Order ----------

test(

    'PDO-008: final publication validation precedes upload and deployment',

    () => {

        const job = getPublicationJob();

        const validation = job.indexOf(

            'validate-pages-publication.js'
        );

        const upload = job.indexOf(

            'actions/upload-pages-artifact@'
        );

        const deployment = job.indexOf(

            'actions/deploy-pages@'
        );

        assert.ok(
            validation >= 0
        );

        assert.ok(
            upload > validation
        );

        assert.ok(
            deployment > upload
        );
    }
);