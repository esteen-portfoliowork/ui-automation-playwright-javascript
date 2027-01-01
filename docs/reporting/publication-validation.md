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

## Regression Validation

Unified publication validation is supported by multiple
regression test suites that verify publication evidence,
deployment ownership, website integrity, and Reporting
Portal behavior.

These tests protect the reporting platform against invalid
publication, inconsistent execution data, missing reports,
and accidental deployment of incomplete reporting evidence.

### Deployment Ownership Regression Validation

Test file:

`.github/scripts/tests/pages-deployment-ownership.test.js`

The deployment ownership regression suite verifies that
the official reporting workflow remains the authoritative
owner of GitHub Pages publication.

| Test ID | Validation Coverage |
|---|---|
| PDO-001 | Exclusive GitHub Pages deployment ownership |
| PDO-002 | Exclusive Pages artifact upload ownership |
| PDO-003 | Legacy branch deployment actions are absent |
| PDO-004 | Legacy dashboard deployment workflow is removed |
| PDO-005 | Shared publication concurrency group |
| PDO-006 | Official publication eligibility guards |
| PDO-007 | Unified website staging directory |
| PDO-008 | Final publication validation order |
| PDO-009 | Unified publication evidence validation order |
| PDO-010 | Pages artifact upload evidence validation guard |
| PDO-011 | Pages deployment evidence validation guard |
| PDO-012 | Prevention of validation failure bypass |
| PDO-013 | Diagnostic upload following validation failure |
| PDO-014 | Non-blocking diagnostic artifact upload |
| PDO-015 | Diagnostic artifact configuration and retention |
| PDO-016 | Publication summary failure handling |

The publication evidence validator is mandatory.

Both Pages artifact upload and GitHub Pages deployment
require successful publication evidence validation.

Diagnostic artifact upload is non-blocking and does not
override the publication validation result.

### Reporting Portal Regression Validation

Test file:

`tests/reporting-portal/detailed-reports.spec.js`

The Reporting Portal regression suite verifies that
published detailed reports are displayed accurately
and safely.

| Test ID | Validation Coverage |
|---|---|
| DRP-001 | Three distinct report links and release execution identity |
| DRP-002 | Missing detailed report catalog |
| DRP-003 | Rejection of unsafe report URLs |
| DRP-004 | Historical report navigation |
| DRP-005 | Unavailable historical reports |
| DRP-006 | Malformed historical report catalogs |
| DRP-007 | Empty historical report catalogs |
| DRP-008 | Unsupported historical catalog schema versions |
| DRP-009 | Independent availability of latest and historical reports |
| DRP-010 | Valid failed test evidence remains visible |
| DRP-011 | Missing test counts are not displayed as zero |

The Reporting Portal must distinguish between failed
test execution and unavailable reporting evidence.

A failed test execution does not automatically make
a report invalid.

Valid reports containing failed tests remain accessible
when all publication validation requirements are satisfied.

Missing or invalid test counts must not be converted
into zero-test results.

Unavailable or malformed report catalogs must be handled
gracefully without exposing invalid report links.

Historical report availability must not prevent valid
latest detailed reports from being displayed.

### Publication Failure Handling

Publication validation failures must prevent deployment
of invalid reporting evidence.

The last successfully deployed website remains unchanged
when publication is blocked before deployment.

| Scenario | Expected Publication Behavior |
|---|---|
| Valid passing test evidence | Publication permitted |
| Valid failed test evidence | Publication permitted |
| Missing required suite results | Publication blocked |
| Malformed reporting evidence | Publication blocked |
| Execution identity mismatch | Publication blocked |
| Stale reporting evidence | Publication blocked |
| Invalid historical evidence | Publication blocked |
| Invalid frontend data contract | Publication blocked |
| Superseded official execution | Publication blocked |
| Diagnostic artifact upload failure | Does not independently block publication |

Publication permission remains subject to all official
execution eligibility and publication policy requirements.

### Publication Validation Diagnostics

The official reporting workflow attempts to upload
publication validation diagnostics after evidence
validation completes.

Diagnostic file:

`official-reporting-results/publication-validation.json`

Artifact naming convention:

`publication-validation-attempt-<run-attempt>`

Artifact retention:

14 days.

The diagnostic artifact is intended to provide
troubleshooting information for publication validation
failures.

The unified publication summary reports:

