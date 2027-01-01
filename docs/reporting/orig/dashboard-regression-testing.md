# QA Reporting Portal Regression Testing

## 1. Objective

Automated dashboard regression tests verify that the QA Reporting Portal correctly displays reporting information, supports interactive analysis and handles unavailable or invalid reporting datasets.

The regression suite executes independently from application automation tests.

## 2. Test Architecture

| Component | Location |
|---|---|
| Playwright configuration | playwright.dashboard.config.js |
| Regression tests | tests/reporting-portal/dashboard.spec.js |
| Reporting fixture | tests/reporting-portal/fixtures/dashboard-data.js |
| CI workflow | .github/workflows/dashboard-validation.yml |
| HTML report | dashboard-test-report/ |
| Failure evidence | dashboard-test-results/ |

## 3. Test Coverage

| Test Suite | Test Count |
|---|---:|
| Execution Metrics | 6 |
| Module Health | 7 |
| Risk and Governance | 5 |
| Availability | 4 |
| Responsive Layout | 1 |
| Total | 23 |

## 4. Test Data Strategy

Dashboard regression tests intercept the dashboard JSON request and provide controlled reporting datasets.

This allows deterministic validation without executing application tests or generating external reporting data.

The fixture supports execution metrics, zero values, unavailable scores, module health, risk analysis, Quality Gates and release governance.

## 5. Local Setup

Install repository dependencies:

    npm ci

Install Chromium:

    npx playwright install chromium

## 6. Discover Regression Tests

    npx playwright test --config=playwright.dashboard.config.js --list

The current regression suite contains 23 tests.

## 7. Execute All Dashboard Regression Tests

    npm run test:dashboard

The dedicated Playwright configuration starts the local reporting portal automatically.

## 8. Execute Availability Regression Tests

    npx playwright test --config=playwright.dashboard.config.js --grep "QA Dashboard - Availability"

## 9. Re-execute Failed Tests

    npx playwright test --config=playwright.dashboard.config.js --last-failed

## 10. Execute in UI Mode

    npm run test:dashboard:ui

## 11. Execute in Headed Mode

    npm run test:dashboard:headed

## 12. Review Regression Reports

    npm run report:dashboard

The HTML report contains test results, failure details and available execution evidence.

## 13. CI/CD Execution

The QA Dashboard Validation workflow supports pull request validation, push validation and manual execution.

The workflow installs dependencies, installs Chromium, executes the dashboard regression suite and publishes regression artifacts.

## 14. Test Isolation

Reporting portal regression tests must be excluded from the primary application automation configuration.

Dashboard regression results must not be included in application execution analytics or release quality calculations.

## 15. Completion Criteria

- All expected regression tests are discovered.
- All 23 regression tests pass.
- Reporting data recovery works correctly.
- Failed refresh requests remove stale reporting data.
- Release governance restrictions remain enforced.
- Responsive layout validation passes.
- GitHub Actions regression validation passes.
- Test reports and failure evidence are available.

## Detailed report link regression

`tests/reporting-portal/detailed-reports.spec.js` verifies three distinct
relative report links, published execution identity, missing catalog behavior,
and rejection of unsafe catalog URLs. The tests identify their fixture-based
data source. The source data is mocked; verify actual generated report
navigation after a successful official deployment.

## Multi-Suite Dashboard Regression Coverage

The dedicated multi-suite-dashboard.spec.js suite
validates official execution summary rendering,
independent suite metrics, execution metadata,
missing datasets, refresh behavior, and continued
availability of existing application analytics.

All controlled browser fixtures are identified
using the FIXTURE data-source annotation.

Test IDs: MSP-001 to MSP-012.

### Dedicated Suite Result Views

| Test IDs | Coverage |
|---|---|
| SVP-001–004 | Dedicated views and failure review |
| SVP-005–010 | Suite-specific filtering |
| SVP-011–012 | Detailed report navigation |
| SVP-013–018 | Availability, metrics and public safety |
| SVP-019–026 | Responsive design and accessibility |
| SVP-027–028 | Multiple test case IDs |
| SVP-029–036 | Refresh, navigation and timeout recovery |
| SVP-037–039 | Official evidence reconciliation |
| SVP-040–041 | Duplicate evidence protection |
| SVP-042–044 | Dataset and runner contract validation |
| SVP-045–046 | Runner metrics and public metadata |
| SVP-047–048 | Network and dataset failure recovery |

Total dedicated suite regression tests: 48.