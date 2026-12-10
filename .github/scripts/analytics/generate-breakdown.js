// Markdown breakdown reports
// Reads analytics and creates report content

// Import fs
const fs = require('fs');

const analytics = JSON.parse(
  fs.readFileSync(
    'analytics.json',
    'utf8'
  )
);

const riskAnalysis = JSON.parse(
  fs.readFileSync(
    'risk-analysis.json',
    'utf8'
  )
);

const riskModules = riskAnalysis.modules || [];

// Import functions from report-utils.js
const {
    escapeMarkdown,
    writeMarkdown
} = require('../reporting/report-utils');

// ---------- Application Health ----------

// Find the highest-risk module for each application.
// The application's scores represent its highest-risk module.

const applicationRiskMap = {};

for (const module of riskModules) {
  const existing = applicationRiskMap[module.application];

  if (
    !existing ||
    module.riskScore > existing.riskScore
  ) {
    applicationRiskMap[module.application] = module;
  }
}

/**
 * Application health data for downstream consumers.
 *
 * The existing applicationRiskMap already identifies
 * the highest-risk module for each application.
 *
 * Reuse that selection rather than calculating a new
 * application health score.
 */
const applicationHealth = {
    schemaVersion: '1.0.0',

    generatedAt: new Date().toISOString(),

    applications: []
};

const applicationLines = [
  '| Application | Total | Passed | Failed | Flaky | Skipped | Pass Rate | Fail Rate | Flaky Rate | Skipped Rate | Quality Score | Module Risk Score | Module Health Score | Module Health Status |',
  '|:-------------:|:--------:|:--------:|:--------:|:--------:|:--------:|:-----------:|:-----------:|:-----------:|:-----------:|:-----------:|:------------------:|:-------------------:|:-------------------:|'
];

for (const app of analytics.applications) {
    const highestRiskModule =
        applicationRiskMap[app.application];

    /**
     * Preserve the existing application metrics and the
     * associated highest-risk module information.
     *
     * The nullish coalescing operator preserves valid zero
     * scores while representing missing scores as null.
     */
    applicationHealth.applications.push({
        ...app,

        highestRiskModule:
            highestRiskModule?.module ?? null,

        moduleRiskScore:
            highestRiskModule?.riskScore ?? null,

        moduleRiskLevel:
            highestRiskModule?.riskLevel ?? null,

        moduleHealthScore:
            highestRiskModule?.healthScore ?? null,

        moduleHealthStatus:
            highestRiskModule?.healthStatus ??
            '⚪ Unknown'
    });

    const moduleRiskScore = highestRiskModule
        ? `${highestRiskModule.riskScore.toFixed(2)}%`
        : 'N/A';

    const moduleHealthScore =
        highestRiskModule?.healthScore !== null &&
        highestRiskModule?.healthScore !== undefined
        ? `${highestRiskModule.healthScore.toFixed(2)}%`
        : 'N/A';

    const moduleHealthStatus =
        highestRiskModule?.healthStatus || '⚪ Unknown';

    applicationLines.push(
        `| ${escapeMarkdown(app.application)} | ${app.total} | ${app.passed} | ${app.failed} | ${app.flaky} | ${app.skipped} | ${app.passRate}% | ${app.failRate}% | ${app.flakyRate}% | ${app.skippedRate}% | ${app.qualityScore}% | ${moduleRiskScore} | ${moduleHealthScore} | ${moduleHealthStatus} |`
    );
}

writeMarkdown(
  'application-health-dashboard.md',
  applicationLines.join('\n')
);

/**
 * Write a machine-readable version of the existing
 * Application Health Dashboard.
 *
 * The website adapter can now consume application health
 * without duplicating risk or health calculations.
 */
fs.writeFileSync(
    'application-health.json',

    JSON.stringify(
        applicationHealth,
        null,
        2
    ) + '\n',

    'utf8'
);

console.log('application-health.json generated');

// ---------- ----------

// ---------- Module Breakdown ----------

const riskModuleMap = new Map(
    riskModules.map(module => [
        `${module.application}::${module.module}`,
        module
    ])
);

const moduleLines = [
    '| Application | Module | Total | Passed | Failed | Flaky | Skipped | Pass Rate | Fail Rate | Flaky Rate | Skipped Rate | Quality Score | Module Risk Score | Module Health Score | Health Status |',
    '|:-------------:|:-------------:|:--------:|:--------:|:--------:|:--------:|:--------:|:-----------:|:-----------:|:-----------:|:-----------:|:-----------:|:----------------:|:-----------------:|:-------------:|'
];

