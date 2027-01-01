## Notification Eligibility and Dependabot

Slack notifications are restricted to authorized
workflow executions with available credentials.

Notifications are skipped when:

- The workflow is triggered by Dependabot.
- The pull request originates from an external fork.
- Required Slack credentials are unavailable.
- The workflow has been cancelled.

Skipping Slack notifications does not bypass
automated testing, reporting validation,
Quality Gates, or release governance enforcement.

Slack credentials must never be exposed to
unauthorized workflow executions.

## Official Suite Workflow Integration

Each official QA suite generates an individual-test-results.json
artifact containing normalized individual test execution records.

The reusable official QA suite workflow validates:

- Individual result schema version.
- Suite and runner identity.
- Official publication identity.
- Repository, workflow run, run attempt and commit SHA.
- Normalized test result records.
- Consistency with official suite summary metrics.

Individual test results validation must succeed before
artifact security validation and artifact upload.

Ordinary test failures remain eligible for artifact upload
when the reporting evidence is valid.

Missing, corrupted, inconsistent or stale reporting evidence
blocks official suite artifact upload.

The existing suite artifact retention policy remains unchanged.

## Official Publication Workflow Integration

Dedicated test suite result views are generated exclusively
from validated current-attempt official suite artifacts.

The official reporting workflow:

1. Downloads the official execution context and manifest.
2. Downloads current-attempt suite artifacts.
3. Prepares the unified reporting website.
4. Generates the official multi-suite dashboard.
5. Generates the dedicated suite result views dataset.
6. Validates unified publication evidence.
7. Validates frontend and Pages publication requirements.
8. Verifies the staged multi-suite dashboard.
9. Verifies the staged dedicated suite result views.
10. Performs publication security validation.
11. Uploads and deploys the unified GitHub Pages artifact.

### Published Dataset

The dedicated result views dataset is published at:

`data/suite-result-views.json`

### Publication Enforcement

Dataset generation and verification must both succeed
before GitHub Pages artifact upload, deployment and
historical Allure persistence.

Invalid, missing, stale or inconsistent individual
test execution evidence blocks publication.

Ordinary test failures do not prevent publication
when all required reporting evidence is valid.

A blocked deployment preserves the last successfully
published website.

### Dedicated Result View Navigation

- All suite results: `#suite-results`
- End-to-End results: `#suite-end-to-end`
- Reporting Integration results: `#suite-reporting-integration`
- Reporting Portal results: `#suite-reporting-portal`

## Publication Integration Testing

Dedicated suite result views are validated through
filesystem-based integration tests.

Test file:

tests/reporting-integration/suite-result-views-publication.test.js

The integration tests exercise the actual dedicated
suite result views generator using isolated temporary
publication workspaces.

### Validation Coverage

- Current-attempt artifact selection
- Official execution identity reconciliation
- Individual suite summary reconciliation
- Dashboard and detailed report schema validation
- Detailed report evidence validation
- Runner-specific metric reconciliation
- Staged dataset generation
- Read-only staged dataset verification
- Tampered dataset rejection
- Malformed JSON rejection
- Symbolic-link rejection
- Previous-attempt artifact isolation
- Private metadata exclusion
- Cancelled execution rejection
- Existing staged dataset preservation after validation failure

### Workspace Isolation

Each test creates an independent temporary directory.

Tests do not modify actual official reporting artifacts,
historical reporting storage, checked-in website data,
or deployed GitHub Pages content.

Temporary workspaces are automatically removed after
test execution.

### Local Execution

Run:

npm run test:suite-result-views:publication

### CI/CD Execution

Publication integration tests are discovered by the
existing Reporting Integration test runner.

Test IDs: SVGI-001 through SVGI-020.

### Suite Result Views Unit Validation

Test file:

.github/scripts/tests/suite-result-views.test.js

Test coverage:

- Test case ID extraction and normalization
- Approved public metadata projection
- Sensitive metadata exclusion
- Runner-specific status validation
- Individual test result aggregation
- Official publication identity validation
- Suite summary identity reconciliation
- Suite metric and pass rate reconciliation
- Execution status reconciliation
- Detailed report URL and format validation
- Detailed report status and metric reconciliation
- Detailed report timestamp validation
- Reporting schema validation
- Empty evidence rejection
- Cancelled execution rejection
- Staged dataset tamper detection

Test IDs: SRV-001 through SRV-047.

Total unit tests: 47.

Local execution:

npm run test:suite-result-views

These tests are included in the existing centralized
Local Unit Validation process.

## Multi-Suite Reporting Publication Regression Tests

The unified Pages publication validator requires the
centralized multi-suite dashboard and dedicated suite
result views frontend modules and reporting datasets.

The publication validation unit test suite includes
UPV-001 through UPV-032.

Additional multi-suite reporting coverage includes:

- Mandatory frontend module registration.
- Mandatory reporting dataset registration.
- Successful publication with dedicated result views.
- Missing frontend modules.
- Missing reporting datasets.
- Empty reporting files.
- Invalid reporting file types.
- Symbolic link protection.

