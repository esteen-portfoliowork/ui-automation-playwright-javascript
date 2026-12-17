# Reporting Source Mapping

> Release: v0.8.0 | Purpose: traceability from generators to portal

## Description

Documents all nine reporting datasets, their generators, source properties, dashboard destinations, fallback behavior and execution lineage.
Provides source-to-destination traceability.

### Purpose

Traceability between reporting generators and dashboard fields

### Target Audience

Reporting maintainers

## 1. Dataset inventory

All filenames below refer to generated files at repository root unless a different path is configured. Generator paths are relative to `.github/scripts/`.

| Dataset | Producer | Dashboard destination |
|---|---|---|
| `analytics.json` | `analytics/generate-analytics.js` | Source availability; application fallback |
| `risk-analysis.json` | `analytics/generate-risk-report.js` | `riskAnalysis`, highest module risk |
| `application-health.json` | `analytics/generate-breakdown.js` (JSON enhancement) | `applicationHealth` |
| `quality-scoring-dashboard.json` | `analytics/generate-quality-scoring-dashboard.js` | Execution metrics, quality intelligence and consolidated assessment objects |
| `notification-data.json` | `reporting/generate-notification-data.js` | Execution identity, timestamps and duration |
| `quality-gates.json` | `analytics/evaluate-quality-gates.js` | Standalone gate evidence; consolidated gate presentation |
| `release-readiness.json` | `analytics/generate-risk-report.js` | Standalone readiness evidence |
| `release-recommendations.json` | Risk generator, updated by gate evaluator | Standalone final recommendation evidence |
| `release-governance.json` | `analytics/generate-release-governance.js` | Standalone governance evidence |

The consolidated quality scoring dataset is generated after gate evaluation and governance. Standalone availability does not necessarily imply that a consolidated section is available, or vice versa. The adapter must not silently reconcile conflicting results.

## 2. Execution mapping

| Source path | Destination |
|---|---|
| quality scoring `execution.totalTests` | `metrics.total` |
| `execution.executedTests` | `metrics.executed` |
| `execution.passedTests` | `metrics.passed` |
| `execution.failedTests` | `metrics.failed` |
| `execution.flakyTests` | `metrics.flaky` |
| `execution.skippedTests` | `metrics.skipped` |
| `execution.passRate` | `metrics.passRate` |
| `execution.failureRate` | `metrics.failureRate` |
| `execution.flakyRate` | `metrics.flakyRate` |
| notification `context.executionDuration` | `metrics.executionDuration` |
| notification `context.endDate` | `metrics.latestExecutionTimestamp`, `execution.completedAt` |
| notification `context.startDate` | `execution.startedAt` |
| notification `context.runId` | `execution.runId` |
| quality scoring `context` | execution event, repository, run number, browser, environment and tag (notification fallback where implemented) |
| quality scoring `generatedAt` | `execution.reportGeneratedAt` |

Execution counts are mapped only when the consolidated execution availability flag permits them. Analytics `execution.totalTests` is not a substitute for the complete consolidated execution metrics.

## 3. Quality and governance mapping

| Source path | Destination |
|---|---|
| quality scoring `scores.testExecutionQuality.score` | `metrics.qualityScore` |
| `scores.testStabilityIndex.score` | `metrics.testStabilityIndex` |
| `scores.moduleHealth.lowestModuleHealthScore` | `metrics.moduleHealthScore` |
| `scores.releaseQuality.score` | `metrics.releaseQualityScore` |
| `scores` | `qualityIntelligence` (curated score objects) |
| risk `topRiskModule.riskScore` | `metrics.moduleRiskScore` |
| risk `summary`, `topRiskModule`, `topRiskModules` | corresponding `riskAnalysis` fields |
| quality scoring `scores.moduleHealth.modules` | `riskAnalysis.modules` |
| application health `applications` | `applicationHealth.applications` |
| analytics `applications` | application fallback if dedicated dataset unavailable |
| quality scoring `qualityGate` | `qualityGates` |
| quality scoring `scores.releaseQuality` | `releaseReadiness` (curated assessment) |
| quality scoring `recommendation` | `releaseRecommendations` |
| quality scoring `releaseGovernance` | `releaseGovernance` (curated fields; authorization flags false) |

Application health describes the selected highest-risk module, not an average application score. Analytics fallback may lack module health details; display N/A rather than inventing them.

## 4. Configuration and lineage

The adapter design supports source path overrides through `ANALYTICS_JSON`, `APPLICATION_HEALTH_JSON`, `QUALITY_SCORING_JSON`, `RISK_ANALYSIS_JSON`, `NOTIFICATION_DATA_JSON`, `QUALITY_GATES_JSON`, `RELEASE_READINESS_JSON`, `RELEASE_RECOMMENDATIONS_JSON`, `RELEASE_GOVERNANCE_JSON`. Root filename defaults were proposed during adapter integration; confirm the current implementation before relying on them.

Generate all inputs from one execution. Preserve original run ID and timestamps. A shared manifest with run ID, attempt and commit SHA is recommended for stronger cross-report lineage; it is not assumed implemented.

## 5. Change checklist

When a generator changes, inspect its JSON output, update the adapter mapping and validators, update fixture tests, verify the frontend against real data, and revise this document and the [data contract](dashboard-data-contract.md). Do not introduce new scoring formulas in the browser.
## Official multi-suite source mapping (Ticket 08)

| Source (relative to its official suite directory) | Producer | Common destination |
|---|---|---|
| `end-to-end-report.json` | `reporting/generate-end-to-end-report.js` via `core/end-to-end-reporting.js` | `commonSummary` |
| `reporting-integration-report.json` | `reporting/generate-reporting-integration-report.js` | `commonSummary` |
| `reporting-portal-report.json` | `reporting/generate-reporting-portal-report.js` | `commonSummary` |
| `suite-result.json` and shared `execution-context.json` | Official suite runner and execution generator | Identity, timing and metric reconciliation |

The manifest generator validates each summary with `core/suite-reporting-contract.js`, retaining it under the corresponding `suites[].standardizedReport.commonSummary`. Runner-specific evidence stays in the original suite artifact. See [Unified Test Suite Reporting Data Contract](unified-suite-reporting-contract.md).

## Official historical source

`qa-reporting-history:history/official-history-store.json` is the durable, versioned official End-to-End historical source. The local `history/previous-summary.json` is a read-only validated snapshot exposing the bounded `runs` projection. Current-attempt unified manifests supply validated metrics; duplicate run IDs are ignored. `historical-trend.json` and `historical-test-trend.md` remain derived comparison outputs, not the historical store. See [Official historical trend](official-historical-trend.md).

See [Persistent Historical Reporting Storage](persistent-historical-storage.md) for archive and index retention.