# Interactive QA Quality Dashboard

> Release target: v0.8.0 | Component: QA Reporting Portal

## 1. Overview

The QA Reporting Portal provides centralized visibility into official automated execution outcomes and existing application analytics, quality intelligence, application and module health, risk analysis, Quality Gates, release recommendations and governance.

Three independent result suites are available: End-to-End, Reporting Integration and Reporting Portal. Framework validation evidence does not influence End-to-End application quality calculations.

## 2. Data and architectural principles

| Dataset | Purpose |
|---|---|
| `data/dashboard.json` | Application analytics and available release intelligence |
| `data/multi-suite-dashboard.json` | Official execution overview and independent summaries |
| `data/suite-result-views.json` | Individual test results |
| `data/detailed-reports.json` | Detailed report navigation |
| `data/release-archives.json` | Versioned release archive catalog |

Calculations are centralized in reporting generators. The frontend validates, formats and renders data, preserves valid zero metrics, handles explicit unavailability, and does not authorize application deployment.

## 3. Frontend components

| Component | Responsibility |
|---|---|
| app.js | Data loading, validation and rendering coordination |
| data-utils.js | Shared formatting and availability utilities |
| execution-charts.js | Interactive execution distribution |
| module-analysis.js | Application/module health analysis |
| risk-analysis.js | Module risk filters and visualization |
| release-analysis.js | Quality intelligence and governance |
| multi-suite-contract.js | Official summary dataset contract |
| multi-suite-dashboard.js | Official overall and independent suite cards |
| suite-result-views.js | Dedicated individual results, filters and report links |
| dashboard.css | Layout, controls and responsive styling |

## 4. Review official multi-suite results

The Official Results section displays the latest successfully published scheduled or release-tag execution.

Review overall execution status, total, passed, failed, skipped, runner-specific metrics, weighted pass rate, execution completion time (UTC), workflow run and attempt, commit and version context.

Release-tag runs identify the exact release. Scheduled runs indicate the latest reachable stable release tag when available; this does not mean the exact tested commit is tagged.

Each independent suite card shows its own summary and **View Test Results** link. Select **Refresh official results** to retrieve replacement official evidence. Old values are cleared during refresh rather than retained after a failed request.

## 5. Review individual test results

| Suite | Detailed destination |
|---|---|
| End-to-End | Allure |
| Reporting Integration | Node.js HTML |
| Reporting Portal | Allure |

Select **View Test Results** from the desired suite card. Review the execution metrics and result rows, including approved test IDs, reviewed title or generic description, module, status, duration where available and safe failure classification.

Use the search field for a test case ID or public title. Filter by execution status or module. Reset a suite's filters without changing other suites. Filtering does not recalculate official suite or overall metrics. Multiple IDs can refer to one result row.

Follow the validated detailed report link to review approved evidence for the same execution and suite. All public evidence remains subject to catalog review and publication security. Raw private error payloads are not copied to the dedicated dataset.

Use the dedicated navigation anchors:

- `#suite-results`
- `#suite-end-to-end`
- `#suite-reporting-integration`
- `#suite-reporting-portal`

## 6. Application execution analysis

Application Analytics remains available independently of official suite results. Its execution distribution shows passed, failed, flaky and skipped categories. Users may switch between counts and percentages. Distribution percentages are category proportions, not a replacement for the established pass rate.

## 7. Application and module health

Application health shows existing application-level module health assessments. Module analysis supports application and health-status filtering, module/application searching, health and risk score sorting, chart selection, and filter reset.

## 8. Risk analysis

Risk visualizations display existing module risk scores and classifications. Users can select the risk level and number of displayed modules. The frontend does not recalculate risk scores or classifications.

## 9. Release intelligence

The dashboard keeps these concepts distinct:

1. Release Quality Score.
2. Release Readiness.
3. Quality Gate evaluation.
4. Automated Release Recommendation.
5. Release Governance.

A passed execution or successful report publication is not approval to deploy an application. The portal neither authorizes nor initiates deployments.

## 10. Availability

| State | Description |
|---|---|
| Loading | Evidence is being retrieved |
| Reporting Data Available | Required evidence for the relevant section is available |
| Partially Available | Some independent sources or metrics are unavailable |
| Unavailable | Required evidence for the relevant section is absent |
| Error | Retrieval or validation failed |

Unavailable metrics display N/A; valid zeros remain visible. Invalid, stale, mismatched or duplicate official evidence must not appear to be a current successful execution. Refresh can recover from transient failures; missing dedicated evidence does not justify substituting other suite results or fixture metrics.

Historical release summaries and retained detailed reports are separate from latest official execution links.

## 11. Local dashboard

```powershell
npm ci
npm run serve:dashboard
```

Alternatively:

```powershell
npx http-server site -p 8080 -c-1
```

Open http://localhost:8080. The checked-in official data placeholders may be unavailable; this is intentional. Do not copy synthetic browser fixtures into public production datasets or bypass official generator identity checks.

## 12. Automated regression testing

```powershell
npx playwright install chromium
npm run test:dashboard
npm run test:suite-result-views:portal
npm run report:dashboard
```

Browser regression tests use controlled fixtures and are isolated from application execution. Verify actual generated reports and official Pages publication separately.

## 13. Related documentation

- [Dashboard Architecture](dashboard-architecture.md)
- [Dashboard Data Contract](dashboard-data-contract.md)
- [Reporting Source Mapping](reporting-source-mapping.md)
- [Local Reporting Generation](local-reporting-generation.md)
- [Dashboard Troubleshooting](dashboard-troubleshooting.md)
- [Centralized Multi-Suite Dashboard](multi-suite-dashboard.md)
- [Dedicated Test Suite Result Views](suite-result-views.md)
- [Dashboard Regression Testing](dashboard-regression-testing.md)
