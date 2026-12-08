const fs = require('fs');
const path = require('node:path');

const {
    evaluateReleaseGovernance
} = require('../core/release-governance');

const {
    resolveReleaseExceptionFile
} = require('../core/release-exception-file');

const rootDir = process.cwd();

function resolvePath(file) {
    return path.resolve(rootDir, file);
}

function readJson(file) {
    const filePath = resolvePath(file);

    if (!fs.existsSync(filePath)) {
        return null;
    }

    try {
        return JSON.parse(
            fs.readFileSync(filePath, 'utf8')
        );
    } catch (error) {
        console.warn(
            `⚠️ Unable to read optional JSON file "${file}": ${error.message}`
        );

        return null;
    }
}

function writeJson(file, data) {
    fs.writeFileSync(
        resolvePath(file),
        JSON.stringify(data, null, 2) + '\n'
    );
}

const config = readJson(
    '.github/config/release-governance.json'
);

if (!config) {
    throw new Error(
        'Release Governance configuration is unavailable.'
    );
}

const recommendation = readJson(
    'release-recommendations.json'
);

const qualityGates = readJson(
    'quality-gates.json'
);

const analytics = readJson(
    'analytics.json'
);

const riskAnalysis = readJson(
    'risk-analysis.json'
);

const releaseReadiness = readJson(
    'release-readiness.json'
);

// const exception = readJson(
//     'release-exception.json'
// );

// Release-specific exception records are stored with the governance
// configuration. Do not read a similarly named repository-root file.
// const EXCEPTION_PATH =
//     '.github/config/release-exception.json';

// const exception = readJson(EXCEPTION_PATH);

// const exceptionPath = resolveReleaseExceptionFile(rootDir);

// let exception = null;

// if (exceptionPath) {
//     exception = JSON.parse(
//         fs.readFileSync(exceptionPath, 'utf8')
//     );
// 

const exceptionPath = resolveReleaseExceptionFile(rootDir);

const exception = exceptionPath
    ? readJson(
        path.isAbsolute(exceptionPath)
            ? path.relative(rootDir, exceptionPath)
            : exceptionPath
    )
    : null;

const evidence = {
    'playwright-results':
        fs.existsSync(resolvePath('playwright-report/results.json')),

    analytics: Boolean(analytics),

    'risk-analysis': Boolean(riskAnalysis),

    'release-readiness': Boolean(releaseReadiness),

    'quality-gates': Boolean(qualityGates),

    'release-recommendations': Boolean(recommendation)
};

const governance = evaluateReleaseGovernance(
    {
        recommendation: {
            status: recommendation?.recommendation
        },

        qualityGate: {
            status: qualityGates?.status
        },

        evidence,

        exception
    },
    config
);

const acceptedException =
    governance.status === 'CONDITIONAL GO'
        ? governance.exception
        : null;

const requiredApprovals =
    Array.isArray(governance.requiredApprovals)
        ? governance.requiredApprovals
        : [];

const missingEvidence =
    Array.isArray(governance.missingEvidence)
        ? governance.missingEvidence
        : [];

const report = {
    ...governance,

    schemaVersion: '1.0.0',

    generatedAt: new Date().toISOString(),

    recommendation:
        recommendation?.recommendation || 'UNAVAILABLE',

    qualityGate:
        qualityGates?.status || 'UNAVAILABLE',

    releaseQualityScore:
        releaseReadiness?.qualityScore ??
        releaseReadiness?.score ??
        riskAnalysis?.releaseReadiness?.qualityScore ??
        null,

    totalModules:
        Array.isArray(riskAnalysis?.modules)
            ? riskAnalysis.modules.length
            : null,

    governanceDecision:
        governance.status || 'REVIEW REQUIRED',

    releaseEligibility:
        governance.status === 'NO-GO' ||
        governance.status === 'REVIEW REQUIRED'
            ? 'Blocked'
            : governance.status === 'CONDITIONAL GO'
                ? 'Pending Required Approvals'
                : governance.eligible === true
                    ? 'Eligible'
                    : 'Blocked',

    requiredApprovals,

    // The submitted record is retained for reporting.
    exceptionDetails: exception,

    // Only a valid exception accepted by the evaluator
    // is treated as an accepted conditional exception.
    exceptionAccepted: Boolean(acceptedException),

    acceptedExceptionDetails: acceptedException,

    evidence,

    missingEvidence,

    qualityGateOverrideAllowed: false,

    deploymentAuthorization: false,

    automaticDeployment: false
};

writeJson(
    'release-governance.json',
    report
);

// Helpers for readable Markdown table values.
function formatValue(value) {
    if (value === null || value === undefined || value === '') {
        return 'N/A';
    }

    if (Array.isArray(value)) {
        return value.length
            ? value.join(', ')
            : 'None';
    }

    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    return String(value);
}

function formatTableValue(value) {
    return formatValue(value)
        .replace(/\|/g, '\\|')
        .replace(/\r?\n/g, '<br>');
}

const evidenceEntries = Object.entries(report.evidence);

const availableEvidence = evidenceEntries
    .filter(([, available]) => available)
    .map(([name]) => name);

