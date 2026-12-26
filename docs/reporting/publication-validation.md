# Unified Reporting Publication Validation and Failure Handling

## Purpose

Only the official GitHub Pages publication job can publish the QA Reporting
Portal. Publication evidence validity and QA test outcome are separate
decisions: a complete FAILED execution is reportable; incomplete or
inconsistent evidence is not. Publishing QA evidence does not authorize
application deployment and does not override release quality gates.

## Eligibility and suite evidence

Re-evaluate the centralized official reporting policy against the workflow's
event payload and environment. Scheduled and qualifying new stable release
tags are eligible. Pull requests, ordinary branch pushes, and manual runs do
not publish. Require the validated repository, workflow, run number, run ID,
run attempt, ref, and source commit. Artifact names include the current
attempt.

Every publication requires End-to-End Playwright JSON and Allure,
Reporting Integration node:test structured JSON and retained TAP (with
dedicated HTML), and Reporting Portal Playwright JSON and Allure.
Cross-check each native result, suite-result.json, standardized suite report,
common summary, and unified manifest. Allure totals must match the native
logical test count. A report tree copied to the Pages stage is checked
against the final generated source report tree, including its assets.
No fabricated counts, skipped required suite, or interrupted runner is
accepted. Known zero failed tests is valid; missing test counts are not zero.

The legacy dashboard may be explicitly unavailable when no verified
dashboard sources exist. Its unavailable metrics are null, not zero. If
dashboard data is available, it must have the full current official identity
and its available End-to-End counts must match the native End-to-End results.
Never stamp the current identity on old fixtures. QA report status is derived
from the three current suites independently of dashboard availability.

## Structured history

The retention job exports a CI-only copy of the validated
official-history-store.json and the raw archived release JSON files from the
same checkout that generated the trend and release catalog artifacts.
The publication validator checks the store checksum, schema, repository,
current run identity, and suite records. It recomputes trends with the
existing default limit (30) and reconstructs the release catalog. The
latest release catalog in the Pages stage must match the validated source.
Published multi-suite trends, if included in the stage, must also match.
Historical trend and release archive HTML retention continue to use
their existing independent mechanisms; the final Pages assembly validator
must run again if any archived report layout changes.

On a rerun, the latest report refers to the current attempt; structured
history and release records retain the first valid attempt. Do not treat
this documented difference as a stale-data error. Previous Allure
history/archives are not replaced or pruned by this validator.

## Publication decision

| Test outcome | Evidence | Result |
| --- | --- | --- |
| PASSED | Valid | Eligible to publish |
| FAILED (ordinary assertion) | Valid | Eligible to publish; show failures |
| ERROR, cancelled or missing | Invalid | Do not deploy |
| Any | Stale, malformed or inconsistent | Do not deploy |
| Any | Ineligible | Skip publication |

The validator exits nonzero if evidence is invalid. It does not write to
either history branch and does not deploy the website. The publish job uses
normal success conditions on artifact upload and deployment. No validation
or deployment step uses continue-on-error. A diagnostic artifact may still
be uploaded if the job has not been cancelled. A failed validation does not
invoke Pages deployment; the previously deployed website remains in place.
A deployment or post-deployment storage error is a separate failure requiring
investigation; do not claim a new website was deployed unless the deployment
action succeeds.

## Paths and diagnostic metadata

- CI-only: `official-reporting-results/publication-validation.json`
- CI-only: `official-reporting-results/publication-history-snapshot/`
- Public on successful deployment: `data/publication.json`

The public metadata describes the validated identity, evidence status,
test outcome, suite metrics and retained history attempt. It is not a claim
that Pages deployment or application release authorization succeeded.
The CI-only diagnostic includes completed validation stages and the reason
for rejection. Never copy it or the full historical store into Pages.
The published latest report links remain unchanged.

## Troubleshooting

1. Inspect the publication job's failing step and its diagnostic artifact.
   If setup or downloading fails before the validator executes, the
   diagnostic JSON may not exist; use the workflow log.
2. Confirm all artifacts use the current run attempt and that the source
   checkout is the validated commit.
3. For Allure mismatches, validate the report's raw results and
   generation step. Regenerate the report with compatible suite history
   into the suite's source report directory before copying it to Pages.
   Do not bypass the comparison or copy stale output back to the source.
4. For history errors, investigate the retained snapshot, checksum,
   policy, and release archive catalog; do not reset history automatically.
5. Correct the underlying error and allow the next eligible execution to
   publish. An older/superseded run may be blocked by the freshness check.

## Local validation

Run `node --test .github/scripts/tests/validate-publication-evidence.test.js`.
The tests use temporary directories, real report/manifest/history generators,
and synthetic native results. They do not deploy or commit to a history branch.
Also run the repository syntax checks, existing publication governance
tests, and reporting portal Playwright suite. Verify the workflow end-to-end
using an eligible scheduled run in the actual repository.

## Deployment Ownership Regression Validation

The Pages deployment ownership regression suite verifies that the official reporting workflow remains the authoritative owner of GitHub Pages publication.

The regression suite covers:

- Exclusive ownership of GitHub Pages deployment and artifact upload.
- Removal of legacy branch-based deployment mechanisms.
- Shared publication concurrency controls.
- Official execution eligibility enforcement.
- Unified website staging directory validation.
- Mandatory publication evidence validation before artifact upload and deployment.
- Independent evidence validation guards for artifact upload and deployment.
- Prevention of publication validation failure bypass.
- Diagnostic artifact availability following validation failure.
- Non-blocking diagnostic artifact upload.
- Run-attempt-specific diagnostic artifacts with 14-day retention.
- Publication summary availability following validation failure.
- Separation of QA test execution status and publication status.

Test file:

`.github/scripts/tests/pages-deployment-ownership.test.js`

Test identifiers: PDO-001 through PDO-016.

These static workflow regression tests complement the publication evidence validation unit tests and unified Pages publication validation tests. Actual workflow execution is required to verify runtime publication behavior.