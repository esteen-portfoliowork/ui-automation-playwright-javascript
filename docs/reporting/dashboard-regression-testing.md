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

### Historical Reporting Failure Isolation

| Test ID | Scenario |
|---|---|
| HEP-011 | Historical reporting remains functional when Application Analytics fails |
| HEP-012 | Latest official suite results remain functional when historical reporting fails |

Historical execution reporting initializes independently
from Application Analytics, Official Multi-Suite QA Results,
Dedicated Test Suite Result Views, Release QA Archives,
and detailed report navigation.

Regression tests verify that individual reporting dataset
failures do not prevent unrelated reporting components
from loading or functioning.

These scenarios use controlled reporting fixtures and
simulated HTTP failures to ensure deterministic validation.

### Historical Reporting Responsive Layout and Accessibility

| Test ID | Scenario |
|---|---|
| HEP-013 | Historical filters use a single-column layout on mobile devices |
| HEP-014 | Historical execution tables support horizontal scrolling |
| HEP-015 | Historical reporting filters support keyboard navigation |
| HEP-016 | Historical controls remain hidden when reporting is unavailable |

Historical reporting regression tests validate responsive
layouts, keyboard accessibility, table scrolling, and
visibility protection using controlled reporting fixtures.

## Historical Execution and Release Reporting Regression Testing

### Objective

Historical execution reporting regression tests verify that the QA Reporting Portal correctly displays retained official executions, supports historical filtering, handles unavailable reporting metrics, provides approved archive navigation, and remains independent of other reporting components.

Workflow regression tests additionally verify that historical reporting datasets cannot be published without successful generation and verification.

### Test Architecture

| Component | Location |
|---|---|
| Frontend regression tests | `tests/reporting-portal/historical-execution-views.spec.js` |
| Historical execution fixture | `tests/reporting-portal/fixtures/historical-executions.js` |
| Historical dataset generator tests | `.github/scripts/tests/historical-execution-views.test.mjs` |
| Workflow regression tests | `.github/scripts/tests/pages-deployment-ownership.test.js` |
| Frontend contract | `site/assets/js/dashboard/historical-execution-contract.js` |
| Frontend renderer | `site/assets/js/dashboard/historical-execution-views.js` |
| Playwright configuration | `playwright.dashboard.config.js` |
| Official reporting workflow | `.github/workflows/official-reporting.yml` |

### Frontend Regression Test Coverage

| Test ID | Validation Scenario |
|---|---|
| HEP-001 | Scheduled and release execution history is displayed. |
| HEP-002 | Execution type filtering displays matching historical records. |
| HEP-003 | Release version filtering displays matching release records. |
| HEP-004 | Missing legacy test suite results are displayed as unavailable. |
| HEP-005 | Unsupported flaky rate metrics are not presented as measured zero values. |
| HEP-006 | Archived report links correspond to the correct retained execution attempt. |
| HEP-007 | Empty historical datasets are not interpreted as zero executed tests. |
| HEP-008 | Missing historical reporting data does not prevent other reporting sections from remaining accessible. |
| HEP-009 | Malformed historical datasets and unsafe archive links fail closed. |
| HEP-010 | Measured zero values are displayed correctly in historical charts. |
| HEP-011 | Historical reporting remains functional when application analytics fails. |
| HEP-012 | Latest official suite reporting remains functional when historical reporting fails. |

### Independent Dashboard Initialization

Historical execution reporting must initialize independently from:

- Application analytics.
- Official multi-suite dashboard.
- Dedicated test suite result views.
- Reporting Portal regression results.
- Detailed report navigation.
- Release archives.

A historical reporting request or rendering failure must not prevent other reporting components from loading successfully.

Similarly, an application analytics failure must not prevent valid historical execution data from being displayed.

Regression tests HEP-011 and HEP-012 verify these independence requirements using controlled reporting fixtures and simulated HTTP failures.

### Historical Workflow Regression Test Coverage

| Test ID | Validation Scenario |
|---|---|
| HEW-001 | Historical dataset generation precedes publication evidence validation. |
| HEW-002 | Historical dataset verification precedes publication security validation. |
| HEW-003 | All protected publication operations require historical dataset generation and verification. |
| HEW-004 | Historical dataset generation cannot ignore failures. |
| HEW-005 | Historical dataset verification cannot ignore failures. |
| HEW-006 | Final publication enforcement requires successful historical dataset generation. |
| HEW-007 | Final publication enforcement requires successful historical dataset verification. |
| HEW-008 | Historical dataset verification invokes read-only `--check` mode. |
| HEW-009 | Historical dataset generation follows historical archive preparation and integrity validation. |
| HEW-010 | Historical dataset generation validates the required staged dataset file. |
| HEW-011 | Unified publication summary exposes historical reporting outcomes. |
| HEW-012 | Publication security summary exposes historical validation outcomes. |

### Test Data Management

Historical reporting frontend regression tests use controlled fixtures to verify deterministic reporting behavior.

Test fixtures must support applicable scenarios involving:

- Scheduled executions.
- Release-tag executions.
- Passed and failed executions.
- Multiple test suites.
- Legacy historical records.
- Missing historical metrics.
- Measured zero values.
- Missing detailed report archives.
- Invalid historical datasets.
- Unsafe archive links.
- Simulated reporting request failures.

Fixture-based tests must identify their data source using the existing reporting portal test data source identification mechanism.

Fixture data must not be presented as official published reporting evidence.

### Local Frontend Test Execution

