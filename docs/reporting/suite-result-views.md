# Dedicated Test Suite Result Views

> Release target: v0.8.0 | Public dataset schema: 1.0.0

## 1. Purpose and scope

The QA Reporting Portal provides independent, test-level views for the three official automated QA suites. These views complement the centralized official execution overview without combining framework validation metrics with End-to-End application quality analytics.

| Suite ID | Suite | Runner | Detailed report |
|---|---|---|---|
| end-to-end | End-to-End | Playwright | Allure |
| reporting-integration | Reporting Integration | Node.js `node:test` | HTML |
| reporting-portal | Reporting Portal | Playwright | Allure |

The portal presents evidence; it does not authorize application releases or change Quality Gate and Release Governance decisions.

## 2. User experience

Select **View Test Results** on a centralized suite card or use the dedicated results section.

| Destination | Anchor |
|---|---|
| Dedicated suite results | `#suite-results` |
| End-to-End | `#suite-end-to-end` |
| Reporting Integration | `#suite-reporting-integration` |
| Reporting Portal | `#suite-reporting-portal` |

Each available suite displays its execution status, suite metrics, pass rate, individual result rows, and validated detailed report navigation.

- Search by approved test case ID or public title.
- Filter by execution status and module.
- Reset filters independently for each suite.
- Review failed results and their safe failure classification.
- Follow the suite's detailed report link to investigate approved evidence.
- Refresh official results to retrieve the latest published execution.

Filtering changes the visible rows, not the official suite metrics. Multiple associated test case IDs remain one execution row. Missing results are unavailable, not zero; valid zero values remain visible. Unavailable suite data must not be substituted with another suite's evidence.

## 3. Reporting data flow

```mermaid
flowchart TD
    A[Authorized official execution] --> B[Playwright E2E and Portal]
    A --> C[Node.js Reporting Integration]
    B --> D[Native runner evidence]
    C --> D
    D --> E[Normalized individual test results]
    D --> F[Standardized suite summaries and detailed reports]
    E --> G[Validate identity, records and counts]
    F --> G
    G --> H[Secure current-attempt suite artifacts]
    H --> I[Official manifest and fresh Pages staging]
    I --> J[Multi-suite dashboard and detailed report catalog]
    J --> K[Generate dedicated result views]
    H --> K
    L[Reviewed public test catalog] --> K
    K --> M[Reconcile native evidence and verify staged data]
    M --> N[Publication security and deployment guards]
    N --> O[Unified QA Reporting Portal]
```

## 4. Implementation components

| Location | Responsibility |
|---|---|
| `.github/config/public-test-catalog.json` | Reviewed public test metadata by suite |
| `.github/scripts/reporting/individual-test-results.js` | Normalized individual result contract and validation |
| `.github/scripts/reporting/playwright-individual-results.js` | Extract logical Playwright results from native JSON |
| Node.js individual result extractor | Normalize structured Node.js test records |
| `.github/scripts/testing/run-official-suite.js` | Collect and reconcile individual evidence during official execution |
| `.github/scripts/reporting/suite-result-views.js` | Build and validate the dedicated public dataset |
| `.github/scripts/reporting/generate-suite-result-views.js` | Official generation CLI and check-only verification |
| `.github/scripts/reporting/validate-publication-evidence.js` | Independently reconcile publication evidence with original runner results |
| `site/assets/js/dashboard/suite-result-views.js` | Render, filter and refresh independent result views |
| `site/assets/js/dashboard/multi-suite-dashboard.js` | Link suite summary cards to dedicated sections |
| `site/index.html` | Reporting portal sections and navigation |

## 5. Individual result normalization

Every completed, reportable official suite produces `individual-test-results.json` inside its existing suite artifact. The normalized evidence uses schema version `1.0.0`, suite identity, runner identity, official publication identity, and test records.

Playwright retry attempts are consolidated into one logical outcome per test execution. Browser/project executions remain independent. Durations represent the recorded attempt durations where available; missing duration is `null`. Node.js nested suite containers are not counted as additional tests.

| Runner | Supported normalized test statuses |
|---|---|
| Playwright | PASSED, FAILED, FLAKY, SKIPPED |
| Node.js | PASSED, FAILED, SKIPPED, CANCELLED, TODO |

