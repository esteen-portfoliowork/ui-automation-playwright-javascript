const test = require('node:test');
const assert = require('node:assert/strict');

const {

    SCENARIOS

} = require('./fixtures/reporting-scenarios');

const {

    REQUIRED_ARTIFACTS,

    GENERATORS

} = require('./config/pipeline.config');

const {

    runScenario

} = require('./helpers/pipeline-runner');

const {

    readJson

} = require('./helpers/artifact-reader');


// ==================================================
// PG-001 — Required artifact generation
// ==================================================

test(

    'PG-001: generates all required reporting artifacts',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        for (const artifact of REQUIRED_ARTIFACTS) {

            const data = readJson(

                workspace,

                artifact

            );

            assert.ok(

                data !== null &&
                typeof data === 'object' &&
                !Array.isArray(data),

                `Invalid reporting artifact: ${artifact}`

            );

        }

    }

);


// ==================================================
// PG-002 — Generator execution
// ==================================================

test(

    'PG-002: executes reporting generators in configured order',

    (t) => {

        const { generatorResults } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        assert.deepEqual(

            generatorResults.map(
                result => result.script
            ),

            GENERATORS

        );

        for (const result of generatorResults) {

            assert.equal(

                result.exitCode,

                0,

                `${result.script} failed.`

            );

        }

    }

);


// ==================================================
// PG-003 — Analytics structure
// ==================================================

test(

    'PG-003: generates valid analytics structure',

    (t) => {

        const { workspace } = runScenario(

            t,

            SCENARIOS.ALL_PASSED

        );

        const analytics = readJson(

            workspace,

            'analytics.json'

        );

        assert.ok(

            analytics.execution &&
            typeof analytics.execution === 'object'

        );

        assert.ok(

            Array.isArray(
                analytics.applications
            )

        );

        assert.ok(

            Array.isArray(
                analytics.modules
            )

        );

        assert.ok(

            analytics.applications.length > 0

        );

        assert.ok(

            analytics.modules.length > 0

        );

    }

);


// ==================================================
// PG-004 — Failed application execution
// ==================================================

test(

    'PG-004: failed application tests still generate valid reporting artifacts',

    (t) => {

        const {

            workspace,

            playwrightReport

        } = runScenario(

            t,

            SCENARIOS.FAILED_TESTS

        );

        assert.equal(

            playwrightReport.stats.unexpected,

            1

        );

        for (const artifact of REQUIRED_ARTIFACTS) {

            readJson(

                workspace,

                artifact

            );

        }

    }

);