# GitHub Pages Deployment

## Current Workflow Architecture

| Workflow | Responsibility |
|---|---|
| playwright-test.yml | Regular CI tests and troubleshooting artifacts; never official Pages publication. |
| dashboard-validation.yml | Independent Reporting Portal regression validation, including centralized dashboard and dedicated suite result views. |
| reusable-official-suite.yml | Current-attempt suite execution, detailed report generation, individual test result normalization, evidence validation and artifact security. |
| official-reporting.yml | Official execution eligibility, suite aggregation, durable history, release catalog, centralized dashboard generation, dedicated suite result views, publication validation and GitHub Pages deployment. |

The Official Reporting Execution workflow is the sole
authoritative GitHub Pages deployment workflow.

Legacy dashboard and Allure deployment workflows must
not be reintroduced.

## Setup and deployment

Follow [Automated multi-suite detailed report publishing](multi-suite-allure-publishing.md)
for dependency installation, Pages source configuration, environment protection,
explicit public evidence review, and the QA_PUBLISH_DETAILED_REPORTS repository variable.

Only policy-eligible scheduled and newly created stable release tags can
publish. The publication job copies the full HTML report trees and builds
a report catalog from the same current-attempt manifest and suite artifacts.
Invalid or incomplete evidence leaves the previous site unchanged. Completed,
valid failed tests can be published without authorizing application deployment.

The source snapshot does not produce a complete official
legacy `dashboard.json`.

The official publication job replaces local or fixture
legacy dashboard data with explicit unavailable values
when authoritative analytics evidence is unavailable.

The official publication also generates:

- Centralized multi-suite dashboard.
- Dedicated End-to-End test result view.
- Dedicated Reporting Integration test result view.
- Dedicated Reporting Portal test result view.
- Detailed report catalog.
- Durable release archive catalog.
- Historical detailed report navigation.

The centralized dashboard and dedicated suite result views
are generated from validated official execution evidence.

All published suite summaries, individual test results
and detailed reports must originate from the same official
execution identity and workflow attempt.

Regular CI artifacts, local fixtures and synthetic metrics
must never substitute for authoritative official datasets.
The official publication job replaces local/fixture dashboard data with explicit
unavailable values, publishes detailed report links and the durable release
archive catalog. Full analytics visualization requires a subsequent official
dashboard-data integration. Never use a regular CI dashboard artifact as a
substitute for an official dataset.

The report URLs are relative to the GitHub Pages project base. Report links
have stable paths to the most recent published execution; historical structured
release archives are separate from detailed HTML historical retention.

## Verification

Before considering an official publication successful,
verify the following:

### Official Execution

- The official execution is policy-eligible.
- The source repository and commit revision are trusted.
- The workflow run ID and attempt are consistent.
- All three required official suites provide valid evidence.
- The unified manifest is ready for reporting validation.

### Individual Test Result Evidence

- Each required suite produces normalized individual test results.
- Individual test result evidence matches the official execution identity.
- Individual test counts reconcile with official suite metrics.
- Unsupported runner statuses are rejected.
- Unapproved private test metadata is excluded.
- Individual result validation succeeds before suite artifact upload.

### Dashboard and Dedicated Result Views

- The centralized multi-suite dashboard is generated successfully.
- All three dedicated suite result views are generated successfully.
- Dedicated result views match official suite summaries.
- Individual test statuses and durations are displayed correctly.
- Suite-specific status, module and search filters operate correctly.
- Multiple associated test case IDs do not duplicate execution counts.
- Detailed report links reference the correct suite.
- Missing or inconsistent evidence is handled safely.

### Publication Validation

- All three suite HTML report trees exist.
- All report trees match the same official run and attempt.
- The release archive catalog is valid.
- Historical archive integrity validation succeeds.
- Required website files are present.
- Frontend contract validation succeeds.
- Centralized dashboard verification succeeds.
- Dedicated suite result views verification succeeds.
- Publication security validation succeeds.
- The superseded execution check passes.

### Deployment

- The complete Pages artifact is uploaded successfully.
- GitHub Pages deployment succeeds.
- Historical Allure persistence succeeds.
- Published dashboard and detailed report links open correctly.
- No secrets, personal data, synthetic metrics or application
  deployment authorization are exposed.

