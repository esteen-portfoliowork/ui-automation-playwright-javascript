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
    recommendation: recommendation?.status || 'UNAVAILABLE',
    qualityGate: qualityGates?.status || 'UNAVAILABLE',
    evidence,
    releaseQualityScore:
        releaseReadiness?.qualityScore ?? null,
    totalModules:
        Array.isArray(riskAnalysis?.modules)
            ? riskAnalysis.modules.length
            : null,
    deploymentAuthorization: false
};

writeJson(
    'release-governance.json',
    report
);

const lines = [
    '# 🏛️ Release Governance Report',
    '',
    `**Governance Decision:** ${report.status}`,
    '',
    `**Release Recommendation:** ${report.recommendation}`,
    '',
    `**Quality Gate Status:** ${report.qualityGate}`,
    '',
    `**Release Quality Score:** ${report.releaseQualityScore ?? 'N/A'}`,
    '',
    `**Eligible:** ${report.eligible ? 'Yes' : 'No'}`,
    '',
    `**Blocked:** ${report.blocked ? 'Yes' : 'No'}`,
    '',
    '## 📋 Required Approvals',
    '',
    ...(report.requiredApprovals.length
        ? report.requiredApprovals.map(
            approval => `- ${approval}`
        )
        : ['- None']),
    '',
    '## 📁 Release Evidence',
    '',
    '| Evidence | Available |',
    '|---|---|',
    ...Object.entries(report.evidence).map(
        ([name, available]) =>
            `| ${name} | ${available ? '✅ Yes' : '❌ No'} |`
    ),
    '',
    '## ⚠️ Governance Reasons',
    '',
    ...report.reasons.map(
        reason => `- ${reason}`
    ),
    '',
    '## 📦 Missing Evidence',
    '',
    ...(report.missingEvidence.length
        ? report.missingEvidence.map(
            item => `- ${item}`
        )
        : ['- None']),
    '',
    '## 🚀 Deployment Authorization',
    '',
    'Deployment is not automatically authorized by this governance evaluation.',
    '',
    `**Automatic Deployment:** ${report.automaticDeployment ? 'Yes' : 'No'}`,
    '',
    `**Deployment Authorization:** ${report.deploymentAuthorization ? 'Yes' : 'No'}`,
    '',
    `**Generated At:** ${report.generatedAt}`,
    ''
];

fs.writeFileSync(
    'release-governance.md',
    lines.join('\n')
);

console.log('🏛️ Release Governance Evaluation');
console.log('--------------------------------');
console.log(`Decision: ${report.status}`);
console.log(`Eligible: ${report.eligible}`);
console.log(`Blocked: ${report.blocked}`);
console.log(`Missing Evidence: ${report.missingEvidence.length}`);
console.log('--------------------------------');
console.log('✅ Release Governance reports generated.');