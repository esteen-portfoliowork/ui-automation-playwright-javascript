const fs = require('node:fs');
const path = require('node:path');

const {
    evaluateQualityGateEnforcement
} = require('../core/quality-gate-enforcement');

const {
    isBootstrapBranch,
    evaluateHistoryBootstrap
} = require('../core/branch-history-bootstrap');

const ROOT_DIR = path.resolve(__dirname, '../../..');

const CONFIG_PATH = path.join(
    ROOT_DIR,
    '.github/config/quality-gates.json'
);

const GATES_PATH = path.join(
    ROOT_DIR,
    'quality-gates.json'
);

const HISTORY_PATH = path.join(

    ROOT_DIR,

    'history/previous-summary.json'
);

const PLAYWRIGHT_RESULTS_PATH = path.resolve(

    ROOT_DIR,

    process.env.QA_JSON_REPORT_FILE ||

        'playwright-report/results.json'
);

const JSON_OUTPUT = path.join(
    ROOT_DIR,
    'quality-gate-enforcement.json'
);

const MARKDOWN_OUTPUT = path.join(
    ROOT_DIR,
    'quality-gate-enforcement.md'
);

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
        report.status === 'WARNING'
            ? '⚠️ Branch validation may continue. Release remains blocked.'
            : report.exitCode === 0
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

        if (enforcement.status === 'FAILED' &&
            isBootstrapBranch(process.env, config)) {
            try {
                enforcement = evaluateHistoryBootstrap({
                config,
                gates,
                risk: readJson(

                    path.join(
                        ROOT_DIR,
                        'risk-analysis.json'
                    )
                ),
                governance: readJson(

                    path.join(
                        ROOT_DIR,
                        'release-governance.json'
                    )
                ),
                governanceConfig: readJson(

                    path.join(
                        ROOT_DIR,
                        '.github/config/release-governance.json'
                    )
                ),
                history: readJson(
                    HISTORY_PATH
                ),
                resultsFile: PLAYWRIGHT_RESULTS_PATH,
                env: process.env,
                strict: enforcement
            });
            } catch (error) {
                // A failed bootstrap check never erases the original gate diagnostics.
                console.error('History bootstrap not allowed: ' + error.message);
            }
        }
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

        // Execution information
        generatedAt: new Date().toISOString(),

        // Enforcement decision
        enforced: enforcement.enforced,
        status: enforcement.status,
        exitCode: enforcement.exitCode,
        reason: enforcement.reason,

        // Evaluation summary
        summary: gates.summary || {
            total: results.length,
            passed: results.filter(
                result => result.status === 'PASSED'
            ).length,
            failed: results.filter(
                result => result.status === 'FAILED'
            ).length,
            unavailable: results.filter(
                result => result.status === 'UNAVAILABLE'
            ).length,
            skipped: results.filter(
                result => result.status === 'SKIPPED'
            ).length
        },

        // Failed criteria
        failedCriteria: results.filter(
            result => result.status === 'FAILED'
        ),

        // Unavailable criteria
        unavailableCriteria: results.filter(
            result => result.status === 'UNAVAILABLE'
        ),

        // Complete evaluation details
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
    } else if (report.status === 'WARNING') {
        console.warn('::warning::' + report.reason);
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