For troubleshooting, inspect the following components in order:

1. Official suite execution.
2. Individual test result normalization.
3. Individual result evidence validation.
4. Suite artifact security.
5. Unified execution manifest.
6. Historical archive and release catalog.
7. Centralized dashboard generation.
8. Dedicated suite result views generation.
9. Publication evidence validation.
10. Staged dataset verification.
11. Publication security validation.
12. GitHub Pages deployment.
13. Historical persistence.

## Historical Detailed Report Publication

The official GitHub Pages publication includes:

- Latest End-to-End Allure report.
- Latest Reporting Integration HTML report.
- Latest Reporting Portal Allure report.
- Retained historical detailed reports.
- Historical report navigation page.

Historical reports are available at:

reports/history/index.html

The official publication job restores the persistent
historical archive, applies retention limits, and
includes the retained reports in the Pages artifact.

Persistent historical storage is updated after
successful deployment.

The qa-allure-history branch must exist and permit
authorized GitHub Actions updates.

## Unified Publication Summary

The Official Reporting Execution workflow generates a unified publication summary for each eligible publication job that reaches the summary step.

The summary includes:

- Official execution identity and source revision.
- Scheduled or release-tag execution classification.
- Publication eligibility and policy status.
- Website and historical report preparation results.
- Centralized multi-suite dashboard generation outcome.
- Centralized multi-suite dashboard verification outcome.
- Dedicated suite result views generation outcome.
- Dedicated suite result views verification outcome.
- Frontend contract validation results.
- Publication evidence validation results.
- Historical archive integrity validation results.
- Publication security validation results.
- Superseded execution protection outcome.
- GitHub Pages deployment status.
- Published centralized dashboard link.
- Published dedicated suite result view links.
- Published detailed report links.
- Historical Allure report persistence status.
- Historical publication recovery artifact availability.

### Publication Status

| Status | Description |
|---|---|
| SUCCESS | Website deployment and historical persistence completed successfully. |
| PARTIAL SUCCESS | Website deployment succeeded, but historical persistence did not complete. |
| BLOCKED BY MULTI-SUITE DASHBOARD GENERATION | Centralized dashboard generation failed. |
| BLOCKED BY MULTI-SUITE DASHBOARD VERIFICATION | Centralized dashboard verification failed. |
| BLOCKED BY SUITE RESULT VIEWS GENERATION | Dedicated suite result views generation failed. |
| BLOCKED BY SUITE RESULT VIEWS VERIFICATION | Staged dedicated suite result views failed verification. |
| BLOCKED BY EVIDENCE VALIDATION | Required official publication evidence failed validation. |
| BLOCKED BY SECURITY VALIDATION | Publication security validation rejected the staged website. |
| BLOCKED BY SUPERSESSION CHECK | The superseded execution check prevented deployment. |
| NOT COMPLETED | The current execution did not successfully complete publication. |

Publication success is independent of automated test execution status, quality gate decisions, and release governance authorization.

Published report links are displayed only after successful GitHub Pages deployment.

Historical publication recovery artifacts are retained for 14 days when successfully uploaded and support manual recovery if post-deployment historical persistence fails.

Executions that are ineligible for publication retain their eligibility summary without running the publication job.

## Authoritative GitHub Pages Deployment

The Official Reporting Execution workflow
(`.github/workflows/official-reporting.yml`) is the sole
authoritative GitHub Pages deployment workflow.

The `publish-official-reports` job is responsible for
preparing, validating and deploying the complete
QA Reporting Portal.

The authoritative publication includes:

- Centralized multi-suite dashboard.
- Dedicated End-to-End result view.
- Dedicated Reporting Integration result view.
- Dedicated Reporting Portal result view.
- Latest detailed test reports.
- Release archive catalog.
- Retained historical detailed reports.

Dedicated suite result views are published through the
existing authoritative deployment job.

The implementation does not introduce:

- A separate GitHub Pages deployment workflow.
- A separate Pages artifact upload action.
- An independent dashboard deployment mechanism.
- An independent Allure deployment mechanism.
- A separate deployment branch.

