// Test-result aggregation
// Generate metrics for Applications, Modules, and Tags

// Import fs
const fs = require('fs');
const path = require('node:path');

// Import functions from test-data.js
const {
    readPlaywrightResults
} = require('../core/test-data');

// Import functions from metrics.js
const {
    calculateMetrics
} = require('../core/metrics');

// Import functions from quality-scoring.js
const {
    calculateModuleHealthScore,
    getModuleHealthStatus
} = require('../core/quality-scoring');

// Import functions from test-aggregation.js
const {
    createStatusCounts,
    addTestStatus
} = require('../core/test-aggregation');

// ---------- Initialize variables ----------
const {
    identity: officialIdentity,
    metrics: officialMetrics
} = resolveOfficialAnalyticsIdentity();

const tests = readPlaywrightResults();
if (officialMetrics) {
    const counts = { total: tests.length, passed: 0, failed: 0, flaky: 0, skipped: 0 };
    for (const test of tests) counts[test.status]++;
    for (const [field, count] of Object.entries(counts)) {
        if (count !== officialMetrics[field]) {
            throw new Error(`Normalized analytics metric mismatch: ${field}`);
        }
    }
}

const analytics = {
    execution: {},
    applications: [],
    modules: [],
    tags: [],
    failedTests: [],
    flakyTests: [],
    generatedAt: new Date().toISOString()
};

const applications = {};
const modules = {};
const tags = {};
const untaggedTests = [];

const EXCLUDED_APPLICATIONS = [
    'sauce-demo',
    'orange-hrm'
];

// ---------- Resolve Official Analytics Execution Identity ----------

function resolveOfficialAnalyticsIdentity() {

    const contextPath =
        process.env.QA_EXECUTION_CONTEXT_FILE;

    // Preserve existing behavior for ordinary validation.
    if (contextPath === undefined) {

        return { identity: {}, metrics: null };
    }

    if (!contextPath.trim()) {

        throw new Error(
            'Official execution context path is empty.'
        );
    }


    const {
        createPublicationIdentity
    } = require('../core/suite-execution');

    const context = JSON.parse(

        fs.readFileSync(

            contextPath,

            'utf8'
        )
    );

    const identity =
        createPublicationIdentity(context);

    const resultsPath =
        process.env.QA_JSON_REPORT_FILE;

    if (!resultsPath?.trim()) {

        throw new Error(
            'Official Playwright results path is unavailable.'
        );
    }

    const suiteResultPath = path.join(

        path.dirname(resultsPath),

        'suite-result.json'
    );

    const suiteResult = JSON.parse(

        fs.readFileSync(

            suiteResultPath,

            'utf8'
        )
    );

    if (suiteResult.suiteId !== 'end-to-end') {

        throw new Error(
            'Official analytics requires an End-to-End suite result.'
        );
    }

    // Ensure the suite and execution context belong
    // to the same official workflow execution.

    for (const [field, expected] of Object.entries(identity)) {

        if (suiteResult[field] !== expected) {

            throw new Error(

                `Analytics source execution identity mismatch: ${field}`
            );
        }
    }

    const { readEndToEndResults } = require('../core/end-to-end-reporting');
    const result = readEndToEndResults(resultsPath, suiteResult);
    if (!result.available) {
        throw new Error(result.reason);
    }
    return {
        identity: {
            ...identity,
            browser: context.executionSettings?.browser ?? null,
            environment: context.executionSettings?.environment ?? null
        },
        metrics: result.metrics
    };
}

// ---------- Analytics Output Configuration ----------

const ANALYTICS_OUTPUT_PATH = path.resolve(

    process.env.QA_ANALYTICS_OUTPUT_FILE ||

    'analytics.json'
);
// ---------- ----------

// ---------- getOrCreate() ----------
// getOrCreate: Either get ot create metric collections
function getOrCreate(collection, key, defaults) {
    if (!collection[key]) {
        collection[key] = createStatusCounts(defaults);
    }

    return collection[key];
}
// ---------- ----------

// ---------- isExcludedApplication() ----------
// isExcludedApplication: Return if tag name is an application
function isExcludedApplication(test) {
    return EXCLUDED_APPLICATIONS.includes(
        test.applicationKey
    );
}
// ---------- ----------

// ---------- Counts each logical Playwright test entry ----------
for (const test of tests) {
    const moduleKey =
        `${test.application}::${test.module}`;

    const application = getOrCreate(
        applications,
        test.application,
        {
            application: test.application
        }
    );

    const module = getOrCreate(
        modules,
        moduleKey,
        {
            application: test.application,
            module: test.module
        }
    );

    addTestStatus(application, test.status);
    addTestStatus(module, test.status);

    const testTags = Array.isArray(test.tags)
        ? test.tags
        : [];

    if (
        testTags.length === 0 &&
        !isExcludedApplication(test)
    ) {
        untaggedTests.push({
            title: test.title,
            file: test.file
        });
    }

    for (const tag of testTags) {
        const tagItem = getOrCreate(
            tags,
            tag,
            {
                tag
            }
        );

        addTestStatus(tagItem, test.status);
    }

    if (test.status === 'failed') {
        analytics.failedTests.push(test);
    }

    if (test.status === 'flaky') {
        analytics.flakyTests.push(test);
    }
}
// ---------- ----------

// ---------- addMetrics() ----------
// addMetrics: Add metrics into collection
function addMetrics(collection) {
    return Object.values(collection).map(item => ({
        ...item,
        ...calculateMetrics(
            item.total,
            item.passed,
            item.failed,
            item.flaky,
            item.skipped
        )
    }));
}
// ---------- ----------


analytics.applications = addMetrics(applications);
analytics.modules = addMetrics(modules);

// ---------- Tag Health Scoring ----------

analytics.tags = addMetrics(tags).map(tag => {

    // Skipped tests are excluded from risk calculations.
    const executed = tag.passed + tag.failed + tag.flaky;

    const failureRate = executed > 0
        ? (tag.failed / executed) * 100
        : 0;

    const flakyRate = executed > 0
        ? (tag.flaky / executed) * 100
        : 0;

    // Use the same risk formula as Module Risk Analysis.
    const riskScore = Math.min(
        100,
        (failureRate * 0.70) + (flakyRate * 0.30)
    );

    const healthScore = calculateModuleHealthScore(
        riskScore,
        executed
    );

    const healthStatus = getModuleHealthStatus(
        healthScore
    );

    return {
        ...tag,

        executed,

        riskScore: Number(riskScore.toFixed(2)),

        healthScore,

        healthStatus,

        // Preserve the existing health property
        // for backward compatibility.
        health: healthStatus
    };
});
// ---------- ----------

analytics.untaggedTests = untaggedTests;


// ---------- Analytics Execution Metadata ----------

analytics.execution = {

    // Preserve existing execution metadata.
    ...analytics.execution,

    totalApplications: analytics.applications.length,

    totalModules: analytics.modules.length,

    totalTests: tests.length,

    // Canonical official execution identity.
    ...officialIdentity
};
// ---------- ----------

// ---------- Generate Analytics Dataset ----------

fs.mkdirSync(

    path.dirname(ANALYTICS_OUTPUT_PATH),

    {
        recursive: true
    }
);

fs.writeFileSync(

    ANALYTICS_OUTPUT_PATH,

    JSON.stringify(
        analytics,
        null,
        2
    ) + '\n',

    'utf8'
);

console.log(
    `Analytics generated: ${ANALYTICS_OUTPUT_PATH}`
);