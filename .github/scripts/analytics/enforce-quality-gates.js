const fs = require('node:fs');

const {
    evaluateQualityGateEnforcement
} = require('../core/quality-gate-enforcement');

const CONFIG_PATH = '.github/config/quality-gates.json';
const GATES_PATH = 'quality-gates.json';

function readJson(file) {
    if (!fs.existsSync(file)) {
        throw new Error(`Required file not found: ${file}`);
    }

    return JSON.parse(
        fs.readFileSync(file, 'utf8')
    );
}

function main() {
    let config;
    let gates;

    try {
        config = readJson(CONFIG_PATH);
        gates = readJson(GATES_PATH);
    } catch (error) {
        console.error('\n❌ Quality Gate Enforcement Error');
        console.error(error.message);

        process.exitCode = 1;
        return;
    }

    const result = evaluateQualityGateEnforcement({
        config,
        gates
    });

    console.log('\n🚦 Quality Gate Enforcement');
    console.log('--------------------------------');
    console.log(`Enforced: ${result.enforced}`);
    console.log(`Status: ${result.status}`);
    console.log(`Reason: ${result.reason}`);
    console.log('--------------------------------');

    if (result.status === 'PASSED') {
        console.log('✅ CI/CD Quality Gate PASSED.');
    } else if (result.status === 'SKIPPED') {
        console.log('⚪ CI/CD Quality Gate enforcement skipped.');
    } else {
        console.error('❌ CI/CD Quality Gate FAILED.');
        console.error('The workflow will fail.');
    }

    process.exitCode = result.exitCode;
}

if (require.main === module) {
    main();
}