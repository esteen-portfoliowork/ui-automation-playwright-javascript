
const fs = require('node:fs');
const path = require('node:path');

const {
    readGovernanceReport,
    evaluateGovernanceEnforcement
} = require('./release-governance-enforcement');

// Configuration and generated report are separate files.
const configPath = path.resolve(
    process.cwd(),
    '.github/config/release-governance.json'
);

const reportPath = path.resolve(
    process.cwd(),
    'release-governance.json'
);

// Read governance configuration.
if (!fs.existsSync(configPath)) {
    console.error(
        `Governance configuration not found: ${configPath}`
    );
    process.exit(1);
}

let config;

try {
    config = JSON.parse(
        fs.readFileSync(configPath, 'utf8')
    );
} catch (error) {
    console.error(
        `Unable to read governance configuration: ${error.message}`
    );
    process.exit(1);
}

// Read the generated governance report.
const reportResult = readGovernanceReport(reportPath);

if (!reportResult.valid) {
    console.error(reportResult.error);
    process.exit(1);
}

// Evaluate governance enforcement.
const result = evaluateGovernanceEnforcement(
    reportResult.report,
    config
);

// ---------- Invalid Governance Report ----------

if (!result.valid) {
    console.error(
        '❌ Release governance report validation failed.'
    );

    for (const error of result.errors || []) {
        console.error(`- ${error}`);
    }

    process.exit(1);
}

// ---------- Valid but Blocked Governance ----------

if (result.blocked) {
    console.warn(
        '⚠️ Release Governance decision is blocked.'
    );

    console.log(
        `Decision: ${reportResult.report.status}`
    );

    for (const reason of reportResult.report.reasons || []) {
        console.log(`- ${reason}`);
    }

    console.log('Deployment authorization: disabled');
    console.log('Automatic deployment: disabled');

    // Inspection-only mode must not authorize a release.
    if (process.argv.includes('--inspect-only')) {
        process.exit(0);
    }

    process.exit(1);
}

console.log('✅ Release governance enforcement passed.');
console.log(`Decision: ${reportResult.report.status}`);
console.log('Deployment authorization: disabled');
console.log('Automatic deployment: disabled');