for (const module of analytics.modules) {

    const riskModule = riskModuleMap.get(
        `${module.application}::${module.module}`
    );

    const moduleRiskScore = riskModule
        ? `${riskModule.riskScore.toFixed(2)}%`
        : 'N/A';

    const moduleHealthScore =
        riskModule?.healthScore !== null &&
        riskModule?.healthScore !== undefined
            ? `${riskModule.healthScore.toFixed(2)}%`
            : 'N/A';

    const healthStatus =
        riskModule?.healthStatus || '⚪ Unknown';

    moduleLines.push(
        `| ${escapeMarkdown(module.application)} | ${escapeMarkdown(module.module)} | ${module.total} | ${module.passed} | ${module.failed} | ${module.flaky} | ${module.skipped} | ${module.passRate}% | ${module.failRate}% | ${module.flakyRate}% | ${module.skippedRate}% | ${module.qualityScore}% | ${moduleRiskScore} | ${moduleHealthScore} | ${healthStatus} |`
    );
}

writeMarkdown(
    'module-breakdown.md',
    moduleLines.join('\n')
);

// ---------- Failed Modules ----------

const failedModules = riskAnalysis.failedModules || [];

const failedModuleLines = [
    '# ❌ Failed Modules',
    ''
];

if (failedModules.length === 0) {

    failedModuleLines.push(
        '✅ No failed modules found.',
        '',
        '## 🏥 Module Health',
        '',
        '| Application | Module | Module Health Score | Module Health Status |',
        '|:-------------:|:-------------:|:-------------------:|:-------------------:|',
        '| N/A | N/A | N/A | ⚪ Unknown |'
    );

} else {

    failedModuleLines.push(
        '| Application | Module | Failed Tests | Module Risk Score | Module Health Score | Module Health Status |',
        '|:-------------:|:-------------:|:-------------:|:----------------:|:-------------------:|:-------------------:|'
    );

    for (const module of failedModules) {

        const riskModule = riskModuleMap.get(
            `${module.application}::${module.module}`
        );

        const riskScore = Number.isFinite(riskModule?.riskScore)
            ? `${riskModule.riskScore.toFixed(2)}%`
            : 'N/A';

        const healthScore = Number.isFinite(riskModule?.healthScore)
            ? `${riskModule.healthScore.toFixed(2)}%`
            : 'N/A';

        const healthStatus =
            riskModule?.healthStatus || '⚪ Unknown';

        failedModuleLines.push(
            `| ${escapeMarkdown(module.application)} | ` +
            `${escapeMarkdown(module.module)} | ` +
            `${module.failedTests ?? module.failed ?? 'N/A'} | ` +
            `${riskScore} | ` +
            `${healthScore} | ` +
            `${healthStatus} |`
        );
    }
}

writeMarkdown(
    'failed-modules.md',
    failedModuleLines.join('\n')
);

// ---------- ----------

const groupedModules = {};

for (const module of analytics.modules) {

  if (!groupedModules[module.application]) {
    groupedModules[module.application] = [];
  }

  groupedModules[module.application].push(
    `   • *${module.module}* — Total: ${module.total} | Passed: ${module.passed} | Failed: ${module.failed} | Flaky: ${module.flaky}`
  );
}
// ---------- ----------


// ---------- Tag Execution Summary ----------
const tagLines = [
  '| Tag | Total | Executed | Passed | Failed | Flaky | Skipped | Pass Rate | Fail Rate | Flaky Rate | Skipped Rate | Quality Score | Tag Risk Score | Tag Health Score | Health Status |',
  '|:-------------:|:--------:|:--------:|:--------:|:--------:|:--------:|:--------:|:-----------:|:-----------:|:-----------:|:-----------:|:-----------:|:---------------:|:----------------:|:-------------:|'
];

for (const tag of analytics.tags) {

    const riskScore = Number.isFinite(tag.riskScore)
        ? `${tag.riskScore.toFixed(2)}%`
        : 'N/A';

    const healthScore =
        tag.healthScore !== null &&
        Number.isFinite(tag.healthScore)
            ? `${tag.healthScore.toFixed(2)}%`
            : 'N/A';

    const healthStatus =
        tag.healthStatus || '⚪ Unknown';

    tagLines.push(
        `| ${escapeMarkdown(tag.tag)} | ` +
        `${tag.total} | ` +
        `${tag.executed} | ` +
        `${tag.passed} | ` +
        `${tag.failed} | ` +
        `${tag.flaky} | ` +
        `${tag.skipped} | ` +
        `${tag.passRate}% | ` +
        `${tag.failRate}% | ` +
        `${tag.flakyRate}% | ` +
        `${tag.skippedRate}% | ` +
        `${tag.qualityScore}% | ` +
        `${riskScore} | ` +
        `${healthScore} | ` +
        `${healthStatus} |`
    );
}

writeMarkdown(
    'tag-execution-summary.md',
    tagLines.join('\n')
);
// ---------- ----------