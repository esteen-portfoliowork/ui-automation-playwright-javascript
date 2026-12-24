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