A Playwright expected outcome is PASSED, even when the expected outcome is an intentional failure. FLAKY counts as a successful logical outcome for pass rate. Skipped and TODO tests remain in total inventory. Node.js cancelled records can be normalized for diagnostic validation, but cancelled official execution is not eligible for publication.

A suite must reconcile with its standardized summary before upload. Missing, duplicate, stale, malformed or inconsistent evidence is rejected. Completed ordinary failures remain reportable when evidence is valid and safe; infrastructure errors and cancellation must not be presented as completed successful reporting.

## 6. Public metadata and safety

The reviewed catalog is maintained in `.github/config/public-test-catalog.json`. Each required suite has a catalog entry, which may be empty. Review each public test case ID, title and module before approving it. A test without reviewed metadata uses a generic public-safe description; unapproved associated IDs are not exposed.

The public projection excludes raw titles that have not been approved, private paths, raw failure messages, assertion payloads, stack traces, environment secrets, credentials and unapproved attachments. Public-safe failure classification is separate from raw failure evidence.

The normalized artifact and the entire staged website are scanned separately. Catalog review, schema validation, native evidence reconciliation and final security inspection are complementary protections.

## 7. Public result dataset

The generator reads the verified execution context, current-attempt individual suite artifacts, centralized dashboard, detailed report catalog, and public metadata catalog.

Input artifacts:

```text
official-reporting-results/
  execution-context.json
  downloaded-suites/
    official-suite-<suite-id>-attempt-<run-attempt>/
      individual-test-results.json
      suite-result.json
  pages/data/
    multi-suite-dashboard.json
    detailed-reports.json
```

Output:

```text
official-reporting-results/pages/data/suite-result-views.json
```

The dataset is served as `data/suite-result-views.json`. Its public identity must agree with the centralized dashboard and detailed report catalog. Each independent suite record contains validated summary metrics, projected individual test results, availability and an approved relative report URL.

See [Dashboard Data Contract](dashboard-data-contract.md) for field definitions and metric semantics.

## 8. Official workflow integration

The reusable official suite workflow validates normalized individual results before artifact security validation and suite artifact upload. Validation checks the schema, suite and runner, full publication identity, supported statuses, records and metric reconciliation. Ordinary failed tests may upload safe evidence; invalid artifacts must not be uploaded.

The sole publication owner remains `.github/workflows/official-reporting.yml`, job `publish-official-reports`. No new deployment action or independent Pages workflow is introduced.

Required publication sequence:

1. Retrieve verified context, manifest and current-attempt suite artifacts.
2. Prepare a fresh unified report website and historical archives; verify archive integrity.
3. Generate the centralized multi-suite dashboard.
4. Generate dedicated suite result views.
5. Validate unified publication evidence, including independent native runner reconciliation.
6. Validate frontend contract and Pages structure.
7. Verify the staged centralized dashboard.
8. Verify staged dedicated suite result views.
9. Inspect the complete staged website for publication security.
10. Apply the remaining deployment and supersession guards; upload and deploy the unified artifact.
11. Persist authorized historical Allure evidence after successful deployment.

The dedicated generation and read-only verification commands are:

```bash
node .github/scripts/reporting/generate-suite-result-views.js
node .github/scripts/reporting/generate-suite-result-views.js --check
```

These CLI commands require official GitHub Actions identity. Do not bypass that requirement for local fixtures. Check mode reconstructs expected results and rejects missing, modified or inconsistent staged content without rewriting it.

Successful `generate_suite_result_views` and `verify_suite_result_views` steps are mandatory conditions for protected Pages upload, publication recovery upload, deployment and historical Allure persistence.

Blocked pre-deployment validation leaves the last successful website unchanged. A persistence failure after deployment is a separate infrastructure failure, not automatic rollback.

## 9. Availability and frontend protection

The dedicated renderer validates public datasets and their relationship to the official summary. Missing or malformed data, mismatched execution identity, unsupported schemas, duplicate evidence, unsafe report URLs and inconsistent counts must not display misleading results.