The repository must retain exactly one authoritative
GitHub Pages artifact upload action and one GitHub Pages
deployment action.

Independent dashboard and Allure deployment mechanisms
are no longer supported.

## Publication Eligibility

GitHub Pages publication is restricted to eligible official executions:

- Scheduled reporting executions.
- Stable release-tag reporting executions.

Pull request, regular push, and manual validation executions may generate reporting artifacts but cannot deploy the official QA Reporting Portal.

Completed executions containing failed tests may be published when all required reporting evidence is complete and valid.

## Unified Publication Artifact

The complete website is assembled under:

`official-reporting-results/pages/`

The publication artifact contains:

- QA Reporting Portal frontend.
- Validated legacy dashboard dataset or explicit unavailable-state dataset.
- Centralized multi-suite dashboard dataset.
- Dedicated suite result views dataset.
- Detailed report catalog.
- Release archive catalog.
- Latest End-to-End Allure report.
- Latest Reporting Integration HTML report.
- Latest Reporting Portal Allure report.
- Retained historical detailed reports.
- Historical report navigation.

### Required Dashboard Publication Files

The staged website must include the following files:

| File | Responsibility |
|---|---|
| data/dashboard.json | Legacy dashboard analytics or explicit unavailable state. |
| data/multi-suite-dashboard.json | Official centralized suite summaries. |
| data/suite-result-views.json | Official individual test result views. |
| data/detailed-reports.json | Validated detailed report catalog. |
| data/release-archives.json | Durable release archive catalog. |
| assets/js/dashboard/multi-suite-contract.js | Centralized dashboard data contract. |
| assets/js/dashboard/multi-suite-dashboard.js | Centralized dashboard rendering. |
| assets/js/dashboard/suite-result-views.js | Dedicated result rendering and filtering. |

Required publication files must exist, contain data and
be regular files.

Symbolic links and unsafe publication entries are prohibited.

Only the complete validated unified website artifact
is deployed.

## Publication Validation

Before deployment, the official publication workflow validates:

- Official execution eligibility.
- Trusted repository and source workflow identity.
- Publication identity and workflow attempt.
- Required official suite evidence.
- Individual test result evidence.
- Supported runner and test status values.
- Reconciliation between individual results and suite metrics.
- Approved public test metadata.
- Required website files.
- Frontend dashboard contract.
- Centralized multi-suite dashboard dataset.
- Dedicated suite result views dataset.
- Detailed report availability.
- Stable report URLs.
- Historical archive catalog.
- Historical archive content integrity.
- Retention limits.
- Publication security.
- Superseded execution protection.

### Mandatory Dataset Verification

The centralized dashboard and dedicated suite result views
must be independently verified after generation.

Dedicated suite result views verification uses:

    node .github/scripts/reporting/generate-suite-result-views.js --check

Verification must compare the existing staged dataset
against authoritative official execution evidence.

Verification must not silently regenerate or replace
modified staged data.

Incomplete, stale, inconsistent or invalid publication
artifacts are rejected.

## Deployment Concurrency

The Pages deployment job uses the shared `qa-reporting-pages` concurrency group with cancellation of active deployments disabled.

Official reporting executions are independently controlled through the official reporting concurrency group.

GitHub Actions concurrency does not guarantee FIFO processing of pending executions.

## Persistent Reporting Storage

Structured historical metrics are stored in the `qa-reporting-history` branch.

Historical detailed reports are stored in the `qa-allure-history` branch.

These branches are persistent reporting storage mechanisms and are not independent GitHub Pages deployment sources.

## GitHub Pages Configuration

The repository Pages source must be configured as GitHub Actions.

The `github-pages` deployment environment must permit authorized official scheduled and release-tag executions.

Publication is controlled by the `QA_PUBLISH_DETAILED_REPORTS` repository variable.

## Legacy Deployment Retirement

The independent `deploy-pages.yml` workflow has been retired.

Legacy Allure deployment actions and direct deployment branch publishing must not be reintroduced.

Existing legacy reports must be reviewed and preserved before deleting an obsolete deployment branch.

## Failure and Recovery

A failed publication validation prevents deployment
of an incomplete website.

The following failures must prevent the corresponding
protected publication operations:

