const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {

    ROOT_DIR,

    CONFIG_PATHS,

    REQUIRED_ARTIFACTS

} = require('./config/pipeline.config');

const {

    createWorkspace,

    removeWorkspace

} = require('./helpers/workspace');


// ==================================================
// WS-001 — Required repository configuration
// ==================================================

test(

    'WS-001: required reporting configuration exists',

    () => {

        assert.ok(

            CONFIG_PATHS.length > 0,

            'Required reporting configuration is not defined.'

        );

        assert.ok(

            CONFIG_PATHS.includes(
                '.github/config/quality-gates.json'
            ),

            'Quality Gate configuration is not registered.'

        );

        for (const relativePath of CONFIG_PATHS) {

            assert.ok(

                fs.existsSync(

                    path.join(ROOT_DIR, relativePath)

                ),

                `Missing repository configuration: ${relativePath}`

            );

        }

    }

);


// ==================================================
// WS-002 — Configuration copied successfully
// ==================================================

test(

    'WS-002: copies required configuration into isolated workspace',

    (t) => {

        const workspace = createWorkspace();

        t.after(() => {

            removeWorkspace(workspace);

        });

        for (const relativePath of CONFIG_PATHS) {

            assert.ok(

                fs.existsSync(

                    path.join(workspace, relativePath)

                ),

                `Missing workspace configuration: ${relativePath}`

            );

        }

    }

);


// ==================================================
// WS-003 — Configuration integrity
// ==================================================

test(

    'WS-003: copied configuration matches repository configuration',

    (t) => {

        const workspace = createWorkspace();

        t.after(() => {

            removeWorkspace(workspace);

        });

        for (const relativePath of CONFIG_PATHS) {

            const source = path.join(

                ROOT_DIR,

                relativePath

            );

            const destination = path.join(

                workspace,

                relativePath

            );

            assert.deepEqual(

                fs.readFileSync(destination),

                fs.readFileSync(source),

                `Configuration mismatch: ${relativePath}`

            );

        }

    }

);


// ==================================================
// WS-004 — Generated artifact isolation
// ==================================================

test(

    'WS-004: workspace does not contain stale reporting artifacts',

    (t) => {

        const workspace = createWorkspace();

        t.after(() => {

            removeWorkspace(workspace);

        });

        for (const artifact of REQUIRED_ARTIFACTS) {

            assert.equal(

                fs.existsSync(

                    path.join(workspace, artifact)

                ),

                false,

                `Unexpected stale artifact: ${artifact}`

            );

        }

    }

);


// ==================================================
// WS-005 — Independent workspace creation
// ==================================================

test(

    'WS-005: creates independent integration workspaces',

    (t) => {

        const first = createWorkspace();

        t.after(() => {

            removeWorkspace(first);

        });

        const second = createWorkspace();

        t.after(() => {

            removeWorkspace(second);

        });

        assert.notEqual(

            first,

            second

        );

        const markerFile = path.join(

            first,

            'workspace-marker.txt'

        );

        fs.writeFileSync(

            markerFile,

            'Integration workspace isolation'

        );

        assert.equal(

            fs.existsSync(

                path.join(

                    second,

                    'workspace-marker.txt'

                )

            ),

            false

        );

    }

);