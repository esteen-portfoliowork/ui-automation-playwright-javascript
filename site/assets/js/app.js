'use strict';

// ==================================================
// 1. Import Dashboard Rendering Modules
// ==================================================

// Test execution distribution
import {
    renderExecutionDistribution
} from './dashboard/execution-charts.js';

// Application and module health analysis
import {
    renderApplicationHealth,
    renderModuleAnalysis
} from './dashboard/module-analysis.js';

// Risk analysis
import {
    renderRiskAnalysis
} from './dashboard/risk-analysis.js';

// Quality intelligence and release analysis
import {
    renderQualityIntelligence,
    renderReleaseAnalysis
} from './dashboard/release-analysis.js';


// ==================================================
// 2. Dashboard Presentation Utilities
// ==================================================
// Presentation only.
// All quality metrics, scores and release decisions
// originate from dashboard.json.
// Do not recalculate reporting metrics in the frontend.


// ---------- DOM Element Lookup ----------

const $ = id => document.getElementById(id);


// ---------- Numeric Validation ----------
// Preserve valid zero values.

const numeric = value =>
    typeof value === 'number' &&
    Number.isFinite(value);


// ---------- Numeric Formatting ----------

const fmt = (value, suffix = '') =>
    numeric(value)
        ? value.toLocaleString() + suffix
        : 'N/A';


// ---------- Text Formatting ----------

const text = value =>
    typeof value === 'string' &&
    value.trim() &&
    !/^(N\/A|UNKNOWN)$/i.test(value.trim())
        ? value
        : 'N/A';


// ---------- Date Formatting ----------

const date = value =>
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value))
        ? new Date(value).toLocaleString()
        : 'N/A';


// ---------- Update DOM Text ----------

function set(id, value) {

    const element = $(id);

    if (!element) {
        console.warn(
            `Dashboard element not found: ${id}`
        );

        return;
    }

    element.textContent = value;
}


// ==================================================
// 3. Main Dashboard Renderer
// ==================================================

