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