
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

if (!result.valid || result.blocked) {
    console.error('❌ Release governance enforcement failed.');

    result.errors.forEach(error => {
        console.error(`- ${error}`);
    });

    process.exit(1);
}

console.log('✅ Release governance enforcement passed.');
console.log(`Decision: ${reportResult.report.status}`);
console.log('Deployment authorization: disabled');
console.log('Automatic deployment: disabled');