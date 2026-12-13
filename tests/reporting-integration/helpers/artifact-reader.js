// Shared reporting artifact readers.

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');


// ==================================================
// 1. Read JSON artifact
// ==================================================

function readJson(
    workspace,
    relativePath
) {

    const filePath = path.join(

        workspace,

        relativePath

    );

    assert.ok(

        fs.existsSync(filePath),

        `Required reporting artifact missing: ${relativePath}`

    );

    try {

        return JSON.parse(

            fs.readFileSync(
                filePath,
                'utf8'
            )

        );

    } catch (error) {

        throw new Error(

            `Invalid JSON artifact: ${relativePath}. ${error.message}`

        );

    }

}


// ==================================================
// 2. Read text artifact
// ==================================================

function readText(
    workspace,
    relativePath
) {

    const filePath = path.join(

        workspace,

        relativePath

    );

    assert.ok(

        fs.existsSync(filePath),

        `Required text artifact missing: ${relativePath}`

    );

    return fs.readFileSync(

        filePath,

        'utf8'

    );

}


// ==================================================
// 3. Read normalized dashboard
// ==================================================

function readDashboard(workspace) {

    return readJson(

        workspace,

        'site/data/dashboard.json'

    );

}


module.exports = {

    readJson,

    readText,

    readDashboard

};