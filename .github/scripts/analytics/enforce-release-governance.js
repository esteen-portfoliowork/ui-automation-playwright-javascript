const fs = require('node:fs');
const path = require('node:path');

const {
    evaluateGovernanceEnforcement
} = require('../core/release-governance-enforcement');

const ROOT_DIR = path.resolve(__dirname, '../../..');

const REPORT_PATH = path.join(
    ROOT_DIR,
    'release-governance.json'
);

const CONFIG_PATH = path.join(
    ROOT_DIR,
    '.github/config/release-governance.json'
);

function readJson(filePath, description) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`${description} is missing: ${filePath}`);
    }

    try {
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
        throw new Error(
            `${description} contains invalid JSON: ${error.message}`
        );
    }
}

function main() {
    let report;
    let config;

    try {
        report = readJson(REPORT_PATH, 'Release Governance report');
        config = readJson(CONFIG_PATH, 'Release Governance configuration');
    } catch (error) {
        console.error(`❌ ${error.message}`);
        process.exitCode = 1;
        return;
    }

    const result = evaluateGovernanceEnforcement(
        report,
        config,
        new Date().toISOString()
    );

    console.log('\n🏛️ Release Governance Enforcement');
    console.log('--------------------------------');
    console.log(`Decision: ${report.status || 'UNKNOWN'}`);
    console.log(`Eligible: ${report.eligible}`);
    console.log(
        `Required Approvals: ${
            Array.isArray(report.requiredApprovals)
                ? report.requiredApprovals.join(', ') || 'None'
                : 'Invalid'
        }`
    );

    if (!result.valid) {
        console.error('❌ Governance report validation failed.');

        for (const error of result.errors) {
            console.error(`- ${error}`);
        }

        process.exitCode = 1;
        return;
    }

    console.log('Governance report consistency: VALID');
    console.log('Deployment Authorization: false');
    console.log('Automatic Deployment: false');
    console.log('--------------------------------');

    if (result.blocked) {
        console.error(
            `❌ Release blocked by governance decision: ${report.status}`
        );
        process.exitCode = 1;
        return;
    }

    if (report.status === 'CONDITIONAL GO') {
        console.log(
            '⚠️ Conditional release: required approvals must still be completed through the protected deployment environment.'
        );
    } else {
        console.log(
            '✅ Governance requirements for GO have been satisfied.'
        );
    }

    console.log(
        'ℹ️ This check does not authorize or perform deployment.'
    );

    process.exitCode = 0;
}

if (require.main === module) {
    main();
}

module.exports = {
    main
};