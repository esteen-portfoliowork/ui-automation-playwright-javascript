# Historical Execution and Release Reporting Views

## Purpose

The portal's History section displays retained official scheduled and stable
release-tag executions. Filter by execution type, test suite and release tag.
The existing release archive selector and the latest suite dashboard remain
independent. Historical metrics do not change application Quality Gates,
Release Governance, Test Stability Index or current execution results.

## Data sources and retention

The reporting job uses the current-attempt publication history snapshot,
including the validated `official-history-store.json` and release archive
files. The retained `archives` list (not just the active `runs` window) supplies
execution navigation. Release archives are validated, deduplicated by run and
attempt, and reconciled with the staged release catalog. The portal publishes
only an allowlisted projection; the persistent store and its run index are not
copied to Pages.

Scheduled metrics expire according to `.github/config/historical-retention.json`.
Release-specific structured archives use their existing retention and
FIRST_VALID_ATTEMPT policy. Detailed report HTML has its own limits and may
expire sooner. No retention limits are changed by this feature.

The published dataset is `data/historical-executions.json` (schema 1.0.0).
The top-level `execution` identifies the current publication; each historical
execution has its own publication identity and timestamp. History updated time
is the retained snapshot timestamp, not a claim of a new test execution.

## Metrics and filters

The default history suite is End-to-End. The other choices are Reporting
Integration and Reporting Portal. The chart shows the most recent 30 matching
executions in chronological order, after filtering by execution type and release
version. The table shows all retained matching executions newest first.

Pass rate uses the existing framework definition: (passed + flaky) / total for
Playwright, passed / total for node:test. Failure rate uses failed / total.
Unsupported Node.js flaky metrics are null. Legacy records preserve genuine
End-to-End metrics but do not fabricate Integration or Portal metrics. A
measured zero remains 0. Missing metrics display N/A and do not get chart bars.
Timestamps are rendered in UTC. Charts describe observed runs, including runs
with different configurations; do not interpret these as configuration-compatible
regression deltas. Existing suite trend generation and TSI remain authoritative
for compatibility-aware comparisons.

## Archived evidence

An archived report link must match repository, publication ID, run ID, attempt,
commit, execution type and release tag exactly. It uses the staged catalog and
a nonempty regular HTML entry point at
`reports/history/run-<runId>-attempt-<attempt>/<suiteId>/index.html`.
The existing full historical archive integrity and publication security validators
remain mandatory and verify the complete report tree. A missing or pruned
archive (including when retention is disabled) displays Detailed archive
unavailable; the original workflow run link remains available subject to
GitHub access and retention. A newer attempt is never substituted for a
first-valid-attempt historical record. The historical detailed report index
`reports/history/index.html` and the existing release archive selector remain
accessible independently.

## Deployment and validation

Generate the historical dataset after the retained archive stage and dedicated
suite views have been prepared, before unified evidence validation. Run the
same generator with `--check` after other dataset verification and before final
security inspection. The command must reconstruct and compare rather than
rewrite the published dataset. Require both steps for Pages upload, recovery
upload, deployment and historical Allure persistence. No additional publishing
workflow is introduced. Valid ordinary failed tests remain reportable.
Invalid source identity, corrupted history, inconsistent archives, missing
referenced files or tampered public data block publication. The previous
valid website remains untouched when validation fails before deployment.

Local checked-in `site/data/historical-executions.json` is an unavailable
placeholder. Fixtures belong only under test directories. Never manufacture
official history or run the official CLI with fake environment variables.

## Tests

Run `npm run test:historical-execution-views`,
`npm run test:historical-execution-views:portal`,
`npm run validate:syntax`, and the existing workflow ownership, publication
evidence, release archive and historical retention tests. Confirm actual
scheduled and release-tag deployments after merge, including first-valid
attempt preservation and archived report link availability.

### Independent Initialization and Failure Isolation

Historical execution views use an independent
initialization process within the QA Reporting Portal.

If historical reporting initialization fails:

- An explicit unavailable message is displayed.
- Historical filter controls are hidden.
- Previously rendered historical charts are cleared.
- Previously rendered historical tables are cleared.
- Other reporting components remain independently accessible.

Historical reporting does not depend on the availability
of the Application Analytics dataset.

Failure isolation is verified through Reporting Portal
regression tests HEP-011 and HEP-012.

