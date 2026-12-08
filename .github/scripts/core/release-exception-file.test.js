const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
    resolveReleaseExceptionFile
} = require('./release-exception-file');

test('resolves exception file from .github/config', () => {
    const rootDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'release-exception-')
    );

    try {
        const configDir = path.join(
            rootDir,
            '.github',
            'config'
        );

        fs.mkdirSync(configDir, { recursive: true });

        const expectedPath = path.join(
            configDir,
            'release-exception.json'
        );

        fs.writeFileSync(
            expectedPath,
            JSON.stringify({ id: 'EXC-001' })
        );

        const result = resolveReleaseExceptionFile(rootDir);

        assert.equal(result, expectedPath);
    } finally {
        fs.rmSync(rootDir, {
            recursive: true,
            force: true
        });
    }
});

test('falls back to root exception file when config file is absent', () => {
    const rootDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'release-exception-')
    );

    try {
        const expectedPath = path.join(
            rootDir,
            'release-exception.json'
        );

        fs.writeFileSync(
            expectedPath,
            JSON.stringify({ id: 'EXC-002' })
        );

        const result = resolveReleaseExceptionFile(rootDir);

        assert.equal(result, expectedPath);
    } finally {
        fs.rmSync(rootDir, {
            recursive: true,
            force: true
        });
    }
});

test('returns null when no exception file exists', () => {
    const rootDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'release-exception-')
    );

    try {
        const result = resolveReleaseExceptionFile(rootDir);

        assert.equal(result, null);
    } finally {
        fs.rmSync(rootDir, {
            recursive: true,
            force: true
        });
    }
});

test('prefers config exception file when both files exist', () => {
    const rootDir = fs.mkdtempSync(
        path.join(os.tmpdir(), 'release-exception-')
    );

    try {
        const configDir = path.join(
            rootDir,
            '.github',
            'config'
        );

        fs.mkdirSync(configDir, { recursive: true });

        const configPath = path.join(
            configDir,
            'release-exception.json'
        );

        const rootPath = path.join(
            rootDir,
            'release-exception.json'
        );

        fs.writeFileSync(configPath, JSON.stringify({
            id: 'EXC-CONFIG'
        }));

        fs.writeFileSync(rootPath, JSON.stringify({
            id: 'EXC-ROOT'
        }));

        const result = resolveReleaseExceptionFile(rootDir);

        assert.equal(result, configPath);
    } finally {
        fs.rmSync(rootDir, {
            recursive: true,
            force: true
        });
    }
});