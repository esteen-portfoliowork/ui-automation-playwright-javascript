# Centralized Multi-Suite QA Reporting Dashboard

> Release target: v0.8.0

## 1. Purpose

The QA Reporting Portal provides an independent official execution overview for End-to-End, Reporting Integration and Reporting Portal. Existing End-to-End application analytics, module health, quality intelligence, governance, detailed reports, release archives and historical sections remain separate and accessible.

## 2. Data flow and publication

The official reporting workflow downloads the current-attempt unified manifest and suite artifacts, then prepares a fresh Pages staging tree. The dashboard generator projects validated standardized common summaries into:

```text
official-reporting-results/pages/data/multi-suite-dashboard.json
```

The generator verifies source identity and rejects missing, ineligible, duplicate, malformed or inconsistent suites.

Application analytics remain in `data/dashboard.json`. When staging supplies an unavailable dashboard, the generator populates verified base End-to-End metrics and application counts from the current End-to-End common summary and identity-verified analytics artifact. Only application aggregate rows are copied. Quality, risk, governance and historical metrics not supplied by valid current sources remain unavailable.

A richer already-available dashboard must match official identity, counts and application breakdown before it is preserved.

After centralized generation, the dedicated result generator produces `data/suite-result-views.json` from current-attempt normalized individual evidence, approved metadata, the centralized dashboard and detailed report catalog. Both datasets are verified independently in check-only mode after required publication validation. The centralized check also validates the staged application dashboard. Native evidence reconciliation, Pages validation and final security must succeed before the sole official deployment.

No regular PR, push or manual test run may deploy official reporting data. Checked-in local datasets are unavailable placeholders; never copy fixtures, raw runner results or generated official artifacts into them.

## 3. Metrics

Each suite has independently validated total, executed, passed, failed, skipped, pass rate, execution status and duration. Playwright summaries contain flaky counts; Node.js summaries contain cancelled and TODO counts. Unsupported metrics are null and are not displayed as zero.

Overall count sums the three suite inventories. Weighted pass rate:

```text
(sum of passed tests + sum of Playwright flaky tests) / sum of total tests * 100
```

Skipped and TODO tests remain in the denominator. Do not average suite pass rates. Passed excludes flaky passes; the overall dashboard separately exposes Playwright flaky and Node cancelled/TODO counts so totals reconcile. Do not derive wall-clock overall duration by summing parallel suite durations.

A PASSED overall execution has no failed suite; a completed ordinary test failure yields FAILED. This is an execution outcome, not a Quality Gate, release recommendation or deployment authorization. Cancelled and incomplete infrastructure executions are not eligible for official publication.

## 4. Execution metadata

The overview displays the official workflow run ID, attempt, run number, commit, execution type and completion time in UTC. Completion is the latest suite completion timestamp, not website deployment time.

Release-tag executions show the exact stable release tag. Scheduled executions show the highest stable semantic-version tag reachable from the verified checkout, labelled **Latest reachable stable tag**. This does not mean the tested commit is exactly that release. When no stable tag is reachable, display N/A. Verified checkout must have full Git history and tags for reachability resolution.

## 5. Independent suite cards and dedicated navigation

Each suite has a card showing its runner, independent metrics and status. The **View Test Results** link opens the matching section:

| Suite | Anchor |
|---|---|
| End-to-End | #suite-end-to-end |
| Reporting Integration | #suite-reporting-integration |
| Reporting Portal | #suite-reporting-portal |

Navigation remains available even if results are unavailable; the dedicated section explains its own availability. Each available dedicated view supports test ID/title search, status and module filters, approved failure classification and validated Allure or HTML report links. Filters are independent and do not change official overall or suite counts.

See [Dedicated Test Suite Result Views](suite-result-views.md) and [Dashboard Data Contract](dashboard-data-contract.md).

## 6. Missing data and refresh

Generators and deployment validators reject incomplete datasets before deployment, preserving the last valid website. The browser handles missing or damaged data defensively:

- Missing file, invalid JSON or invalid root identity: unavailable.
- Missing, duplicate, foreign, malformed or inconsistent suite: affected result unavailable while trustworthy suite summaries remain accessible.
- Overall metrics are unavailable unless all three suite records reconcile.
- Dedicated results require matching centralized official execution evidence; never substitute another suite or stale records.
- Refresh Official Results clears stale values before retrieving replacement data. Application analytics remains independent.
- Valid zero metrics remain visible, and unsupported metrics remain N/A.

Official data is distinct from fixtures and historical archive selections.

## 7. Local and CI validation

```powershell
npm ci
npx playwright install chromium
node --test .github/scripts/tests/multi-suite-dashboard.test.mjs
npm run test:suite-result-views
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/multi-suite-dashboard.spec.js
npm run test:suite-result-views:portal
```

Unit tests exercise actual common summary and manifest builders using controlled evidence. Browser fixtures are marked FIXTURE. The production generators require verified GitHub Actions identity, not local fixture data.

Run the existing detailed reports, publication evidence, deployment ownership, security, Pages structure, frontend contract and browser suites as well. Validate actual scheduled and stable release-tag publication before declaring the feature verified in production.

## 8. Related documentation

- [Interactive Dashboard Guide](interactive-dashboard-guide.md)
- [Dashboard Architecture](dashboard-architecture.md)
- [Dashboard Regression Testing](dashboard-regression-testing.md)
- [GitHub Pages Deployment](github-pages-deployment.md)
- [Publication Security](publication-security.md)
