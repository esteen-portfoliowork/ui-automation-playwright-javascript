const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPTS_ROOT = path.resolve(__dirname, '../..');

function createWorkspace() {
    return fs.mkdtempSync(
        path.join(os.tmpdir(), 'playwright-report-tests-')
    );
}

function cleanupWorkspace(workspace) {
    fs.rmSync(workspace, {
        recursive: true,
        force: true
    });
}

function writeFile(workspace, relativePath, content) {
    const filePath = path.join(workspace, relativePath);

    fs.mkdirSync(path.dirname(filePath), {
        recursive: true
    });

    fs.writeFileSync(filePath, content, 'utf8');

    return filePath;
}

function writeJson(workspace, relativePath, data) {
    return writeFile(
        workspace,
        relativePath,
        JSON.stringify(data, null, 2)
    );
}

function readJson(workspace, relativePath) {
    const filePath = path.join(workspace, relativePath);

    return JSON.parse(
        fs.readFileSync(filePath, 'utf8')
    );
}

function runScript(relativeScriptPath, workspace, env = {}) {
    const scriptPath = path.join(
        SCRIPTS_ROOT,
        relativeScriptPath
    );

    return spawnSync(
        process.execPath,
        [scriptPath],
        {
            cwd: workspace,
            encoding: 'utf8',
            env: {
                ...process.env,
                ...env
            }
        }
    );
}

module.exports = {
    fs,
    path,
    createWorkspace,
    cleanupWorkspace,
    writeFile,
    writeJson,
    readJson,
    runScript
};