- Missing individual test result evidence.
- Invalid individual result structure.
- Inconsistent execution identity.
- Unsupported runner or test status.
- Individual result count mismatch.
- Centralized dashboard generation failure.
- Dedicated suite result views generation failure.
- Centralized dashboard verification failure.
- Dedicated suite result views verification failure.
- Missing required website files.
- Publication evidence validation failure.
- Historical archive integrity validation failure.
- Publication security validation failure.
- Superseded execution detection.

When deployment is blocked, the previously published
website remains available.

A completed test execution containing ordinary test
failures may still be published when all required
reporting evidence is complete, consistent and secure.

A failed historical storage update after successful
Pages deployment is treated as a reporting infrastructure
failure.

Historical publication recovery artifacts may be used
to reconcile missing persistent archive evidence before
subsequent publication.

Post-deployment historical persistence failure does not
automatically roll back the deployed website.

Publication success does not authorize application
deployment or override release governance decisions.

## Local Validation

Run the following validation commands before merging
deployment-related changes.

### Deployment Ownership

```bash
node --test .github/scripts/tests/pages-deployment-ownership.test.js
```

### Individual Result Workflow Validation

```bash
node --test .github/scripts/tests/individual-results-workflow.test.js
```

### Individual Test Result Validation

```bash
node --test .github/scripts/tests/individual-test-results.test.js
```

### Dedicated Suite Result Views

```bash
node --test .github/scripts/tests/suite-result-views.test.js
```

### Publication Structure Validation

```bash
node --test .github/scripts/tests/validate-pages-publication.test.js
```

### Publication Evidence Validation

```bash
node --test .github/scripts/tests/validate-publication-evidence.test.js
```

### Publication Security Validation

```bash
node --test .github/scripts/tests/publication-security.test.js
```

### Dedicated Suite Publication Integration

```bash
node --test tests/reporting-integration/suite-result-views-publication.test.js
```

### Reporting Portal Regression

```bash
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/suite-result-views.spec.js
```

### Repository Validation

```bash
npm run validate:syntax
npm run validate:frontend-contract
npm run test:unit
```

All applicable validation suites must complete successfully
before deployment-related changes are merged.

Platform-specific test skips must be reviewed and documented.

## Unified Publication Validation

Before a GitHub Pages deployment is permitted,
the official publication pipeline validates:

- Official execution eligibility
- Source workflow identity
- Required suite results
- Standardized reporting datasets
- Allure and HTML report integrity
- Historical reporting records
- Release archive metadata
- Complete Pages staging content

A completed execution containing failed tests
may still be published when all reporting
evidence is valid.

Invalid publication evidence prevents deployment
and preserves the previously published website.

For the complete validation and failure handling
contract, see:

[Unified Publication Validation](publication-validation.md)

## Publication Security

The official GitHub Pages deployment requires successful
publication evidence validation, website structure validation,
dashboard verification and publication security validation.

Individual test result evidence is validated before
reusable official suite artifacts are uploaded.

The dedicated suite result views dataset must contain
only approved public test metadata and normalized
execution results.

Public test metadata is resolved from:

`.github/config/public-test-catalog.json`

Unapproved test metadata is represented using generic
public-safe descriptions.

The dedicated result dataset must not expose:

- Raw test error messages.
- Raw stack traces.
- Private test titles.
- Private source file paths.
- Credentials or authentication tokens.
- Environment secrets.
- Personal or client-sensitive information.
- Unapproved test attachments.

Final publication security validation is performed after
centralized dashboard and dedicated suite result views
verification and before Pages artifact upload.

The dedicated suite result views dataset is subject to
the same publication security inspection as other
public website files.

Untrusted executions and reports containing prohibited
sensitive information are rejected.

See [Publication Security](publication-security.md).

## Multi-Suite Dashboard Publication

The multi-suite dashboard dataset is generated
after official report site preparation.

The dataset is verified against the official
manifest before publication security validation
and GitHub Pages artifact upload.

Scheduled execution version information is resolved
from stable release tags reachable from the verified
source commit.

Missing or inconsistent required suite evidence
prevents deployment and preserves the previously
published website.

## Dedicated Suite Result Views Publication