### Responsive Design and Accessibility

Historical execution reporting supports desktop, tablet,
and mobile layouts.

The historical reporting interface provides:

- Responsive execution type and test suite filters.
- Responsive release version and chart metric selectors.
- Native meter-based historical metric visualizations.
- Horizontal scrolling for historical execution tables.
- Keyboard-accessible reporting controls.
- Visible keyboard focus indicators.
- Explicit unavailable metric indicators.
- Hidden filter controls when reporting is unavailable.
- Archived detailed report navigation.

Unavailable metrics are displayed as N/A and are not
represented as measured zero values.

## Historical Execution Workflow Regression Testing

### Objective

Historical execution workflow regression tests verify that historical execution and release reporting datasets are generated, validated, secured, and published through the authoritative official reporting workflow.

These tests protect the publication pipeline against missing validation steps, incorrect execution order, unauthorized publication, and validation failure bypasses.

### Test Implementation

| Component | Location |
|---|---|
| Workflow regression tests | `.github/scripts/tests/pages-deployment-ownership.test.js` |
| Authoritative workflow | `.github/workflows/official-reporting.yml` |
| Historical dataset generator | `.github/scripts/reporting/generate-historical-execution-views.mjs` |
| Published dataset | `site/data/historical-executions.json` |
| Staged publication dataset | `official-reporting-results/pages/data/historical-executions.json` |
| Test framework | Node.js Test Runner |

### Regression Test Coverage

| Test ID | Validation Scenario |
|---|---|
| HEW-001 | Historical dataset generation precedes publication evidence validation. |
| HEW-002 | Historical dataset verification precedes publication security validation. |
| HEW-003 | All protected publication operations require successful historical dataset generation and verification. |
| HEW-004 | Historical dataset generation cannot ignore failures. |
| HEW-005 | Historical dataset verification cannot ignore failures. |
| HEW-006 | Final publication enforcement requires successful historical dataset generation. |
| HEW-007 | Final publication enforcement requires successful historical dataset verification. |
| HEW-008 | Staged historical dataset verification uses read-only `--check` mode. |
| HEW-009 | Historical dataset generation follows archive preparation and integrity validation. |
| HEW-010 | Historical dataset generation validates the required staged dataset file. |
| HEW-011 | Unified publication summary exposes historical reporting outcomes. |
| HEW-012 | Publication security summary exposes historical validation outcomes. |

### Publication Protection

Successful historical dataset generation and verification are mandatory prerequisites for:

- GitHub Pages artifact upload.
- Historical publication recovery artifact upload.
- GitHub Pages deployment.
- Historical Allure report persistence.

Existing publication eligibility, trusted execution, archive integrity, security validation, and superseded execution protections remain applicable.

### Local Test Execution

Execute historical workflow regression tests:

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

### Expected Validation Results

The historical workflow regression suite contains 12 test cases.

All 12 test cases must pass before the historical reporting publication changes are considered validated.

Existing PDO and DSV regression tests must continue to pass.

### Quality Governance Independence

Historical execution reporting is informational and does not modify:

- Test Stability Index calculations.
- Quality Gate evaluation.
- Quality Gate enforcement.
- Release Quality Score calculations.
- Release governance decisions.
- Application deployment authorization.

Historical reporting publication validation protects the integrity of the reporting website and does not replace application release governance.

## Historical Dataset Structural Publication Validation

The unified GitHub Pages publication validator requires the following historical reporting files:

- `assets/js/dashboard/historical-execution-contract.js`
- `assets/js/dashboard/historical-execution-views.js`
- `data/historical-executions.json`

Required publication files must exist, contain non-empty content, and must not be symbolic links.

Historical dataset structural validation checks the JSON structure, schema version, availability flag, and execution collection.

Valid empty-state historical datasets are supported.

Complete historical execution identity, metric, archive association, and source evidence validation remain the responsibility of the dedicated historical dataset generator and verification process.

### Node.js Regression Coverage

Historical dataset and structural publication validation are covered by HEV-001 through HEV-024.

Execute the historical dataset regression tests:

```bash
npm run test:historical-execution-views
```

Execute historical workflow regression tests:

```bash
npm run test:historical-execution-views:workflow
```

Execute historical frontend regression tests:

```bash
npm run test:historical-execution-views:portal
```