The regression tests use isolated temporary publication
workspaces and do not modify actual published reports,
official execution artifacts, or historical storage.

Symbolic link tests may be skipped on environments
that do not support symbolic link creation.

Dataset content and official execution consistency
are validated separately by the mandatory staged
dataset verification steps.

### Local Execution

Run the publication validation unit tests:

    node --test .github/scripts/tests/validate-pages-publication.test.js

These tests are also included in the centralized
Local Unit Validation suite.

### Publication Structure Regression Coverage

Dedicated suite result views are protected by the
existing unified Pages publication validator.

Required publication components include:

- assets/js/dashboard/multi-suite-contract.js
- assets/js/dashboard/multi-suite-dashboard.js
- assets/js/dashboard/suite-result-views.js
- data/multi-suite-dashboard.json
- data/suite-result-views.json

UPV-019 through UPV-032 verify mandatory file
registration, file availability, nonempty content,
regular file requirements, and symbolic link safety.

Publication structure validation does not replace
official dataset content verification or publication
security scanning.

All mandatory publication validation steps must
succeed before GitHub Pages deployment.

## Dedicated Suite Result Views Unit Validation

The dedicated suite result views unit test suite
validates the generation and verification of public
individual test result datasets.

Test file:

.github/scripts/tests/suite-result-views.test.js

### Test Coverage

The suite contains SRV-001 through SRV-060.

Coverage includes:

- Test case ID extraction and normalization.
- Multiple approved test case IDs.
- Execution identity validation.
- Public metadata allowlisting.
- Sensitive test evidence exclusion.
- Runner-specific status validation.
- Test duration validation.
- Individual result aggregation.
- Official suite metric reconciliation.
- Flaky and skipped test pass rate calculation.
- Node.js TODO metric preservation.
- Unsupported runner metrics.
- Detailed report URL safety.
- Detailed report evidence consistency.
- Missing and duplicate suite evidence.
- Unsupported dataset schemas.
- Cancelled execution protection.
- Deterministic dataset generation.
- Staged dataset verification.

### Local Execution

    npm run test:suite-result-views

Alternatively:

    node --test .github/scripts/tests/suite-result-views.test.js

The test file is registered in the centralized
Local Unit Validation configuration.

These unit tests are not included in the public
official test case catalog.

## Reporting Portal Regression Validation

Dedicated suite result views are validated using
Playwright browser regression tests.

### Test File

tests/reporting-portal/suite-result-views.spec.js

### Shared Fixture

tests/reporting-portal/fixtures/suite-result-views.js

### Test Coverage

The regression suite contains SVP-001 through SVP-048.

Coverage includes:

- Dedicated End-to-End result views.
- Dedicated Reporting Integration result views.
- Dedicated Reporting Portal result views.
- Individual test failure visibility.
- Suite-specific search and filtering.
- Independent suite filter state.
- Detailed report navigation.
- Official execution identity validation.
- Individual test metric reconciliation.
- Centralized suite summary reconciliation.
- Duplicate result and suite evidence protection.
- Runner-specific status and metric validation.
- Cancelled execution protection.
- Unsupported dataset schema protection.
- Public metadata fallback.
- Safe rendering of untrusted text.
- Unsafe report URL rejection.
- Responsive desktop, tablet and mobile layouts.
- Keyboard accessibility.
- Multiple associated test case IDs.
- Shared refresh functionality.
- Request cancellation and timeout recovery.
- Malformed JSON response handling.
- Unavailable centralized dashboard evidence.
- Recovery after temporary reporting failures.

### Local Execution

    npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/suite-result-views.spec.js

### Official Execution

The regression tests are included in the Reporting
Portal official test suite.

Approved test metadata is maintained in:

.github/config/public-test-catalog.json

Regression tests use controlled fixtures and do not
modify production reporting datasets or historical
reporting storage.

## Deployment Ownership and Publication Protection

Dedicated suite result views are generated and verified
by the authoritative official reporting workflow.

The implementation does not introduce a separate GitHub
Pages deployment workflow.

### Mandatory Publication Protection

Dedicated suite result generation must:

- Follow archive integrity validation.
- Follow centralized multi-suite dashboard generation.
- Precede unified publication evidence validation.
- Generate the dataset inside the Pages staging directory.
- Fail when required official evidence is unavailable.

Dedicated suite result verification must:

- Follow final Pages validation.
- Follow centralized dashboard verification.
- Execute in check mode.
- Preserve the existing staged dataset.
- Precede final publication security validation.
- Precede Pages artifact upload and deployment.

Successful generation and verification are mandatory for:

- Pages artifact upload.
- Publication recovery artifact upload.
- GitHub Pages deployment.
- Historical Allure persistence.

### Deployment Ownership Tests

Test file:

.github/scripts/tests/pages-deployment-ownership.test.js

The PDO and DSV test groups validate deployment ownership,
workflow ordering, mandatory publication conditions,
security enforcement and historical persistence protection.