- Publication evidence validation status.
- Frontend contract validation status.
- Unified Pages validation status.
- Diagnostic artifact availability.
- QA test execution status.
- GitHub Pages deployment status.
- Historical report persistence status.

QA test execution status and publication status are
reported independently.

### Local Regression Validation

Run the publication evidence validation unit tests:

```bash
node --test .github/scripts/tests/validate-publication-evidence.test.js
```

Run the unified Pages publication validation tests:

```bash
node --test .github/scripts/tests/validate-pages-publication.test.js
```

Run the deployment ownership regression tests:

```bash
node --test .github/scripts/tests/pages-deployment-ownership.test.js
```

Run the detailed report portal regression tests:

```bash
npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/detailed-reports.spec.js
```

Run the approved framework unit tests:

```bash
npm run test:unit
```

Run repository syntax validation:

```bash
npm run validate:syntax
```

### Validation Limitations

Static workflow regression tests verify workflow
configuration and deployment protection requirements.

Fixture-based Reporting Portal tests verify expected
frontend behavior using controlled reporting datasets.

Successful local regression validation does not replace
end-to-end verification of the official reporting
workflow and GitHub Pages publication.

Scheduled and release-tag workflow executions are
required to verify actual publication behavior.

## Publication Security Validation

Publication evidence validity does not
automatically authorize public deployment.

A separate security validation step verifies
trusted execution identity, sensitive content,
attachment restrictions, and public asset
integrity.

Valid reporting evidence containing sensitive
information must not be published.

See [Publication Security](publication-security.md).

## Normalized Individual Test Evidence Validation

Official publication evidence validation independently
reconstructs individual test results from the native
test reports.

The reconstructed results are compared against the
individual-test-results.json artifact for each official
test suite:

- End-to-End
- Reporting Integration
- Reporting Portal

### Validation Requirements

The normalized individual evidence must:

- Exist in the current official suite artifact.
- Contain valid JSON.
- Match the current official execution identity.
- Match the expected individual test count.
- Preserve native test identifiers.
- Preserve native test statuses.
- Preserve native test durations.
- Contain only approved normalized evidence fields.

Correct aggregate counts alone are insufficient.
Individual test records must also match native evidence.

### Failure Handling

Missing, malformed, stale or modified individual
evidence causes publication evidence validation to fail.

Mandatory publication guards prevent deployment of
the rejected publication.

The validator does not modify existing website files
or perform a Pages deployment.

### Regression Coverage

| Test ID | Scenario |
|---|---|
| PVE-026 | Valid normalized evidence |
| PVE-027 | Missing normalized artifact |
| PVE-028 | Malformed normalized artifact |
| PVE-029 | Stale execution identity |
| PVE-030 | Incorrect individual test counts |
| PVE-031 | Modified individual test statuses |
| PVE-032 | Modified individual test duration |
| PVE-033 | Unexpected private evidence fields |

## Historical Execution Dataset Validation

### Objective

Historical execution dataset validation ensures that published historical execution and release reporting information is complete, consistent, traceable to validated official execution evidence, and safe for public presentation.

The historical execution dataset must pass generation and verification before publication can proceed.

### Validation Components

| Component | Location |
|---|---|
| Historical dataset generator | `.github/scripts/reporting/generate-historical-execution-views.mjs` |
| Historical frontend contract | `site/assets/js/dashboard/historical-execution-contract.js` |
| Historical frontend renderer | `site/assets/js/dashboard/historical-execution-views.js` |
| Staged historical dataset | `official-reporting-results/pages/data/historical-executions.json` |
| Official reporting workflow | `.github/workflows/official-reporting.yml` |

### Generation Requirements

Historical execution dataset generation must:

- Use validated official historical execution records.
- Include only approved official execution types.
- Support scheduled and release-tag executions.
- Preserve official execution identity.
- Preserve workflow run IDs and run attempts.
- Preserve release version information where applicable.
- Support all approved test suites.
- Represent unavailable metrics explicitly.
- Associate archived detailed reports with the correct execution attempt.
- Reject invalid or inconsistent source evidence.
- Produce a valid historical execution dataset inside the Pages staging directory.

### Staged Dataset File Validation

The staged historical dataset must:

- Exist at the required publication path.
- Be a regular file.
- Contain non-empty file content.
- Not be a symbolic link.
- Contain valid JSON.
- Conform to the historical execution reporting contract.

