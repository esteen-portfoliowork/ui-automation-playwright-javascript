# QA Dashboard Data Contract

> Release target: v0.8.0 | Dataset schema: 1.0.0

## 1. Scope and compatibility

This document describes the normalized application dashboard and official multi-suite reporting contracts. It is a field reference, not a machine-enforced JSON Schema. The current generators and validators remain authoritative for exact required properties and types. Breaking changes require coordinated contract versioning and consumer updates.

| Dataset | Producer | Scope |
|---|---|---|
| `data/dashboard.json` | generate-dashboard-data.js and verified official application projection | End-to-End application analytics |
| `data/multi-suite-dashboard.json` | generate-multi-suite-dashboard.mjs | Official execution and independent summary metrics |
| `data/suite-result-views.json` | generate-suite-result-views.js | Public individual test results |
| `data/detailed-reports.json` | prepare-official-report-site.js | Validated detailed report navigation |
| `data/release-archives.json` | Release archive reporting | Historical release summaries |
| `data/historical-executions.json` | generate-historical-execution-views.mjs | Retained scheduled and release-tag executions, suite metrics and archived report navigation |

Never substitute fixtures for unavailable production data. The independent official datasets extend the legacy contract; they do not mix framework regression results into application quality metrics.

## 2. Application dashboard contract

The application dashboard is generated from centralized reporting sources by `.github/scripts/reporting/generate-dashboard-data.js`.

| Top-level field | Type | Purpose |
|---|---|---|
| schemaVersion | string | Contract version |
| generatedAt | string | Adapter generation timestamp |
| execution | object | Original execution context |
| availability | object | Source availability |
| metricAvailability | object | Individual metric availability flags |
| metrics | object | Normalized execution and quality metrics |
| applicationHealth | object | Application health records and source |
| qualityIntelligence | object | Existing quality score objects and explanations |
| riskAnalysis | object | Module health and risk details |
| qualityGates | object or null | Gate evaluation |
| releaseReadiness | object or null | Score-based release assessment |
| releaseRecommendations | object or null | Policy recommendation |
| releaseGovernance | object or null | Governance decision |
| sourceErrors | diagnostic collection | Source read/validation diagnostics |
| sourceMetadata | object, if implemented | Source timestamps and availability |

### Execution context

Execution fields may be nullable when unavailable. The existing contract identifies the originating execution through eventName, runId, runNumber, repository, browser, environment, executedTag, startedAt, completedAt and reportGeneratedAt. Prefer ISO 8601 UTC timestamps and string run identifiers. generatedAt is not the execution completion time or deployment time.

### Metrics

| Field | Type when available | Meaning |
|---|---|---|
| total | integer | All reported tests |
| executed | integer | Total excluding skipped |
| passed | integer | Passed, excluding flaky |
| failed | integer | Failed tests |
| flaky | integer | Flaky tests |
| skipped | integer | Skipped tests |
| passRate | number | Pass percentage including flaky |
| failureRate | number | Failure percentage |
| flakyRate | number | Flaky percentage |
| skippedRate | number, if supplied | Skipped percentage |
| qualityScore | number | Execution quality score |
| testStabilityIndex | number | Historical stability score |
| moduleHealthScore | number | Lowest module health score |
| moduleRiskScore | number | Highest module risk score |
| releaseQualityScore | number | Existing release quality score |
| executionDuration | string | Formatted duration, e.g. 120s |
| latestExecutionTimestamp | string | Original execution completion time |

Counts are nonnegative integers. Available rates and scores are finite numbers from 0 through 100. Unavailable values are null, not zero or numeric strings. Application pass rate includes flaky outcomes and uses the total inventory (including skipped) as denominator. Execution quality follows the established upstream policy derived from `(passed + flaky * 0.5) / total * 100`. The application adapter and browser do not independently recompute quality metrics.

### Availability semantics

Source availability keys include analytics, applicationHealth, qualityScoring, riskAnalysis, notificationData, qualityGates, releaseReadiness, releaseRecommendations and releaseGovernance. A true source flag means it passed source checks, not that every contained metric is available. metricAvailability identifies each available metric. A valid zero remains available.

Illustrative partial JSON (not a complete publishable payload):

```json
{
  "schemaVersion": "1.0.0",
  "metrics": { "flaky": 0, "testStabilityIndex": null },
  "metricAvailability": { "flaky": true, "testStabilityIndex": false },
  "qualityIntelligence": {
    "testStabilityIndex": {
      "available": false,
      "score": null,
      "status": "UNKNOWN",
      "reason": "Insufficient historical data."
    }
  }
}
```

