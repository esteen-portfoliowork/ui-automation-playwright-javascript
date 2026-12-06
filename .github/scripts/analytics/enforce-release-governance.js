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
    if (!fs.existsSync(REPORT_PATH)) {
        console.error(
            '❌ Release Governance report is missing.'
        );
        process.exitCode = 1;
        return;
    }

    let report;

    try {
        report = JSON.parse(
            fs.readFileSync(REPORT_PATH, 'utf8')
        );
    } catch (error) {
        console.error(
            `❌ Unable to read Release Governance report: ${error.message}`
        );
        process.exitCode = 1;
        return;
    }

    const validDecisions = [
        'GO',
        'CONDITIONAL GO',
        'NO-GO',
        'REVIEW REQUIRED'
    ];

    if (!validDecisions.includes(report.status)) {
        console.error(
            '❌ Release Governance decision is missing or invalid.'
        );
        process.exitCode = 1;
        return;
    }

    console.log('\n🏛️ Release Governance Enforcement');
    console.log('--------------------------------');
    console.log(`Decision: ${report.status}`);
    console.log(`Eligible: ${report.eligible}`);
    console.log(
        `Required Approvals: ${(report.requiredApprovals || []).join(', ') || 'None'}`
    );
    console.log('Deployment Authorization: false');
    console.log('--------------------------------');

    if (
        report.deploymentAuthorization !== false ||
        report.automaticDeployment !== false
    ) {
        console.error(
            '❌ Governance report contains an invalid deployment authorization state.'
        );
        process.exitCode = 1;
        return;
    }

    if (
        report.status === 'NO-GO' ||
        report.status === 'REVIEW REQUIRED'
    ) {
        console.error(
            `❌ Release blocked by governance decision: ${report.status}`
        );
        process.exitCode = 1;
        return;
    }

    if (report.status === 'CONDITIONAL GO') {
        console.log(
            '⚠️ Conditional release: required approvals must be completed through the protected deployment environment.'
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