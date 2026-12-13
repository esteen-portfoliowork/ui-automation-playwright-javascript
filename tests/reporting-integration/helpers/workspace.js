

// Manage isolated reporting integration workspaces.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {

    ROOT_DIR,

    CONFIG_PATHS

} = require('../config/pipeline.config');


// ==================================================
// 1. Copy required repository files
// ==================================================

function copyRepositoryPath(
    workspace,
    relativePath
) {

    const source = path.join(
        ROOT_DIR,
        relativePath
    );

    const destination = path.join(
        workspace,
        relativePath
    );

    if (!fs.existsSync(source)) {

        throw new Error(
            `Required integration input missing: ${relativePath}`
        );

    }

    fs.mkdirSync(
        path.dirname(destination),
        { recursive: true }
    );

    fs.cpSync(
        source,
        destination,
        { recursive: true }
    );

}


// ==================================================
// 2. Validate required repository configuration
// ==================================================

function validateRepositoryConfiguration() {

    const missingPaths = CONFIG_PATHS.filter(

        relativePath => !fs.existsSync(

            path.join(ROOT_DIR, relativePath)

        )

    );

    if (missingPaths.length > 0) {

        throw new Error(

            [

                'Required reporting configuration is missing:',

                ...missingPaths.map(
                    relativePath => `- ${relativePath}`
                ),

                'Verify CONFIG_PATHS in pipeline.config.js.'

            ].join('\n')

        );

    }

}


// ==================================================
// 3. Create isolated workspace
// ==================================================

function createWorkspace() {

    // Validate required configuration before
    // creating an isolated workspace.
    validateRepositoryConfiguration();

    const workspace = fs.mkdtempSync(
        path.join(
            os.tmpdir(),
            'qa-reporting-integration-'
        )
    );

    try {

        // Copy reporting implementation.
        copyRepositoryPath(
            workspace,
            '.github/scripts'
        );

        // Copy frontend implementation.
        copyRepositoryPath(
            workspace,
            'site/assets'
        );

        copyRepositoryPath(
            workspace,
            'site/index.html'
        );

        // Copy explicitly configured policy files.
        for (const relativePath of CONFIG_PATHS) {

            copyRepositoryPath(
                workspace,
                relativePath
            );

        }

        // Verify configuration was successfully copied.
        for (const relativePath of CONFIG_PATHS) {

            const configurationPath = path.join(
                workspace,
                relativePath
            );

            if (!fs.existsSync(configurationPath)) {

                throw new Error(
                    `Integration configuration was not copied: ${relativePath}`
                );

            }

        }

        // Prepare required output directories.
        fs.mkdirSync(
            path.join(
                workspace,
                'playwright-report'
            ),
            { recursive: true }
        );

        fs.mkdirSync(
            path.join(
                workspace,
                'site/data'
            ),
            { recursive: true }
        );

        // Preserve CommonJS behavior for
        // existing reporting generators.
        fs.writeFileSync(
            path.join(
                workspace,
                'package.json'
            ),
            JSON.stringify({
                private: true,
                type: 'commonjs'
            }, null, 4)
        );

        return workspace;

    } catch (error) {

        removeWorkspace(workspace);

        throw error;

    }

}


// ==================================================
// 4. Remove workspace
// ==================================================

function removeWorkspace(workspace) {

    fs.rmSync(
        workspace,
        {
            recursive: true,
            force: true
        }
    );

}


// ==================================================
// 5. Export workspace utilities
// ==================================================

module.exports = {

    createWorkspace,

    removeWorkspace

};