### Nested presentation objects

| Object | Fields and responsibilities |
|---|---|
| applicationHealth | available, source, applications (application, counts, passRate, highestRiskModule, moduleHealthScore, moduleHealthStatus, moduleRiskScore, moduleRiskLevel) |
| qualityIntelligence.testExecutionQuality | available, score |
| qualityIntelligence.testStabilityIndex | available, score, status, reason, runsAnalyzed |
| qualityIntelligence.moduleHealth | available, lowestModuleHealthScore, status, modules |
| qualityIntelligence.releaseQuality | available, score, status, reason, existing component scores/weights |
| riskAnalysis | summary, modules, topRiskModules, topRiskModule, supplied risk indicators |
| qualityGates | configured, status, summary, results |
| releaseReadiness | available, score, status, reason |
| releaseRecommendations | available, status, explanation, reasons, actions |
| releaseGovernance | available, status, recommendation, qualityGate, eligible, blocked, eligibility, exceptionAccepted, deploymentAuthorization, automaticDeployment |

Module rows preserve application, module, healthScore, healthStatus, riskScore, riskLevel and upstream counts where supplied. Empty arrays represent no records, while unavailable sources are identified separately. Preserve upstream statuses and reasons.

### Publication and governance invariants

The earlier stricter proposed nine-source publication design is not the current universal publication requirement. The official workflow can populate verified base End-to-End metrics and application counts while deeper analytics remain unavailable. Richer analytics, when provided, must match official identity and metrics. Do not fabricate missing sources or historical scores.

When applicable, verify valid counts and rates, including passed + failed + flaky + skipped = total and executed = total - skipped for Playwright application metrics. The frontend never authorizes application deployment. Governance authorization and automatic deployment flags must not be interpreted as permission to deploy; the presentation contract is non-authorizing.

## 3. Official multi-suite summary contract

The standardized common summary (see [Unified Test Suite Reporting Data Contract](unified-suite-reporting-contract.md)) is retained in the official manifest at `suites[].standardizedReport.commonSummary`.

The public multi-suite dashboard includes schemaVersion, availability, execution identity, version/source metadata, completion timestamp, overall summary and independent suite rows. Its official execution identity is carried in `execution`; suite summaries must match the same execution.

| Metric | Meaning |
|---|---|
| total | Total logical test executions |
| executed | Executed count under the runner's standardized policy |
| passed | Passed logical tests, excluding Playwright flaky |
| failed | Failed logical tests |
| skipped | Skipped logical tests |
| flaky | Playwright-only flaky count; unsupported on Node.js |
| cancelled | Node.js-only cancelled count; unsupported on Playwright |
| todo | Node.js-only TODO count; unsupported on Playwright |
| passRate | Successful outcomes divided by total inventory, expressed as a percentage |
| durationMs | Available suite duration in milliseconds |

Overall pass rate is weighted:

```text
(sum of passed + sum of Playwright flaky) / sum of total * 100
```

Respect the producer's rounding convention. Skipped and TODO remain included in the denominator. Do not average individual percentages or sum concurrent suite durations. Runner-unsupported metrics are null. Overall metrics require all three complete consistent suite summaries.

## 4. Official publication identity

All normalized and projected official evidence must correspond to the same publication identity.

| Field | Type | Purpose |
|---|---|---|
| publicationId | string | Unified publication identifier |
| repository | string | Trusted owner/repository |
| runId | string | Originating GitHub Actions run |
| runAttempt | string | Current attempt |
| commitSha | string | Verified source revision |
| executionType | string | SCHEDULED or RELEASE_TAG |
| releaseTag | string or null | Exact release tag, null for scheduled executions |

The centralized dashboard represents its identity through execution metadata; dedicated result views have a top-level identity object. Do not assume identical nesting across datasets. Identity validation must compare all required canonical values, including current attempt, rather than artifact names alone.

## 5. Normalized individual test evidence

Each official suite produces an internal `individual-test-results.json` artifact. It is not a standalone public website dataset.

Its contract contains schemaVersion, suiteId, runner, identity and tests. Runner labels in this normalized artifact are PLAYWRIGHT and NODE_TEST. Records carry normalized test case identifiers, outcome and duration. Use the current constructor and validator for the exact fields.

| Runner | Supported test statuses |
|---|---|
| PLAYWRIGHT | PASSED, FAILED, FLAKY, SKIPPED |
| NODE_TEST | PASSED, FAILED, SKIPPED, CANCELLED, TODO |

