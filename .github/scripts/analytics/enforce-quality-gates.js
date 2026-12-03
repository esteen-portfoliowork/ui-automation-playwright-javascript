const fs = require('node:fs');
const path = require('node:path');

const {
    evaluateQualityGateEnforcement
} = require('../core/quality-gate-enforcement');

const CONFIG_PATH = '.github/config/quality-gates.json';
const GATES_PATH = 'quality-gates.json';

const JSON_OUTPUT = 'quality-gate-enforcement.json';
const MARKDOWN_OUTPUT = 'quality-gate-enforcement.md';

function readJson(file) {
    if (!fs.existsSync(file)) {
        throw new Error(`Required file not found: ${file}`);
    }

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

function writeJson(file, data) {
    fs.writeFileSync(
        file,
        JSON.stringify(data, null, 2) + '\n'
    );
}

function formatValue(value) {
    if (value === null || value === undefined) {
        return 'N/A';
    }

    return String(value);
}

function generateMarkdown(report) {
    const lines = [
        '# 🚦 Quality Gate Enforcement Report',
        '',
        `**Status:** ${report.status}`,
        `**Enforced:** ${report.enforced}`,
        `**Exit Code:** ${report.exitCode}`,
        '',
        '## Enforcement Summary',
        '',
        report.reason,
        '',
        '## Failed Criteria',
        ''
    ];

    if (report.failedCriteria.length === 0) {
        lines.push('No failed criteria detected.');
    } else {
        for (const criterion of report.failedCriteria) {
            lines.push(
                `### ❌ ${criterion.name}`,
                '',
                `- **Actual:** ${formatValue(criterion.actual)}`,
                `- **Expected:** ${formatValue(criterion.expected)}`,
                `- **Operator:** ${formatValue(criterion.operator)}`,
                `- **Explanation:** ${criterion.explanation || 'No explanation provided.'}`,
                ''
            );
        }
    }

    lines.push(
        '## Unavailable Criteria',
        ''
    );

    if (report.unavailableCriteria.length === 0) {
        lines.push('No unavailable criteria detected.');
    } else {
        for (const criterion of report.unavailableCriteria) {
            lines.push(
                `### ⚠️ ${criterion.name}`,
                '',
                `- **Actual:** ${formatValue(criterion.actual)}`,
                `- **Expected:** ${formatValue(criterion.expected)}`,
                `- **Explanation:** ${criterion.explanation || 'Metric unavailable.'}`,
                ''
            );
        }
    }

    lines.push(
        '## All Quality Gate Criteria',
        '',
        '| Criterion | Actual | Expected | Status |',
        '|---|---:|---:|---|'
    );

    for (const criterion of report.results) {
        lines.push(
            `| ${criterion.name} | ${formatValue(criterion.actual)} | ${formatValue(criterion.expected)} | ${criterion.status} |`
        );
    }

    lines.push(
        '',
        '## CI/CD Decision',
        '',
        report.exitCode === 0
            ? '✅ CI/CD is allowed to continue.'
            : '❌ CI/CD is blocked by Quality Gate enforcement.',
        ''
    );

    return lines.join('\n');
}

function main() {
    let config;
    let gates;
    let enforcement;

    try {
        config = readJson(CONFIG_PATH);
        gates = readJson(GATES_PATH);

        enforcement = evaluateQualityGateEnforcement({
            config,
            gates
        });
    } catch (error) {
        enforcement = {
            enforced: true,
            status: 'FAILED',
            exitCode: 1,
            reason: error.message
        };

        gates = {
            status: 'UNAVAILABLE',
            results: []
        };
    }

    const results = Array.isArray(gates.results)
        ? gates.results
        : [];

    const report = {
        schemaVersion: '1.0.0',
        generatedAt: new Date().toISOString(),

        enforced: enforcement.enforced,
        status: enforcement.status,
        exitCode: enforcement.exitCode,
        reason: enforcement.reason,

        summary: gates.summary || null,

        failedCriteria: results.filter(
            result => result.status === 'FAILED'
        ),

        unavailableCriteria: results.filter(
            result => result.status === 'UNAVAILABLE'
        ),

        results
    };

    writeJson(JSON_OUTPUT, report);

    fs.writeFileSync(
        MARKDOWN_OUTPUT,
        generateMarkdown(report) + '\n'
    );

    console.log('\n🚦 Quality Gate Enforcement');
    console.log('--------------------------------');
    console.log(`Enforced: ${report.enforced}`);
    console.log(`Status: ${report.status}`);
    console.log(`Reason: ${report.reason}`);
    console.log('--------------------------------');

    if (report.failedCriteria.length > 0) {
        console.log('\n❌ Failed Criteria:\n');

        for (const criterion of report.failedCriteria) {
            console.log(`- ${criterion.name}`);
            console.log(`  Actual: ${formatValue(criterion.actual)}`);
            console.log(`  Expected: ${formatValue(criterion.expected)}`);
            console.log(`  Reason: ${criterion.explanation}`);
        }
    }

    if (report.unavailableCriteria.length > 0) {
        console.log('\n⚠️ Unavailable Criteria:\n');

        for (const criterion of report.unavailableCriteria) {
            console.log(`- ${criterion.name}`);
            console.log(`  Reason: ${criterion.explanation}`);
        }
    }

    console.log('\n📄 Generated diagnostic reports:');
    console.log(`- ${JSON_OUTPUT}`);
    console.log(`- ${MARKDOWN_OUTPUT}`);

    if (report.status === 'PASSED') {
        console.log('\n✅ CI/CD Quality Gate PASSED.');
    } else if (report.status === 'SKIPPED') {
        console.log('\n⚪ CI/CD Quality Gate enforcement skipped.');
    } else {
        console.error('\n❌ CI/CD Quality Gate FAILED.');
    }

    process.exitCode = report.exitCode;
}

if (require.main === module) {
    main();
}

module.exports = {
    generateMarkdown
};