### Local Validation

    node --test .github/scripts/tests/pages-deployment-ownership.test.js

## Reporting Integration Validation

Dedicated suite result views are validated through
Node.js reporting integration tests.

### Integration Test Files

- tests/reporting-integration/suite-result-views.test.js
- tests/reporting-integration/suite-result-views-publication.test.js

### Result Extraction and Reconciliation

| Test IDs | Coverage |
|---|---|
| SVI-001–004 | Playwright result extraction and normalization |
| SVI-005 | Node.js individual result reconciliation |
| SVI-006 | Nested Node.js suite container exclusion |
| SVI-007 | Skipped, cancelled and TODO status preservation |
| SVI-012 | Inconsistent Node.js metric rejection |
| SVI-013 | Playwright result and metric reconciliation |

### Publication Integration

The SVGI-001–020 test group validates:

- Current-attempt artifact selection.
- Official execution identity.
- Dedicated dataset generation.
- Missing and inconsistent evidence rejection.
- Staged dataset verification.
- Modified dataset rejection.
- Verification without dataset modification.
- Preservation of existing staged data after failed generation.
- Public metadata protection.
- Unsupported schema rejection.
- Cancelled execution rejection.

The originally proposed SVI-008–011 scenarios are
covered by the existing SVGI publication integration
tests and deployment ownership tests.

### Test Isolation

Integration tests use controlled fixtures and temporary
workspaces.

The Node.js reporter integration fixture executes in
an isolated child process.

Temporary test artifacts are removed after execution.

Integration tests do not modify production reporting
datasets, deployed GitHub Pages content or persistent
historical reporting storage.

### Local Execution

```bash
npm run test:suite-result-views:integration
npm run test:suite-result-views:publication
npm run test:suite-result-views:integration:all
```

### Official Execution

The integration tests are discovered automatically by
the Reporting Integration official suite.

Approved public test metadata is maintained in:

.github/config/public-test-catalog.json

The integration tests are not registered in the
centralized local unit test configuration.

## Existing Feature Regression Protection

Dedicated suite result views must not regress existing
reporting functionality.

Regression validation includes:

- Centralized multi-suite dashboard metrics.
- Existing application analytics.
- Detailed report navigation.
- Official execution identity.
- Historical report protection.
- GitHub Pages deployment ownership.
- Publication security.
- Structured Node.js reporting.
- Frontend contract validation.

### Security Regression Coverage

PSC-113–118 validate dedicated result dataset and
normalized artifact security.

### Centralized Dashboard Navigation

MSP-013–016 validate navigation from centralized suite
cards to dedicated suite result views, including
unavailable suite states.

Existing test identifiers are preserved to maintain
consistent reporting and test traceability.

## Native Evidence Reconciliation

Before official publication, normalized individual
test results are independently reconciled against
the original native test reports.

Playwright evidence is reconstructed from native
Playwright JSON results.

Reporting Integration evidence is reconstructed
from structured Node.js test results.

Execution identity, test identifiers, statuses,
durations and normalized fields must match.

The staged dedicated result dataset is subsequently
verified using the dedicated result generator in
check-only mode.

These validation layers prevent inconsistent
individual test evidence from being published.

Publication evidence regression coverage includes
PVE-026 through PVE-033.

## Continuous Integration Validation

Dedicated Suite Result Views are validated through
the existing GitHub Actions workflows.

### Local Unit Validation

The Windows Local Unit Validation workflow executes
the centralized unit test configuration.

Coverage includes individual result normalization,
dataset generation, workflow ownership, publication
evidence validation and publication security.

### Reporting Integration Validation

Reporting Integration tests are automatically
discovered from tests/reporting-integration/.

Coverage includes native result extraction,
metric reconciliation, dataset generation,
publication rejection and staged evidence integrity.

### Dashboard Regression Validation

Dashboard regression tests are executed using
playwright.dashboard.config.js.

The workflow supports the suite-results manual
execution scope for targeted SVP regression tests.

The all scope includes dedicated result views and
existing dashboard regression coverage.

### Official Reporting Execution

Scheduled and release-tag executions include the
Reporting Integration and Reporting Portal suites.

Normalized individual test evidence is validated
before official artifact upload.

Dedicated result datasets must pass mandatory
generation, verification, publication evidence
and security checks before GitHub Pages deployment.

Development validation workflows do not perform
official website publication.

### Targeted Reporting Integration Execution

The Reporting Pipeline Integration workflow supports
the suite-results manual execution scope.

This scope executes:

- tests/reporting-integration/suite-result-views.test.js
- tests/reporting-integration/suite-result-views-publication.test.js

The default concurrency is one test file at a time.

The all scope automatically discovers all top-level
Reporting Integration .test.js files.

Execution evidence includes:

- Structured JSON results
- Raw TAP results
- Execution logs
- GitHub Actions execution summary

Regular Reporting Integration executions do not
publish official QA Reporting Portal datasets or
modify authoritative historical reporting records.

#### Local Execution

npm run test:suite-result-views:integration:all