Playwright retries collapse into one logical outcome; expected failures are treated according to Playwright's expected outcome semantics. Distinct projects are distinct executions. Node.js nested suite containers are not extra tests. Duration is finite, nonnegative milliseconds or null when unavailable; Playwright retries aggregate recorded durations. Invalid normalized values are rejected.

Internal normalized evidence must reconcile with native runner evidence and standardized summaries. Node.js cancellation can be represented for diagnostics, but cancelled official execution is not publishable.

## 6. Dedicated public suite result views

Published path: `data/suite-result-views.json`.

| Root field | Type | Purpose |
|---|---|---|
| schemaVersion | string | 1.0.0 |
| available | boolean | Dataset availability |
| identity | object | Canonical official publication identity |
| suites | array | Independent dedicated suite records |

### Suite record

| Field | Type | Meaning |
|---|---|---|
| suiteId | string | end-to-end, reporting-integration or reporting-portal |
| runner | string | Public runner label, playwright or node:test |
| available | boolean | Suite evidence availability |
| status | string | Completed suite outcome |
| metrics | object | Reconciled runner-specific metrics |
| tests | array | Public individual result rows |
| reportUrl | string | Approved relative detailed report URL |

The public UI resolves suite display names using trusted configuration; consult the current builder for any additional presentation fields.

### Individual public result record

| Field | Type | Meaning |
|---|---|---|
| resultId | string | Unique logical result identifier within the dataset/suite contract |
| testCaseId | string or null | Primary approved test case ID |
| testCaseIds | array of strings | Associated approved IDs |
| title | string | Approved public title or generic fallback |
| module | string | Approved module or generic classification |
| status | string | Supported runner-specific normalized status |
| durationMs | number or null | Recorded duration in milliseconds |
| failureClassification | string or null | Safe failure category, never a raw error payload |

Illustrative public result row (not a complete publication fixture):

```json
{
  "resultId": "end-to-end-1",
  "testCaseId": "SD-007",
  "testCaseIds": ["SD-007", "SD-008"],
  "title": "View inventory and validate product information",
  "module": "Inventory",
  "status": "PASSED",
  "durationMs": 1200,
  "failureClassification": null
}
```

The row has two associated IDs but counts as one execution. Approved public metadata is resolved from `.github/config/public-test-catalog.json`; unapproved IDs and raw test titles are excluded. Unreviewed tests receive generic descriptions. Sensitive paths, assertion details, private errors, stack traces and attachments must not appear in the public projection.

Each suite is reconciled against the official dashboard summary and detailed report catalog, including identity, counts, pass rate, status, timestamps and report format. Duplicate suites/records and unsupported schemas are rejected. Valid failed tests remain visible.

A report URL must match the suite's allowed project-relative destination:

- `reports/end-to-end/index.html`
- `reports/reporting-integration/index.html`
- `reports/reporting-portal/index.html`

## 7. Availability and Verification

Missing or invalid official data is unavailable, not zero.

The browser independently validates application analytics, official multi-suite summaries, dedicated suite result views, and historical execution datasets without fabricating results.

Filtering displayed records cannot alter authoritative reporting metrics.

Publication requires successful generation and read-only verification of:

- The official multi-suite dashboard and verified application projection.
- Dedicated suite result views.
- Historical execution and release reporting views.

Source evidence reconciliation, required file validation, archive integrity validation, and final publication security inspection remain mandatory.

Check mode reconstructs expected datasets from validated source evidence and rejects unauthorized modifications rather than silently regenerating staged data.

Invalid evidence blocks deployment. Previously deployed content remains intact when rejection occurs before deployment.

See [Dedicated Test Suite Result Views](suite-result-views.md), [Historical Execution and Release Reporting Views](historical-execution-views.md), [Reporting Source Mapping](reporting-source-mapping.md), [Dashboard Architecture](dashboard-architecture.md), and [Publication Security](publication-security.md).

## 8. Historical Execution Views Dataset

### 8.1 Purpose

The historical execution dataset provides a validated public projection of retained official scheduled and release-tag executions.

The dataset supports historical execution navigation, release selection, suite-specific analysis, historical metric visualization, and archived detailed report navigation.

Historical reporting does not replace current execution reporting, release archive reporting, Test Stability Index calculations, or release governance.

### 8.2 Dataset Configuration

