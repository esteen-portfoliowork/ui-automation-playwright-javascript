const fs = require('fs');

const {
    evaluateReleaseGovernance
} = require('../core/release-governance');

function readJson(file) {
    if (!fs.existsSync(file)) {
        return null;
    }

    try {
        return JSON.parse(
            fs.readFileSync(file, 'utf8')
        );
    } catch {
        return null;
    }
}

function writeJson(file, data) {
    fs.writeFileSync(
        file,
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

const evidence = {
    'playwright-results':
        fs.existsSync('playwright-report/results.json'),

    analytics: Boolean(analytics),

    'risk-analysis': Boolean(riskAnalysis),

    'release-readiness': Boolean(releaseReadiness),

    'quality-gates': Boolean(qualityGates),

    'release-recommendations': Boolean(recommendation)
};

const governance = evaluateReleaseGovernance(
    {
        recommendation: {
            status: recommendation?.status
        },

        qualityGate: {
            status: qualityGates?.status
        },

        evidence
    },
    config
);

const report = {
    schemaVersion: '1.0.0',

    ...governance,

    // Existing automated evaluation results
    recommendation:
        recommendation?.status || 'UNAVAILABLE',

    qualityGate:
        qualityGates?.status || 'UNAVAILABLE',

    // Release information
    releaseQualityScore:
        releaseReadiness?.qualityScore ?? null,

    totalModules:
        Array.isArray(riskAnalysis?.modules)
            ? riskAnalysis.modules.length
            : null,

    // Governance information
    governanceDecision:
        governance.status || 'REVIEW REQUIRED',

    releaseEligibility:
        governance.eligible ? 'Eligible' : 'Blocked',

    requiredApprovals:
        Array.isArray(governance.requiredApprovals)
            ? governance.requiredApprovals
            : [],

    // Preserve exception information if the evaluator provides it.
    // Do not invent an exception when none has been recorded.
    exceptionDetails:
        governance.exceptionDetails ??
        governance.exception ??
        null,

    evidence,

    // This evaluator must never authorize deployment.
    deploymentAuthorization: false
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

const missingEvidence = evidenceEntries
    .filter(([, available]) => !available)
    .map(([name]) => name);

const governanceReasons =
    Array.isArray(report.reasons)
        ? report.reasons
        : [];

const requiredApprovals =
    report.requiredApprovals.length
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
    '',
    '## 📋 Required Approvals',
    '',
    '| Section | Information |',
    '|---|---|',
    `| Approval Roles | ${formatTableValue(requiredApprovals)} |`,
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
    '| Section | Information |',
    '|---|---|',
    `| Exception ID | ${formatTableValue(exceptionId)} |`,
    `| Risk Information | ${formatTableValue(exceptionRisk)} |`,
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
    'release-governance.md',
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