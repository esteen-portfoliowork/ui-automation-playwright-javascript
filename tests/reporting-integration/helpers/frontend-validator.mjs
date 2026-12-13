// Validate generated dashboard data using
// the actual frontend validation module.

import fs from 'node:fs';
import path from 'node:path';

import {
    pathToFileURL
} from 'node:url';

import assert from 'node:assert/strict';


const workspace = process.argv[2];

assert.ok(
    workspace,
    'Integration workspace path is required.'
);


// ==================================================
// 1. Configure copied frontend as ES modules
// ==================================================

const frontendDirectory = path.join(

    workspace,

    'site/assets/js'

);

fs.writeFileSync(

    path.join(

        frontendDirectory,

        'package.json'

    ),

    JSON.stringify({

        type: 'module'

    })

);


// ==================================================
// 2. Import actual frontend validator
// ==================================================

const validatorPath = path.join(

    frontendDirectory,

    'dashboard/dashboard-validation.js'

);

const {

    validateDashboardData

} = await import(

    pathToFileURL(validatorPath).href

);


// ==================================================
// 3. Read generated dashboard
// ==================================================

const dashboard = JSON.parse(

    fs.readFileSync(

        path.join(

            workspace,

            'site/data/dashboard.json'

        ),

        'utf8'

    )

);


// ==================================================
// 4. Validate frontend data contract
// ==================================================

const result = validateDashboardData(

    dashboard

);

assert.equal(

    result.valid,

    true,

    JSON.stringify(result, null, 4)

);

console.log(

    'Frontend dashboard contract validation passed.'

);