Execute all historical reporting frontend regression tests:

```bash
npx playwright test tests/reporting-portal/historical-execution-views.spec.js --config=playwright.dashboard.config.js
```

Execute only the independent initialization regression tests:

```bash
npx playwright test tests/reporting-portal/historical-execution-views.spec.js --config=playwright.dashboard.config.js --grep "HEP-011|HEP-012"
```

Execute all Reporting Portal regression tests:

```bash
npx playwright test --config=playwright.dashboard.config.js
```

### Local Dataset Validation Test Execution

```bash
node --test .github/scripts/tests/historical-execution-views.test.mjs
```

### Local Workflow Regression Test Execution

Execute only historical workflow regression tests:

```bash
node --test --test-name-pattern="HEW-" .github/scripts/tests/pages-deployment-ownership.test.js
```

Execute all deployment ownership regression tests:

```bash
node --test .github/scripts/tests/pages-deployment-ownership.test.js
```

Execute all approved framework unit tests:

```bash
npm run test:unit
```

### Continuous Integration

Historical frontend regression tests are executed through the existing Reporting Portal validation configuration.

Historical workflow regression tests are executed through the approved framework unit test runner when the deployment ownership test file is registered in the centralized unit test configuration.

Historical dataset generator tests must also be registered in the approved framework unit test configuration.

No separate GitHub Pages deployment workflow is required.

### Acceptance Requirements

The historical reporting implementation is considered regression validated when:

- All applicable HEP frontend regression tests pass.
- All applicable HEW workflow regression tests pass.
- Historical dataset generation and verification tests pass.
- Existing PDO deployment ownership tests pass.
- Existing DSV dedicated suite result views tests pass.
- Existing Reporting Portal regression tests pass.
- Existing publication security tests pass.
- Existing historical reporting and archive regression tests pass.

Historical reporting regression validation must not weaken existing application analytics, Quality Gate, release governance, or publication security requirements.

### Test Result Reporting

Frontend regression results and Node.js workflow regression results must be reported through their existing approved test reporting mechanisms.

Test coverage descriptions represent expected validation requirements and must not be interpreted as successful execution results until the corresponding tests have been executed.

### Historical Structural Publication Regression Coverage

| Test ID | Validation Scenario |
|---|---|
| HEV-016 | Required historical reporting files are registered for publication validation. |
| HEV-017 | Missing historical dataset is rejected. |
| HEV-018 | Empty historical dataset file is rejected. |
| HEV-019 | Malformed historical JSON is rejected. |
| HEV-020 | Valid empty-state historical dataset is accepted. |
| HEV-021 | Generated historical dataset passes structural publication validation. |
| HEV-022 | Invalid historical dataset structures are rejected. |
| HEV-023 | Missing historical frontend publication files are rejected. |
| HEV-024 | Symbolic historical dataset files are rejected. |

Symbolic link regression tests may be explicitly skipped on Windows when operating system permissions prevent symbolic link creation.

Unexpected filesystem errors must not be silently ignored.

The historical dataset regression suite is registered in the centralized approved unit test configuration and can be executed independently using:

```bash
npm run test:historical-execution-views
```

### Historical Reporting Regression Test Architecture

Historical execution and release reporting regression tests verify the presentation, filtering, navigation, availability handling, responsiveness, accessibility, and failure isolation of retained official reporting data.

**Test implementation:**

`tests/reporting-portal/historical-execution-views.spec.js`

**Synthetic historical reporting fixture:**

`tests/reporting-portal/fixtures/historical-executions.js`

The historical regression suite covers HEP-001 through HEP-022, including parameterized malformed dataset and unsafe archive URL scenarios.

Regression coverage includes:

- Scheduled and release-tag execution history.
- Execution type, release version, and test suite filtering.
- Legacy execution records and unsupported metrics.
- Measured zero values and unavailable metrics.
- Exact archived report identity and navigation.
- Empty, unavailable, missing, and malformed datasets.
- Independent initialization of reporting sections.
- Responsive mobile filters and horizontally scrollable tables.
- Keyboard navigation and disabled filter handling.
- Historical chart execution limits.
- Rejection of unsafe, external, and mismatched archive URLs.

All regression fixtures are synthetic and must not be published as official reporting evidence.

Execute historical reporting portal regression tests:

```bash
npm run test:historical-execution-views:portal
```

Execute the complete Reporting Portal regression suite:

```bash
npm run test:dashboard
```

Historical reporting regression tests must remain independent of live GitHub Pages availability and previously published official reporting data.

### Historical Execution and Release Reporting Regression

Historical execution reporting regression tests validate scheduled execution history, release version filtering, test suite filtering, unavailable metrics, archived report navigation, responsive behavior, and reporting failure isolation.

**Test location:** `tests/reporting-portal/historical-execution-views.spec.js`

**Test identifiers:** HEP-001 through HEP-022.

The tests are automatically discovered by `playwright.dashboard.config.js` and included in the complete QA Dashboard Validation workflow.

#### Local Execution

```bash
npm run test:historical-execution-views:portal
```

#### GitHub Actions Execution

1. Open the repository's Actions tab.
2. Select QA Dashboard Validation.
3. Select Run workflow.
4. Set `test_scope` to `historical-execution`.
5. Select the execution mode and worker count.
6. Execute the workflow.

The historical execution scope selects tests using the `HEP-` identifier.

Pull request and push validation continue to execute the complete reporting portal regression suite.

Historical reporting regression tests use controlled fixture data and must retain the approved test data-source annotations.