// const missingEvidence = evidenceEntries
//     .filter(([, available]) => !available)
//     .map(([name]) => name);
// const missingEvidence = report.missingEvidence || [];

const governanceReasons =
    Array.isArray(report.reasons)
        ? report.reasons
        : [];

const approvalDisplay =
    report.requiredApprovals.length > 0
        ? report.requiredApprovals
        : ['None specified'];

const exceptionDetails = report.exceptionDetails;

const exceptionId =
    exceptionDetails?.id ??
    exceptionDetails?.exceptionId ??
    'None recorded';

const exceptionRisk =
    exceptionDetails?.risk ??
    exceptionDetails?.riskInformation ??
    'None recorded';

const lines = [
    '# 🏛️ Release Governance Report',
    '',
    '## Governance Overview',
    '',
    '| Section | Information |',
    '|---|---|',
    `| Governance Decision | ${formatTableValue(report.governanceDecision)} |`,
    `| Release Recommendation | ${formatTableValue(report.recommendation)} |`,
    `| Quality Gate Status | ${formatTableValue(report.qualityGate)} |`,
    `| Release Eligibility | ${formatTableValue(report.releaseEligibility)} |`,
    `| Release Quality Score | ${formatTableValue(report.releaseQualityScore)} |`,
    `| Total Modules | ${formatTableValue(report.totalModules)} |`,
    `| Conditional Eligibility | ${formatTableValue(report.conditionallyEligible ? 'Pending Required Approvals' : 'No')} |`,
    `| Quality Gate Override | ${formatTableValue('Not Allowed')} |`,
    `| Approval Required | ${formatTableValue(approvalDisplay)} |`,
    '',
    '## 📋 Required Approvals',
    '',
    '| Section | Information |',
    '|---|---|',
    `| Approval Roles | ${formatTableValue(approvalDisplay)} |`,
    '',
    '## 📁 Release Evidence',
    '',
    '| Section | Information |',
    '|---|---|',
    `| Evidence Status | ${evidenceEntries.length ? 'Evaluated' : 'Unavailable'} |`,
    `| Available Evidence | ${formatTableValue(availableEvidence)} |`,
    `| Missing Evidence | ${formatTableValue(missingEvidence)} |`,
    '',
    '### Evidence Details',
    '',
    '| Evidence | Status |',
    '|---|---|',
    ...evidenceEntries.map(
        ([name, available]) =>
            `| ${formatTableValue(name)} | ${available ? '✅ Available' : '❌ Missing'} |`
    ),
    '',
    '## ⚠️ Exception Details',
    '',

    `| Exception Submitted | ${report.exceptionDetails ? 'Yes' : 'No'} |`,
    `| Exception Accepted | ${report.exceptionAccepted ? 'Yes' : 'No'} |`,
    '',

    '| Exception Field | Information |',
    '|---|---|',
    `| Exception ID | ${formatTableValue(report.exceptionDetails?.id || 'None recorded')} |`,
    `| Description | ${formatTableValue(report.exceptionDetails?.description || 'N/A')} |`,
    `| Justification | ${formatTableValue(report.exceptionDetails?.justification || 'N/A')} |`,
    `| Risk Owner | ${formatTableValue(report.exceptionDetails?.riskOwner || 'N/A')} |`,
    `| Risk Level | ${formatTableValue(report.exceptionDetails?.riskLevel || 'N/A')} |`,
    `| Mitigation Plan | ${formatTableValue(report.exceptionDetails?.mitigationPlan || 'N/A')} |`,
    `| Expiration Date | ${formatTableValue(report.exceptionDetails?.expirationDate || 'N/A')} |`,
    '',
    '## 📝 Governance Reasons',
    '',
    ...(governanceReasons.length
        ? governanceReasons.map(
            reason => `- ${formatTableValue(reason)}`
        )
        : ['- No governance reasons recorded.']),
    '',
    '## 🚀 Deployment Authorization',
    '',
    '| Section | Information |',
    '|---|---|',
    '| Deployment Authorization | **No** |',
    '| Automatic Deployment | **No** |',
    '',
    'Deployment is not automatically authorized by this governance evaluation.',
    '',
    `**Generated At:** ${formatTableValue(report.generatedAt)}`,
    ''
];

fs.writeFileSync(
    resolvePath('release-governance.md'),
    lines.join('\n'),
    'utf8'
);

console.log('🏛️ Release Governance Evaluation');
console.log('--------------------------------');
console.log(`Decision: ${report.governanceDecision}`);
console.log(`Recommendation: ${report.recommendation}`);
console.log(`Quality Gate: ${report.qualityGate}`);
console.log(`Eligible: ${report.eligible}`);
console.log(`Blocked: ${report.blocked}`);
console.log(`Required Approvals: ${report.requiredApprovals.length}`);
console.log(`Available Evidence: ${availableEvidence.length}`);
console.log(`Missing Evidence: ${missingEvidence.length}`);
console.log('Deployment Authorization: false');
console.log('--------------------------------');
console.log('✅ Release Governance reports generated.');