Execute all dedicated historical reporting regression tests:

```bash
npm run test:historical-execution-views:all
```

All applicable regression tests must pass before the historical reporting implementation is accepted.

## Continuous Integration and Regression Validation

Historical execution and release reporting validation is integrated into existing repository validation workflows.

| Workflow | Coverage |
|---|---|
| Local Unit Validation | Historical dataset generation, historical reporting contracts, deployment ownership, and publication validation |
| QA Dashboard Validation | Historical execution and release reporting browser regression tests |
| Official Reporting Execution | Official historical dataset generation, staged dataset verification, and protected publication |

The Local Unit Validation workflow executes registered Node.js tests through the centralized unit test runner.

The QA Dashboard Validation workflow automatically discovers historical reporting portal tests. Manual execution supports the `historical-execution` test scope, which selects tests using the `HEP-` identifier.

Historical reporting validation does not introduce an additional GitHub Pages deployment workflow or modify the existing Quality Gate and release governance policies.

Historical dataset generation and verification remain mandatory prerequisites for protected official publication operations.

## Historical Reporting Frontend Regression Coverage

Historical execution and release reporting browser regression tests are maintained in:

`tests/reporting-portal/historical-execution-views.spec.js`

Controlled historical execution fixtures are maintained in:

`tests/reporting-portal/fixtures/historical-executions.js`

### Regression Coverage

| Test ID | Validation Scenario |
|---|---|
| HEP-001 | Displays retained scheduled and release-tag executions |
| HEP-002 | Filters executions by execution type |
| HEP-003 | Filters executions by release version |
| HEP-004 | Handles unavailable historical suite metrics |
| HEP-005 | Handles unsupported Node.js flaky metrics |
| HEP-006 | Displays valid archived report links |
| HEP-007 | Handles empty historical execution collections |
| HEP-008 | Handles unavailable historical datasets |
| HEP-009 | Rejects invalid historical datasets and unsafe report URLs |
| HEP-010 | Preserves genuine zero metric values |
| HEP-011 | Historical reporting remains functional when application analytics fails |
| HEP-012 | Official multi-suite reporting remains functional when historical reporting fails |
| HEP-013 | Historical filters support mobile layouts |
| HEP-014 | Historical execution tables support horizontal scrolling |
| HEP-015 | Historical reporting controls support keyboard navigation |
| HEP-016 | Historical controls remain hidden when reporting is unavailable |
| HEP-017 | Historical filters can be reset |
| HEP-018 | Archived report links correspond to the selected test suite |
| HEP-019 | Handles valid unavailable placeholder datasets |
| HEP-020 | Handles malformed historical JSON |
| HEP-021 | Archived report navigation preserves execution identity |
| HEP-022 | Historical charts display a maximum of 30 matching executions |

Parameterized regression scenarios may produce more executed test cases than the number of unique test identifiers.

All historical frontend regression tests use controlled fixture data and must identify their reporting data source.

### Local Execution

```bash
npm run test:historical-execution-views:portal
```

### GitHub Actions Execution

Historical frontend regression tests execute automatically through the QA Dashboard Validation workflow.

For targeted manual validation, select the `historical-execution` test scope.

Historical frontend regression testing does not publish official reporting data or modify persistent historical records.

## Consolidated Historical Reporting Regression Coverage

| Test Category | Test Identifiers | Unique Test IDs |
|---|---|---:|
| Historical dataset generation and validation | HEV-001–HEV-024 | 24 |
| Historical frontend regression | HEP-001–HEP-022 | 22 |
| Historical publication workflow validation | HEW-001–HEW-012 | 12 |
| Historical structural publication validation | HPV-001–HPV-003 | 3 |
| Total | | 61 |

The total represents unique historical reporting test identifiers. Parameterized scenarios and nested tests may increase the actual number of executed test cases.

Existing historical retention, release archive, archive integrity, publication security, deployment ownership, and dashboard regression tests remain applicable.

### Validation Commands

```bash
npm run test:historical-execution-views:all
npm run test:pages-publication
npm run test:publication-security
npm run test:dashboard
npm run validate:syntax
npm run test:unit
```

All applicable regression tests must pass before the historical reporting implementation is accepted.

Platform-specific symbolic link test skips must be reviewed and covered on a compatible CI runner.