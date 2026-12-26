# Unified Test Suite Reporting Data Contract

> Release: v0.8.0 | Common summary schema: 1.0.0 | Ticket 08 — Implement Unified Test Suite Reporting Data Contract

## 1. Purpose and scope

Every official scheduled or valid release-tag suite report exposes a `commonSummary` with the same keys. The existing suite report remains the authoritative source of runner-specific evidence. The common summary is an additive reporting interface, not a replacement for `analytics.json`, the dashboard contract, quality scoring or release governance.

## 2. Producers and consumers

| Suite | Standardized source report | Runner |
|---|---|---|
| End-to-End | `end-to-end-report.json` | Playwright |
| Reporting Integration | `reporting-integration-report.json` | Node.js test runner |
| Reporting Portal | `reporting-portal-report.json` | Playwright |

Files are generated beneath `official-reporting-results/suites/<suite-id>/`. The aggregator independently reconstructs and validates each common summary using the source report, suite result and official execution context. A validated summary is copied into `multi-suite-manifest.json` at `suites[].standardizedReport.commonSummary`. The manifest advertises `commonSummarySchemaVersion`. If a standardized report is unavailable or invalid, the reference is not ready and its common summary is null; if the entire suite is missing there may be no standardized report reference. Consumers must also check the manifest's overall reporting readiness and suite/job status.

## 3. Common summary fields

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion` | string | Common summary version; currently `1.0.0` |
| `suiteId` | string | One of the three approved suite IDs |
| `generatedAt` | ISO timestamp string | Original standardized report generation time |
| `status` | string | Standardized suite outcome: PASSED, FAILED, ERROR, SKIPPED, CANCELLED |
| `execution` | object | Shared identity and standardized execution metadata |
| `metrics` | object | Common metric keys; numeric or null |
| `availability` | object | Boolean flags for results, metrics, executionTiming |
| `metricAvailability` | object | Boolean per common metric, true for measured zero |
| `readyForReportingValidation` | boolean | Suite-level reporting readiness, not publication or deployment authorization |

### Execution metadata

`publicationId`, `repository`, `runId`, `runAttempt`, `executionType`, `commitSha`, `releaseTag` must exactly match the official context and suite result. Run IDs and attempts are strings; release tag is null for scheduled runs. `runner` is `playwright` or `node:test`. `browser`, `environment`, `project`, `executionMode`, `workers`, `retries`, `nodeVersion`, `dataSource`, `fixtureBased`, `startedAt`, `completedAt`, `durationMs` and `exitCode` are populated from the suite-specific source or null if unavailable/not applicable. The portal browser does not inherit the application browser, and the Node runner does not inherit application browser or environment. Timing is null in the common summary when the timing source is incomplete; original partial timing is retained in the source report. A fixture-based portal run is still an official execution when eligible, but its synthetic application data must never contribute to application health or historical application metrics.

## 4. Metric semantics

| Metric | Playwright | Node.js |
|---|---|---|
| total, executed, passed, failed, skipped | Number | Number |
| flaky, flakyRate | Number when measured | null |
| cancelled, todo, ordinaryFailed, executionErrorCount | null | Number when measured |
| passRate, failureRate, skippedRate | Number or null | Number or null |

Playwright: `executed = passed + failed + flaky`; `total = executed + skipped`. Node: `executed = passed + failed`; `total = executed + skipped + cancelled + todo`. Native Node failed counts may include synthetic file failures and propagated parent failures; ordinaryFailed and executionErrorCount are diagnostics, not categories to add to total. Playwright passed means an expected outcome, including expected failures. All counts are nonnegative safe integers. Rates use total as denominator, rounded to two decimal places, and are null if total is zero. Playwright pass rate includes flaky; Node pass rate uses passed only. Missing results produce all-null metrics, not zero. An actual zero remains zero and available. Do not combine suite counts into application quality scores.

## 5. Runner-specific evidence

The existing `analytics`, `tests`, `failedTests`, `flakyTests`, `executionErrors`, `failureEvidence`, `reports`, `availability` and `issues` fields remain as defined in each source report. Native Playwright JSON, HTML and Allure outputs, Node JSON/TAP, dedicated Node HTML and logs, and portal Allure output/attachments remain in their isolated artifacts. `commonSummary` does not duplicate these data. Relative artifact paths are not public URLs. Before publication, review evidence for sensitive data.

## 6. Version and validation policy

The common summary and existing source/manifest schemas have independent version numbers. The current validator accepts common summary `1.0.0` only and source report `1.0.0` only. Unknown or missing versions are rejected, not silently migrated. Future incompatible changes require an explicit migration/reader and a new major version. Additive changes require an intentional version update and compatibility tests. Historical artifacts generated before Ticket 08 are not retroactively modified.

Validation checks identity, source availability, supported counts, count invariants, rates, timing, exit code, readiness and exact equality with the reconstructed summary. The existing manifest readers continue their runner-specific evidence validation. This is semantic validation, not a cryptographic integrity proof: native results do not independently carry all official identity fields. Keep attempt-scoped artifact isolation, and do not treat identical metric counts as proof of native file provenance. File digests and publication-wide integrity validation can be added separately.

## 7. Local verification

Run `node --test .github/scripts/tests/suite-reporting-contract.test.js` or register and run `npm run test:suite-reporting-contract`. Run the existing E2E, integration, portal and multi-suite reporting regression commands and the centralized unit runner. Inspect the actual generated `commonSummary` and manifest references in an eligible scheduled or release-tag run. Use a disposable copy for tampering and missing-source scenarios.

## Detailed report publication contract

The separate detailed report catalog is generated only after validating the
same-attempt manifest, suite identities and complete HTML report trees. It is
not part of the common summary or application deployment authorization. The
two Playwright suites use Allure 2; the Node suite uses a standalone HTML
generator. Public links use fixed paths beneath reports/ and always refer to the
last successful official publication. See
[Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md).

## Publication Evidence Reconciliation

Before official publication, native suite results,
standardized suite reports, common summaries,
unified manifests, and published report catalogs
must belong to the same official execution.

The following identifiers must remain consistent:

- Publication ID
- Repository
- Run ID
- Run attempt
- Commit SHA
- Execution type
- Release tag

Missing or unavailable metrics must remain null.
Unavailable data must not be represented as
zero executed tests.

Test outcome and publication evidence validity
are independent reporting decisions.