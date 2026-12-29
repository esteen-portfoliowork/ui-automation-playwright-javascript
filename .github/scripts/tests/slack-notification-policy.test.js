// Slack Notification Policy Regression Tests

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WORKFLOW_DIRECTORY = path.resolve(
    __dirname,
    '../../workflows'
);

function getSlackWorkflows() {

    return fs.readdirSync(WORKFLOW_DIRECTORY)

        .filter(file => /\.ya?ml$/.test(file))

        .map(file => ({

            file,

            content: fs.readFileSync(
                path.join(WORKFLOW_DIRECTORY, file),
                'utf8'
            )

        }))

        .filter(workflow =>
            workflow.content.includes(
                'slackapi/slack-github-action@'
            )
        );
}

// ---------- Slack Notification Policy ----------

test(

    'SNP-001: Slack notification workflows exist',

    () => {

        assert.ok(
            getSlackWorkflows().length > 0,
            'No Slack notification workflows found.'
        );
    }
);

test(

    'SNP-002: Slack workflows include Dependabot protection',

    () => {

        for (const workflow of getSlackWorkflows()) {

            assert.ok(

                workflow.content.includes(
                    'dependabot[bot]'
                ),

                `${workflow.file} lacks Dependabot protection.`

            );
        }
    }
);

test(

    'SNP-003: Slack workflows validate notification eligibility',

    () => {

        for (const workflow of getSlackWorkflows()) {

            assert.match(

                workflow.content,

                /id:\s*slack_eligibility\b/,

                `${workflow.file} lacks Slack eligibility validation.`

            );
        }
    }
);

test(

    'SNP-004: Slack workflows reference notification eligibility',

    () => {

        for (const workflow of getSlackWorkflows()) {

            assert.match(

                workflow.content,

                /steps\.slack_eligibility\.outputs\.eligible\s*==\s*'true'/,

                `${workflow.file} lacks a Slack eligibility condition.`

            );
        }
    }
);