A valid dataset containing an empty execution collection is permitted when no retained official historical executions are available.

An empty JSON file is not equivalent to a valid empty-state dataset.

### Read-Only Dataset Verification

The staged dataset must be verified using:

```bash
node .github/scripts/reporting/generate-historical-execution-views.mjs --check
```

Verification must:

1. Read the validated historical source evidence.
2. Reconstruct the expected historical execution dataset.
3. Validate execution and archive identity.
4. Compare the expected dataset with the staged dataset.
5. Reject inconsistent or modified publication data.
6. Return a failing exit code when verification fails.
7. Leave the staged dataset unchanged.

Verification must not regenerate or silently repair an invalid staged dataset.

### Workflow Validation Order

| Validation Stage | Required Order |
|---|---|
| Historical archive preparation | Before historical dataset generation |
| Historical archive integrity validation | Before historical dataset generation |
| Historical dataset generation | Before publication evidence validation |
| Frontend contract validation | Before historical dataset verification |
| Unified Pages validation | Before historical dataset verification |
| Historical dataset verification | Before publication security validation |
| Publication security validation | Before Pages artifact upload |

### Unavailable Data Handling

Unavailable historical metrics must not be interpreted as measured zero values.

The historical reporting interface must distinguish between:

- A measured zero value.
- An unavailable metric.
- An unavailable test suite result.
- An empty historical execution collection.
- An unavailable archived detailed report.
- An invalid historical reporting dataset.

Legitimately unavailable metrics do not independently constitute publication validation failures when the dataset remains valid.

### Failure Handling

Historical dataset generation and verification are mandatory publication steps.

Neither step may:

- Ignore command failures.
- Use `continue-on-error: true`.
- Suppress unsuccessful exit codes.
- Introduce conditional publication bypasses.

When either required step fails, protected publication operations must not proceed.

### Validation Diagnostics

The unified publication summary reports:

- Historical execution views generation outcome.
- Historical execution views verification outcome.
- Historical dataset validation status.
- Historical reporting publication status.

The publication security summary also reports historical dataset generation and verification outcomes.

Final publication enforcement requires both outcomes to be successful.

### Regression Test Coverage

Workflow-level historical validation requirements are covered by HEW-001 through HEW-012 in:

```text
.github/scripts/tests/pages-deployment-ownership.test.js
```

Dataset generation, source evidence validation, and read-only verification behavior are additionally covered by:

```text
.github/scripts/tests/historical-execution-views.test.mjs
```

Frontend historical reporting behavior is covered by:

```text
tests/reporting-portal/historical-execution-views.spec.js
```

All applicable regression tests must pass before the implementation is accepted.

### Historical Execution Structural Validation

The unified Pages publication validator includes historical reporting files in its mandatory website file configuration.

The `validateHistoricalExecutionDataset()` function verifies the staged historical dataset before publication.

Structural validation rejects:

- Missing required publication files.
- Empty historical dataset files.
- Symbolic historical dataset files.
- Malformed JSON.
- Unsupported schema versions.
- Invalid availability metadata.
- Invalid historical execution collections.
- Unavailable datasets containing execution records.

Valid empty-state datasets are permitted.

Structural validation does not replace the dedicated historical dataset verification command:

```bash
node .github/scripts/reporting/generate-historical-execution-views.mjs --check
```

Both structural publication validation and dedicated historical dataset verification must complete successfully.

Structural publication regression coverage is maintained through HEV-016 to HEV-024.

### Unified Historical Publication Regression Testing

The unified publication regression suite verifies that historical execution dataset validation is enforced by the complete Pages publication validation process.

| Test ID | Validation Scenario |
|---|---|
| HPV-001 | A valid historical empty-state dataset is accepted. |
| HPV-002 | Missing historical reporting files block publication. |
| HPV-003 | Invalid historical execution datasets block publication. |

Test implementation:

`.github/scripts/tests/validate-pages-publication.test.js`

The shared publication test fixture includes a valid historical execution dataset to ensure existing publication regression tests remain compatible with the historical reporting contract.

Execute all Pages publication regression tests:

```bash
npm run test:pages-publication
```

These tests complement the dedicated historical dataset regression tests HEV-001 through HEV-024 and workflow regression tests HEW-001 through HEW-012.