Refresh clears stale official results before loading replacement data. Independent application analytics remain accessible when official evidence is unavailable. Request failure, cancellation and timeout are handled without presenting stale successful metrics.

The frontend presents reviewed metadata as text, supports keyboard controls, and adapts the filter layout and results table to narrow screens.

## 10. Automated validation

The inventories below describe the dedicated feature test groups, not a statement of current passing results.

| Group | Test IDs | Coverage |
|---|---|---|
| Suite result generation | SRV-001–060 | Metadata, identity, statuses, durations, metrics, report links, schemas, deterministic projection and staged verification |
| Result extraction integration | SVI-001–007, SVI-012–013 | Playwright retries and outcomes, Node.js result reconciliation and nested suite exclusion |
| Publication integration | SVGI-001–020 | Actual generator, missing/stale evidence, tampering, check-only mode, malformed files, security and cancellation |
| Browser regression | SVP-001–048 | Independent results, filtering, failures, links, accessibility, responsive layout, refresh and validation |
| Centralized dashboard | MSP-013–016 | Navigation to dedicated views, including unavailable states |
| Publication structure | UPV-019–032 | Required public datasets and frontend components; file and symlink safety |
| Publication evidence | PVE-026–033 | Native runner evidence reconciliation and mandatory result validation |
| Publication security | PSC-113–118 | Safe versus sensitive dedicated dataset and normalized artifact |
| Deployment ownership | PDO and DSV groups | Exclusive ownership, ordering and mandatory protection |

The nine SVI tests and twenty SVGI tests cover 29 dedicated integration scenarios. The originally proposed SVI-008–011 scenarios are represented by publication integration and ownership tests rather than duplicated IDs. Staging tests do not prove a live GitHub Pages deployment.

### Local execution

```bash
npm ci
npx playwright install chromium
npm run test:suite-result-views
npm run test:individual-test-results
npm run test:individual-results-workflow
node --test tests/reporting-integration/suite-result-views.test.js
node --test tests/reporting-integration/suite-result-views-publication.test.js
npm run test:suite-result-views:portal
npm run test:multi-suite-dashboard
npm run test:pages-publication
npm run test:publication-security
node --test .github/scripts/tests/validate-publication-evidence.test.js
npm run validate:frontend-contract
npm run validate:syntax
npm run test:unit
```

Unit tests are registered in the approved centralized unit configuration. Integration tests belong in `tests/reporting-integration/` and are discovered separately; do not add them to the unit allowlist. Playwright tests belong in `tests/reporting-portal/` and use the dashboard configuration. Fixtures are controlled, not official evidence. Temporary workspaces and child processes are isolated from production data and history.

### CI execution

Local Unit Validation, Reporting Pipeline Integration and QA Dashboard Validation run their independent suites. Full-suite discovery must include the new test files. If the targeted manual `suite-results` scope is configured, it should run both dedicated integration files or the dedicated browser spec in its respective workflow.

Scheduled and release-tag official executions include the integration and portal tests automatically through their official runners. Regular PR, push and manual validation cannot publish official website results.

## 11. Completion checklist

- [ ] All three dedicated views and their links are accessible.
- [ ] All expected tests are discovered and applicable checks pass.
- [ ] Unit, integration and portal checks run in GitHub Actions.
- [ ] Review any platform-dependent symbolic-link skips; verify protection on Linux.
- [ ] Inspect the public metadata catalog and actual detailed evidence.
- [ ] Verify authorized scheduled and stable release-tag publication.
- [ ] Confirm invalid evidence cannot replace the last valid website.
- [ ] Confirm application analytics and release governance remain independent.

## 12. Related documentation

- [Centralized Multi-Suite Dashboard](multi-suite-dashboard.md)
- [Dashboard Architecture](dashboard-architecture.md)
- [Interactive Dashboard Guide](interactive-dashboard-guide.md)
- [Dashboard Data Contract](dashboard-data-contract.md)
- [Dashboard Regression Testing](dashboard-regression-testing.md)
- [Reporting Integration Test Matrix](reporting-integration-test-matrix.md)
- [GitHub Pages Deployment](github-pages-deployment.md)
- [Publication Security](publication-security.md)