Dedicated suite result views provide independent test-level
execution visibility for the three required official suites:

| Suite | Runner | Detailed Report |
|---|---|---|
| End-to-End | Playwright | Allure |
| Reporting Integration | Node.js Test Runner | HTML |
| Reporting Portal | Playwright | Allure |

The dedicated result views complement the centralized
multi-suite dashboard by providing individual test results,
suite-specific filtering and failure review.

### Individual Result Evidence

Each reusable official suite produces:

`individual-test-results.json`

The normalized individual result evidence is stored
within the corresponding current-attempt suite artifact.

Before artifact upload, individual result validation
checks:

- Official execution identity.
- Suite identity.
- Supported runner.
- Supported test statuses.
- Normalized test result structure.
- Individual test count reconciliation.
- Duration availability and validity.

Ordinary failed tests remain valid reporting evidence
when all required validation checks succeed.

### Dataset Generation

The authoritative publication workflow generates the
dedicated suite result views using:

    node .github/scripts/reporting/generate-suite-result-views.js

The generated dataset is stored at:

`official-reporting-results/pages/data/suite-result-views.json`

Dataset generation uses:

- Verified official execution context.
- Current-attempt individual suite result artifacts.
- Centralized multi-suite dashboard dataset.
- Validated detailed report catalog.
- Approved public test metadata catalog.

The dataset must represent the same official execution
identity as the centralized dashboard and detailed reports.

### Dataset Verification

The staged dataset is independently verified using:

    node .github/scripts/reporting/generate-suite-result-views.js --check

Verification compares the existing staged dataset
against the expected authoritative dataset.

Verification rejects missing, modified, stale or
inconsistent dedicated result evidence.

Verification does not regenerate the staged dataset.

### Publication Workflow Ordering

Dedicated suite result generation must follow:

- Historical archive integrity validation.
- Centralized multi-suite dashboard generation.

Dedicated suite result generation must precede:

- Unified publication evidence validation.
- Final Pages validation.
- Publication security validation.

Dedicated suite result verification must follow:

- Final Pages validation.
- Centralized multi-suite dashboard verification.

Dedicated suite result verification must precede:

- Publication security validation.
- Pages artifact upload.
- Publication recovery artifact upload.
- GitHub Pages deployment.
- Historical Allure persistence.

### Mandatory Publication Conditions

Successful dedicated suite result generation and
verification are mandatory for:

- Pages artifact upload.
- Publication recovery artifact upload.
- GitHub Pages deployment.
- Historical Allure persistence.

The authoritative workflow must retain the following
mandatory step outcomes:

- generate_suite_result_views: success
- verify_suite_result_views: success

Neither step may suppress command failures or bypass
mandatory validation.

### Published Navigation

The dedicated result views are accessible through
stable QA Reporting Portal anchors:

| View | Anchor |
|---|---|
| Dedicated Suite Results | #suite-results |
| End-to-End Results | #suite-end-to-end |
| Reporting Integration Results | #suite-reporting-integration |
| Reporting Portal Results | #suite-reporting-portal |

Each suite view provides:

- Official suite execution status.
- Suite-specific execution metrics.
- Individual test case identifiers.
- Approved public test titles.
- Module classification.
- Individual test execution status.
- Test duration when available.
- Failure classification.
- Suite-specific status filtering.
- Suite-specific module filtering.
- Test search.
- Detailed report navigation.

### Deployment Ownership Protection

Dedicated suite result views are published through
the existing authoritative GitHub Pages deployment.

No additional Pages deployment workflow or Pages
artifact upload action is introduced.

Deployment ownership regression tests validate:

- Dataset generation command.
- Dataset verification command.
- Mandatory workflow step ordering.
- Validation failure enforcement.
- Artifact upload protection.
- Deployment protection.
- Superseded execution protection.
- Historical persistence protection.
- Publication summary diagnostics.

The deployment ownership test file is:

`.github/scripts/tests/pages-deployment-ownership.test.js`

### Related Documentation

- [Dedicated Suite Result Views](suite-result-views.md)
- [Unified Publication Validation](publication-validation.md)
- [Publication Security](publication-security.md)
- [Automated Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md)