# GitHub Pages Deployment

## Current workflow architecture

| Workflow | Responsibility |
|---|---|
| playwright-test.yml | Regular CI tests and troubleshooting artifacts; never official Pages publication. |
| dashboard-validation.yml | Independent portal regression validation. |
| reusable-official-suite.yml | Current-attempt detailed reports for each official suite. |
| official-reporting.yml | Eligibility, suite aggregation, durable history, release catalog and publication to Pages. |
| deploy-pages.yml | Legacy regular-CI consumer, intentionally disabled. Do not re-enable it. |

## Setup and deployment

Follow [Automated multi-suite detailed report publishing](multi-suite-allure-publishing.md)
for dependency installation, Pages source configuration, environment protection,
explicit public evidence review, and the QA_PUBLISH_DETAILED_REPORTS repository variable.

Only policy-eligible scheduled and newly created stable release tags can
publish. The publication job copies the full HTML report trees and builds
a report catalog from the same current-attempt manifest and suite artifacts.
Invalid or incomplete evidence leaves the previous site unchanged. Completed,
valid failed tests can be published without authorizing application deployment.

The source snapshot does not produce a complete official legacy dashboard.json.
The official publication job replaces local/fixture dashboard data with explicit
unavailable values, publishes detailed report links and the durable release
archive catalog. Full analytics visualization requires a subsequent official
dashboard-data integration. Never use a regular CI dashboard artifact as a
substitute for an official dataset.

The report URLs are relative to the GitHub Pages project base. Report links
have stable paths to the most recent published execution; historical structured
release archives are separate from detailed HTML historical retention.

## Verification

- The official execution is policy-eligible.
- All three suite HTML report trees exist and match the same run/attempt.
- The unified manifest is ready for reporting validation.
- The release archive catalog is valid and history retention succeeds.
- The Pages artifact is staged, the stale-run check passes and deployment succeeds.
- The portal's Detailed QA Reports section shows the originating execution
  and all three links open correctly.
- No secrets, personal data, synthetic metrics, or application deployment
  authorization are exposed.

For troubleshooting, inspect the report generator, suite artifact, manifest,
history/catalog and publication job in that order.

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
- Frontend contract and publication validation results.
- GitHub Pages deployment status.
- Published dashboard and detailed report links.
- Historical Allure report persistence status.
- Historical publication recovery artifact availability.

### Publication Status

| Status | Description |
|---|---|
| SUCCESS | Website deployment and historical persistence completed successfully. |
| PARTIAL SUCCESS | Website deployment succeeded, but historical persistence did not complete. |
| BLOCKED BY SUPERSESSION CHECK | The superseded execution check prevented deployment. |
| NOT COMPLETED | The current execution did not successfully complete publication. |

Publication success is independent of automated test execution status, quality gate decisions, and release governance authorization.

Published report links are displayed only after successful GitHub Pages deployment.

Historical publication recovery artifacts are retained for 14 days when successfully uploaded and support manual recovery if post-deployment historical persistence fails.

Executions that are ineligible for publication retain their eligibility summary without running the publication job.

## Authoritative GitHub Pages Deployment

The Official Reporting Execution workflow (`.github/workflows/official-reporting.yml`) is the sole authoritative GitHub Pages deployment workflow.

The `publish-official-reports` job is responsible for preparing, validating, and deploying the complete QA Reporting Portal.

Independent dashboard and Allure deployment mechanisms are no longer supported.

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
- Validated dashboard dataset or explicit unavailable-state dataset.
- Release archive catalog.
- Latest End-to-End Allure report.
- Latest Reporting Integration HTML report.
- Latest Reporting Portal Allure report.
- Retained historical detailed reports.
- Historical report navigation.

Only the complete unified website artifact is deployed.

## Publication Validation

Before deployment, the official publication workflow validates:

- Official execution eligibility.
- Publication identity and workflow attempt.
- Required website files.
- Frontend dashboard contract.
- Detailed report availability.
- Stable report URLs.
- Historical archive catalog.
- Historical archive content integrity.
- Retention limits.
- Superseded execution protection.

Incomplete or invalid publication artifacts are rejected.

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

A failed publication validation prevents deployment of an incomplete website.

A failed historical storage update after successful Pages deployment is treated as a reporting infrastructure failure.

Historical publication recovery artifacts may be used to reconcile missing persistent archive evidence before subsequent publication.

## Local Validation

Run the unified publication and deployment ownership tests:

`npm run test:pages-publication`

Run the existing framework unit tests, frontend contract validation, and Reporting Portal regression tests before merging deployment-related changes.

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

The official GitHub Pages deployment requires
successful publication evidence validation,
website structure validation, and publication
security validation.

Security validation is performed before the
Pages artifact is uploaded.

Untrusted executions and reports containing
prohibited sensitive information are rejected.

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