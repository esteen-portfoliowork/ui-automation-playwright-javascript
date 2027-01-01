# QA Reporting Portal Regression Testing

> Release target: v0.8.0

## 1. Objective

Automated portal regression tests verify rendering of reporting information, interactive analysis, independent suite results, safe navigation and recovery when evidence is missing or invalid. Reporting Portal tests execute independently from application automation.

## 2. Test architecture

| Component | Location |
|---|---|
| Playwright configuration | `playwright.dashboard.config.js` |
| Regression tests | `tests/reporting-portal/` |
| Application analytics fixture | `tests/reporting-portal/fixtures/dashboard-data.js` |
| Centralized suite fixture | `tests/reporting-portal/fixtures/multi-suite-dashboard.js` |
| Dedicated result fixture | `tests/reporting-portal/fixtures/suite-result-views.js` |
| CI workflow | `.github/workflows/dashboard-validation.yml` |
| HTML report | `dashboard-test-report/` |
| Failure evidence | `dashboard-test-results/` |

## 3. Regression inventory

The original application dashboard regression group remains separate.

| dashboard.spec.js group | Tests |
|---|---:|
| Execution Metrics | 6 |
| Module Health | 7 |
| Risk and Governance | 5 |
| Availability | 4 |
| Responsive Layout | 1 |
| **Application dashboard subtotal** | **23** |

The expanded inventory after the dedicated result feature is:

| Test file | IDs/group | Expected tests |
|---|---|---:|
| dashboard.spec.js | Application dashboard | 23 |
| detailed-reports.spec.js | DRP-001–011 | 11 |
| multi-suite-dashboard.spec.js | MSP-001–016 | 16 |
| portal-regression.spec.js | RPD-001–002 | 2 |
| release-archives.spec.js | RAP-001–008 | 8 |
| suite-result-views.spec.js | SVP-001–048 | 48 |
| **Expected total** | | **108** |

This inventory is conditional on all listed regression additions being present. Use Playwright discovery to confirm actual test counts; the table is not a passing execution report.

### Existing and expanded regression coverage

- Application analytics: zero and unavailable values, module health, filtering, risk and release governance, responsive layout and refresh recovery.
- Detailed reports: three distinct validated report links, missing/malformed and unsafe catalog behavior, preserved failed evidence (DRP-010), unavailable test counts (DRP-011), and historical navigation.
- Centralized multi-suite dashboard: weighted overall metrics, independent suites, version and execution metadata, missing evidence, refresh, legacy analytics isolation, and dedicated result anchors (MSP-013–016).
- Portal regression: independent Reporting Portal metrics and unavailable state.
- Release archives: archived version selection, all three summaries, empty/unavailable/malformed archives, unsupported metrics and workflow navigation.

### Dedicated suite result views

| Test IDs | Coverage |
|---|---|
| SVP-001–004 | Dedicated views and failure review |
| SVP-005–010 | Suite-specific filtering |
| SVP-011–012 | Detailed report navigation |
| SVP-013–018 | Availability, metrics and public safety |
| SVP-019–026 | Responsive design and accessibility |
| SVP-027–028 | Multiple associated test case IDs |
| SVP-029–036 | Refresh, navigation and timeout recovery |
| SVP-037–039 | Official evidence reconciliation |
| SVP-040–041 | Duplicate evidence protection |
| SVP-042–044 | Dataset and runner contract validation |
| SVP-045–046 | Runner metrics and public metadata |
| SVP-047–048 | Network and dataset failure recovery |

## 4. Test data strategy

Browser tests intercept JSON requests and serve controlled datasets. These fixtures are marked as FIXTURE evidence and must never be published as official data.

Dedicated result fixtures must agree with centralized execution identity, reporting metrics and validated report paths except when a test intentionally introduces inconsistent evidence. Regression coverage should include missing and malformed JSON, stale identities, unknown statuses and duplicate records. Multiple test IDs must remain one logical result. Rendering must not reveal private metadata or interpret test titles as HTML.

## 5. Local setup

From the repository root:

```powershell
npm ci
npx playwright install chromium
```

## 6. Discover tests

```powershell
npx playwright test --config=playwright.dashboard.config.js --list
```

Discover dedicated result tests only:

```powershell
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/suite-result-views.spec.js --list
```

## 7. Execute regression tests

```powershell
npm run test:dashboard
npm run test:suite-result-views:portal
```

The dashboard configuration starts the local reporting portal automatically. Dedicated tests can also be executed directly:

```powershell
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/suite-result-views.spec.js
```

## 8. Target specific scenarios

```powershell
npx playwright test --config=playwright.dashboard.config.js --grep "QA Dashboard - Availability"
npx playwright test --config=playwright.dashboard.config.js --grep "SVP-"
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/multi-suite-dashboard.spec.js
```

## 9. Re-execute failed tests

```powershell
npx playwright test --config=playwright.dashboard.config.js --last-failed
```

## 10. UI and headed execution

```powershell
npm run test:dashboard:ui
npm run test:dashboard:headed
```

## 11. Review regression reports

```powershell
npm run report:dashboard
```

Review the HTML test report, failure details, and any permitted diagnostic evidence. Official public reporting applies stricter evidence restrictions than regular validation.

## 12. CI/CD execution

The QA Dashboard Validation workflow installs dependencies and Chromium, executes the independent portal suite and retains regression artifacts. Ensure the PR/push path filters include changes to portal source, test fixtures, configurations, and the public metadata catalog as appropriate.

Where the manual `suite-results` scope is implemented, it selects the dedicated regression spec. The full scope must discover all portal tests. Verify workflow run results rather than assuming a targeted scope or passing result from documentation alone.

The official Reporting Portal suite also discovers these browser tests using the dedicated configuration and official public-reporting restrictions. Only the trusted official reporting workflow may publish the resulting website.

## 13. Test isolation

Portal tests must be excluded from the primary application automation configuration and must never contribute to End-to-End application quality analytics, historical application metrics or release quality calculations. Controlled fixtures must not replace checked-in unavailable placeholders or official staged reporting evidence.

## 14. Completion criteria

- [ ] Actual test discovery matches the expected implemented inventory.
- [ ] All applicable browser regression tests pass.
- [ ] Failed refreshes clear stale values and recovery restores valid data.
- [ ] Independent filters, report links, unavailable states and accessibility work.
- [ ] Application analytics and governance behavior remain unchanged.
- [ ] GitHub Actions regression validation passes and artifacts are available.
- [ ] Actual official publication and detailed navigation are verified separately from mocked tests.

## Related documentation

- [Dedicated Test Suite Result Views](suite-result-views.md)
- [Interactive Dashboard Guide](interactive-dashboard-guide.md)
- [Reporting Integration Test Matrix](reporting-integration-test-matrix.md)