| Component | Location |
|---|---|
| Published dataset | `data/historical-executions.json` |
| Local placeholder | `site/data/historical-executions.json` |
| Staged dataset | `official-reporting-results/pages/data/historical-executions.json` |
| Dataset generator | `.github/scripts/reporting/generate-historical-execution-views.mjs` |
| Frontend contract | `site/assets/js/dashboard/historical-execution-contract.js` |
| Frontend renderer | `site/assets/js/dashboard/historical-execution-views.js` |
| Schema version | `1.0.0` |

### 8.3 Root Contract

| Field | Type | Description |
|---|---|---|
| schemaVersion | string | Historical dataset contract version |
| available | boolean | Dataset availability |
| execution | object or null | Current official publication identity |
| historyUpdatedAt | string or null | Retained historical snapshot timestamp |
| executions | array | Retained historical execution records |

The current publication identity does not replace the original identity of historical execution records.

### 8.4 Historical Execution Record

| Field | Type | Description |
|---|---|---|
| publicationId | string | Original publication identifier |
| repository | string | Trusted source repository |
| runId | string | Original GitHub Actions run ID |
| runAttempt | string | Original execution attempt |
| commitSha | string | Verified source commit |
| executionType | string | SCHEDULED or RELEASE_TAG |
| releaseTag | string or null | Original stable release tag |
| generatedAt | string | Historical record generation timestamp |
| suites | array | Independent historical suite records |

Historical execution identity must remain consistent with validated retained source evidence.

### 8.5 Historical Suite Record

| Field | Type | Description |
|---|---|---|
| suiteId | string | Approved official test suite identifier |
| available | boolean | Historical suite metric availability |
| status | string or null | Original suite execution status |
| metrics | object or null | Retained suite execution metrics |
| reportUrl | string or null | Validated archived detailed report URL |

Supported suite identifiers:

- `end-to-end`
- `reporting-integration`
- `reporting-portal`

### 8.6 Historical Metrics

| Field | Type | Description |
|---|---|---|
| total | integer | Total logical tests |
| passed | integer | Passed tests excluding flaky outcomes |
| failed | integer | Failed tests |
| skipped | integer | Skipped tests |
| flaky | integer or null | Playwright flaky tests |
| cancelled | integer or null | Node.js cancelled tests |
| todo | integer or null | Node.js TODO tests |
| passRate | number or null | Successful outcomes as a percentage |
| failureRate | number or null | Failed outcomes as a percentage |
| flakyRate | number or null | Flaky outcomes as a percentage |
| durationMs | number or null | Recorded execution duration |

Runner-unsupported metrics remain null.

Playwright pass rate includes flaky outcomes. Node.js pass rate uses passed outcomes. Both use total logical test inventory as the denominator.

Unavailable metrics must not be converted to zero.

### 8.7 Archived Report URL Contract

Historical detailed report links must match the following approved relative path:

`reports/history/run-<runId>-attempt-<runAttempt>/<suiteId>/index.html`

Archived report links require exact identity reconciliation, including:

- Repository.
- Publication ID.
- Run ID.
- Run attempt.
- Source commit.
- Execution type.
- Release tag.
- Test suite.

External URLs, unsafe URL schemes, path traversal, unrelated execution attempts, and unverified archived report references are not permitted as historical report URLs.

Unavailable or expired archived reports use null report references.

### 8.8 Unavailable Dataset

The checked-in local placeholder is:

```json
{
  "schemaVersion": "1.0.0",
  "available": false,
  "execution": null,
  "historyUpdatedAt": null,
  "executions": []
}
```

The placeholder must not contain synthetic official historical records.

An unavailable dataset is distinct from a valid available dataset containing no retained executions.

### 8.9 Historical Visualization

Historical reporting supports filtering by:

- Execution type.
- Test suite.
- Release version.
- Chart metric selection.

The historical table displays all matching retained executions.

Historical charts display up to the 30 most recent matching executions in chronological order.

Missing metric values display N/A. Genuine measured zero values remain available.

Historical visualization does not establish configuration-compatible execution comparisons or modify authoritative quality metrics.

### 8.10 Validation and Security

Historical dataset generation and read-only staged verification are mandatory before protected publication operations.

The unified publication validator checks required files and basic dataset structure.

The dedicated historical dataset generator and verification process reconcile historical identity, retained source records, metrics, archive associations, and public report references.

Publication security validation remains responsible for inspecting staged public files for prohibited sensitive content.

See [Historical Execution and Release Reporting Views](historical-execution-views.md) for implementation details and regression validation.