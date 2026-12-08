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

function writeReport(cwd, sections) {
    const report = [
        '# 🎭 Playwright Execution Summary',
        '',
        ...sections.flatMap(section => [
            `## ${section.title}`,
            '',
            section.content || '',
            ''
        ])
    ].join('\n');

    fs.writeFileSync(
        path.join(cwd, 'execution-summary.md'),
        report,
        'utf8'
    );
}

function createSections(count, contentLength = 2000) {
    return Array.from(
        { length: count },
        (_, index) => ({
            title: `Test Section ${index + 1}`,
            content: `Content ${index + 1}: ` +
                'A'.repeat(contentLength)
        })
    );
}

function readPayload(cwd, filename) {
    return JSON.parse(
        fs.readFileSync(
            path.join(cwd, filename),
            'utf8'
        )
    );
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

test('missing notification-data.json causes generation failure', () => {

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

        assert.equal(result.status, 1);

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

test('malformed notification-data.json causes generation failure', () => {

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

        assert.equal(result.status, 1);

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


test('should fail with a clear error when Slack channel is missing', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        // Remove the Slack channel from the existing test data.
        const notificationData = JSON.parse(
            fs.readFileSync(
                path.join(cwd, 'notification-data.json'),
                'utf8'
            )
        );

        notificationData.notification.slackChannel = null;

        fs.writeFileSync(
            path.join(cwd, 'notification-data.json'),
            JSON.stringify(notificationData, null, 2),
            'utf8'
        );

        writeReport(cwd, []);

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

        assert.notEqual(
            result.status,
            0,
            'Expected generation to fail when Slack channel is missing.'
        );

        assert.match(
            result.stderr,
            /Slack channel is missing/i
        );

        assert.equal(
            fs.existsSync(
                path.join(cwd, 'manual-slack.json')
            ),
            false,
            'Manual Slack payload should not be generated.'
        );

    } finally {
        fs.rmSync(cwd, {
            recursive: true,
            force: true
        });
    }
});

test('45 or fewer Slack blocks pass without a warning', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, createSections(45));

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

        assert.match(
            result.stdout,
            /Generated Blocks: 45/
        );

        assert.doesNotMatch(
            result.stderr,
            /above the recommended target/i
        );

        const payload = readPayload(cwd, 'manual-slack.json');

        assert.equal(payload.blocks.length, 45);

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('46 to 50 Slack blocks pass with a warning', () => {
    for (const blockCount of [46, 50]) {
        const cwd = createWorkspace('workflow_dispatch');

        try {
            writeReport(cwd, createSections(blockCount));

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

            assert.equal(
                result.status,
                0,
                result.stderr || result.stdout
            );

            assert.match(
                result.stderr,
                /above the recommended target/i
            );

            const payload = readPayload(cwd, 'manual-slack.json');

            assert.equal(payload.blocks.length, blockCount);

        } finally {
            fs.rmSync(cwd, { recursive: true, force: true });
        }
    }
});

test('more than 50 Slack blocks fail validation', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, createSections(51));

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

        assert.match(
            result.stderr,
            /Slack block limit exceeded: 51\/50/i
        );

        assert.equal(
            fs.existsSync(path.join(cwd, 'manual-slack.json')),
            false
        );

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('section text exceeding Slack limit is split into valid blocks', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        const longContent = 'LONG_CONTENT '.repeat(500);

        writeReport(cwd, [
            {
                title: 'Long Execution Details',
                content: longContent
            }
        ]);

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

        const payload = readPayload(cwd, 'manual-slack.json');

        assert.ok(
            payload.blocks.length > 1,
            'Expected long content to be split into multiple blocks.'
        );

        for (const block of payload.blocks) {
            assert.equal(block.type, 'section');
            assert.equal(block.text.type, 'mrkdwn');

            assert.ok(
                block.text.text.length <= 2800,
                `Block exceeded 2800 characters: ${block.text.text.length}`
            );
        }

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        assert.match(combinedText, /Long Execution Details/);
        assert.match(combinedText, /LONG_CONTENT/);

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('combined sections retain all headings and respect text limits', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, [
            {
                title: 'Execution Overview',
                content: 'Execution completed successfully.'
            },
            {
                title: 'Historical Test Trend',
                content: 'Historical test information.'
            },
            {
                title: 'Risk Overview',
                content: 'No critical risks identified.'
            }
        ]);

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

        const payload = readPayload(cwd, 'manual-slack.json');

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        for (const heading of [
            'Execution Overview',
            'Historical Test Trend',
            'Risk Overview'
        ]) {
            assert.ok(
                combinedText.includes(heading),
                `Missing section heading: ${heading}`
            );
        }

        for (const block of payload.blocks) {
            assert.ok(
                block.text.text.length <= 2800,
                'Combined section exceeded the Slack text limit.'
            );
        }

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('report links use valid Slack link formatting', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, [
            {
                title: 'Report Links',
                content: [
                    '| Report | Link |',
                    '|---|---|',
                    '| Execution Report | [Open Report](https://example.com/execution) |',
                    '| Analytics Report | [View Analytics](https://example.com/analytics) |'
                ].join('\n')
            }
        ]);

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

        const payload = readPayload(cwd, 'manual-slack.json');

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        assert.match(
            combinedText,
            /<https:\/\/example\.com\/execution\|Open Report>/
        );

        assert.match(
            combinedText,
            /<https:\/\/example\.com\/analytics\|View Analytics>/
        );

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('empty report sections do not generate unnecessary Slack blocks', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, [
            {
                title: 'Execution Overview',
                content: 'Validation completed successfully.'
            },
            {
                title: 'Empty Historical Trend',
                content: ''
            },
            {
                title: 'Empty Risk Overview',
                content: '   '
            }
        ]);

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

        const payload = readPayload(cwd, 'manual-slack.json');

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        assert.match(combinedText, /Execution Overview/);

        assert.doesNotMatch(combinedText, /Empty Historical Trend/);
        assert.doesNotMatch(combinedText, /Empty Risk Overview/);

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('manual validation excludes Pull Request Details section', () => {
    const cwd = createWorkspace('workflow_dispatch');

    try {
        writeReport(cwd, [
            {
                title: 'Execution Overview',
                content: 'Manual execution completed.'
            },
            {
                title: 'Pull Request Details',
                content: 'PR #123 - Should not appear in manual notification.'
            }
        ]);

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

        const payload = readPayload(cwd, 'manual-slack.json');

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        assert.match(combinedText, /Execution Overview/);
        assert.doesNotMatch(combinedText, /Pull Request Details/);
        assert.doesNotMatch(combinedText, /PR #123/);

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});

test('pull request validation includes Pull Request Details section', () => {
    const cwd = createWorkspace('pull_request');

    try {
        writeReport(cwd, [
            {
                title: 'Execution Overview',
                content: 'Pull request execution completed.'
            },
            {
                title: 'Pull Request Details',
                content: 'PR #123 - Notification generator enhancement.'
            }
        ]);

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

        const payload = readPayload(cwd, 'pr-slack.json');

        const combinedText = payload.blocks
            .map(block => block.text.text)
            .join('\n');

        assert.match(combinedText, /Pull Request Details/);
        assert.match(combinedText, /PR #123/);
        assert.match(
            combinedText,
            /Notification generator enhancement/
        );

    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});