function render(d) {

    // --------------------------------------------------
    // 3.1 Validate Dashboard Data
    // --------------------------------------------------

    if (
        !d ||
        typeof d.metrics !== 'object' ||
        !d.metrics ||
        Array.isArray(d.metrics)
    ) {
        throw new Error(
            'Invalid dashboard metrics'
        );
    }

    const m = d.metrics;
    const q = d.qualityIntelligence || {};
    const ex = d.execution || {};


    // --------------------------------------------------
    // 3.2 Original Reporting Execution Context
    // --------------------------------------------------

    set(
        'context-run-number',
        text(ex.runNumber)
    );

    set(
        'context-event',
        text(ex.eventName)
    );

    set(
        'context-environment',
        text(ex.environment)
    );

    set(
        'context-browser',
        text(ex.browser)
    );

    set(
        'context-tag',
        text(ex.executedTag)
    );

    set(
        'context-repository',
        text(ex.repository)
    );


    // --------------------------------------------------
    // 3.3 Metric Availability
    // --------------------------------------------------
    // Unavailable metrics remain null.
    // Valid zero values are preserved.

    const metric = key =>
        d.metricAvailability?.[key] === false
            ? null
            : m[key];


    // --------------------------------------------------
    // 3.4 Execution and Quality Metric Cards
    // --------------------------------------------------

    const mapping = {

        // Execution metrics
        'total-tests': 'total',
        'passed-tests': 'passed',
        'failed-tests': 'failed',
        'flaky-tests': 'flaky',
        'skipped-tests': 'skipped',
        'pass-rate': 'passRate',

        // Quality intelligence metrics
        'quality-score': 'qualityScore',
        'test-stability': 'testStabilityIndex',
        'module-health': 'moduleHealthScore',
        'module-risk': 'moduleRiskScore',
        'release-quality': 'releaseQualityScore'
    };

    for (
        const [id, key]
        of Object.entries(mapping)
    ) {

        set(
            id,
            fmt(
                metric(key),
                key === 'passRate' ? '%' : ''
            )
        );
    }


    // --------------------------------------------------
    // 3.5 Execution Duration and Timestamps
    // --------------------------------------------------

    set(
        'execution-duration',
        text(metric('executionDuration'))
    );

    set(
        'latest-execution',
        date(
            ex.completedAt ||
            metric('latestExecutionTimestamp')
        )
    );

    set(
        'generated-at',
        date(d.generatedAt)
    );


    // --------------------------------------------------
    // 3.6 Quality Score Availability Explanations
    // --------------------------------------------------

    const scores = [

        [
            'test-stability',
            'testStabilityIndex',
            q.testStabilityIndex
        ],

        [
            'module-health',
            'moduleHealthScore',
            q.moduleHealth
        ],

        [
            'release-quality',
            'releaseQualityScore',
            q.releaseQuality
        ],

        [
            'quality-score',
            'qualityScore',
            q.testExecutionQuality
        ]
    ];

    for (const [id, key, score] of scores) {

        const reason = text(score?.reason);

        set(
            id + '-reason',

            numeric(metric(key))
                ? ''
                : reason === 'N/A'
                    ? 'Score unavailable.'
                    : reason
        );
    }


    // --------------------------------------------------
    // 3.7 Dashboard Reporting Availability
    // --------------------------------------------------

    const available = Object
        .values(d.availability || {})
        .some(value => value === true);

    set(
        'dashboard-status',

        available
            ? 'Reporting data available'
            : 'Unavailable'
    );

    set(
        'dashboard-message',

        available
            ? 'Unavailable metrics are shown as N/A.'
            : 'No reporting sources available.'
    );


    // --------------------------------------------------
    // 3.8 Interactive Test Execution Distribution
    // --------------------------------------------------
    // Sub-Issue 03.02
    // Delegated to execution-charts.js.

    renderExecutionDistribution(d);


    // --------------------------------------------------
    // 3.9 Quality Intelligence Visualization
    // --------------------------------------------------
    // Sub-Issue 03.05
    // Delegated to release-analysis.js.

    renderQualityIntelligence(d);


    // --------------------------------------------------
    // 3.10 Application Health Analysis
    // --------------------------------------------------
    // Sub-Issue 03.03
    // Delegated to module-analysis.js.

    renderApplicationHealth(d);


    // --------------------------------------------------
    // 3.11 Interactive Module Health Analysis
    // --------------------------------------------------
    // Sub-Issue 03.03
    // Supports filtering, searching, sorting and reset.

    renderModuleAnalysis(d);


    // --------------------------------------------------
    // 3.12 Interactive Risk Analysis
    // --------------------------------------------------
    // Sub-Issue 03.04
    // Delegated to risk-analysis.js.

    renderRiskAnalysis(d);


    // --------------------------------------------------
    // 3.13 Release Assessment and Governance
    // --------------------------------------------------
    // Sub-Issue 03.05
    // Delegated to release-analysis.js.
    //
    // Displays existing reporting decisions:
    // - Release readiness
    // - Quality Gate evaluation
    // - Release recommendation
    // - Release governance
    //
    // The dashboard does not authorize deployment
    // or independently calculate release decisions.

    renderReleaseAnalysis(d);
}


// ==================================================
// 4. Dashboard Data Loading
// ==================================================

async function loadDashboard() {

    try {

        // Fetch the latest generated dashboard dataset.

        const response = await fetch(
            './data/dashboard.json',
            {
                cache: 'no-store'
            }
        );


        // ---------- Validate HTTP Response ----------

        if (!response.ok) {

            throw new Error(
                `HTTP ${response.status}`
            );
        }


        // ---------- Parse Dashboard Data ----------

        const dashboardData = await response.json();


        // ---------- Render Dashboard ----------

        render(dashboardData);

    } catch (error) {

        console.error(
            'Dashboard loading failed:',
            error
        );

        set(
            'dashboard-status',
            'Error'
        );

        set(
            'dashboard-message',
            'Unable to load dashboard data. Check the reporting pipeline.'
        );
    }
}


// ==================================================
// 5. Initialize Dashboard
// ==================================================

document.addEventListener(
    'DOMContentLoaded',
    loadDashboard
);