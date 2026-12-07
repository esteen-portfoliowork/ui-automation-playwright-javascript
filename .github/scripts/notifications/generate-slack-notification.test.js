const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.join(__dirname, 'generate-slack-notification.js');

function createWorkspace(eventName) {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'slack-notification-')
    );

    fs.writeFileSync(
        path.join(cwd, 'notification-data.json'),
        JSON.stringify({
            context: {
                eventName,
                buildStatus: 'PASSED',
                qualityGateStatus: 'PASSED'
            },
            metrics: {
                totalTests: 12,
                failedTests: 0
            },
            notification: {
                slackChannel: 'C_TEST_CHANNEL'
            }
        })
    );

    fs.writeFileSync(
        path.join(cwd, 'execution-summary.md'),
        [
            '# 🎭 Playwright Execution Summary',
            '',
            '## Execution Overview',
            '',
            'Validation completed.'
        ].join('\n')
    );

    return cwd;
}

test('push event exits successfully without reading Slack input files', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'slack-push-event-')
    );

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    GITHUB_EVENT_NAME: 'push'
                }
            }
        );

        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /does not require a Slack payload/i);
        assert.equal(
            fs.existsSync(path.join(cwd, 'manual-slack.json')),
            false
        );
        assert.equal(
            fs.existsSync(path.join(cwd, 'pr-slack.json')),
            false
        );
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('unsupported scheduled event exits without generating a payload', () => {
    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'slack-unsupported-event-')
    );

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    GITHUB_EVENT_NAME: 'schedule'
                }
            }
        );

        assert.equal(result.status, 0, result.stderr);
        assert.equal(
            fs.existsSync(path.join(cwd, 'manual-slack.json')),
            false
        );
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('manual event generates manual-slack.json', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    GITHUB_EVENT_NAME: 'workflow_dispatch'
                }
            }
        );

        assert.equal(result.status, 0, result.stderr || result.stdout);

        const payload = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'manual-slack.json'),
                'utf8'
            )
        );

        assert.equal(payload.channel, 'C_TEST_CHANNEL');
        assert.match(payload.text, /Manual Validation/);
        assert.ok(Array.isArray(payload.blocks));
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('pull request event generates pr-slack.json', () => {
    const cwd = createWorkspace('pull_request');

    try {
        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
                cwd,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    GITHUB_EVENT_NAME: 'pull_request'
                }
            }
        );

        assert.equal(result.status, 0, result.stderr || result.stdout);

        const payload = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'pr-slack.json'),
                'utf8'
            )
        );

        assert.equal(payload.channel, 'C_TEST_CHANNEL');
        assert.match(payload.text, /Pull Request Validation/);
        assert.ok(Array.isArray(payload.blocks));
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('missing notification-data.json exits without generating payload', () => {

    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'slack-missing-data-')
    );

    try {

        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
            cwd,
            encoding: 'utf8'
            }
        );

        assert.equal(result.status, 0);

        assert.equal(
        fs.existsSync(path.join(cwd, 'manual-slack.json')),
        false
        );

        assert.equal(
        fs.existsSync(path.join(cwd, 'pr-slack.json')),
        false
        );

    } finally {

    fs.rmSync(cwd, {
        recursive: true,
        force: true
    });

    }

});

test('malformed notification-data.json exits without generating payload', () => {

    const cwd = fs.mkdtempSync(
        path.join(os.tmpdir(), 'slack-invalid-data-')
    );

    fs.writeFileSync(
        path.join(cwd, 'notification-data.json'),
        '{ invalid json'
    );

    try {

        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
            cwd,
            encoding: 'utf8'
            }
        );

        assert.equal(result.status, 0);

        assert.equal(
        fs.existsSync(path.join(cwd, 'manual-slack.json')),
        false
        );

        assert.equal(
        fs.existsSync(path.join(cwd, 'pr-slack.json')),
        false
        );

    } finally {

    fs.rmSync(cwd, {
        recursive: true,
        force: true
    });

    }

});

test('missing slack channel is rejected', () => {

    const cwd = createWorkspace(
        'workflow_dispatch'
    );

    const data = JSON.parse(
        fs.readFileSync(
            path.join(cwd, 'notification-data.json'),
            'utf8'
        )
    );

    delete data.notification.slackChannel;

    fs.writeFileSync(
        path.join(cwd, 'notification-data.json'),
        JSON.stringify(data)
    );

    try {

        const result = spawnSync(
            process.execPath,
            [SCRIPT],
            {
            cwd,
            encoding: 'utf8',
            env: {
                ...process.env,
                GITHUB_EVENT_NAME: 'workflow_dispatch'
            }
            }
        );

        assert.notEqual(result.status, 0);

    } finally {

    fs.rmSync(
        cwd,
        {
        recursive: true,
        force: true
        }
    );
    }

});