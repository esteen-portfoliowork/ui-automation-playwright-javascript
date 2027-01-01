# GitHub Pages Deployment

> Release target: v0.8.0

## 1. Authoritative workflow architecture

| Workflow | Responsibility |
|---|---|
| playwright-test.yml | Regular CI tests and troubleshooting artifacts; never official Pages publication |
| local-unit-validation.yml | Approved Windows unit validation |
| Reporting Pipeline Integration workflow | Independent reporting pipeline integration validation |
| dashboard-validation.yml | Reporting Portal browser regression validation |
| reusable-official-suite.yml | Current-attempt suite execution, detailed report generation, normalized individual evidence, validation and artifact security |
| official-reporting.yml | Trusted eligibility, suite aggregation, durable history, release catalogs, unified website generation, validation and Pages deployment |

The sole authoritative publication owner is `.github/workflows/official-reporting.yml`, job `publish-official-reports`. Exactly one authoritative Pages artifact upload and Pages deployment action must remain. Dedicated views do not introduce a separate Pages deployment, standalone dashboard deployment or publishing branch.

The legacy independent `deploy-pages.yml` and direct Allure deployment mechanisms are retired. Do not reintroduce them. Review and preserve any necessary legacy reports before deleting obsolete deployment branches.

## 2. Setup and publication eligibility

Follow [Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md) for dependencies, Pages source setup, environment protection, opt-in and public evidence review.

- Configure the Pages source as GitHub Actions.
- Configure the `github-pages` deployment environment to permit authorized scheduled and stable release-tag executions.
- Review the `QA_PUBLISH_DETAILED_REPORTS` repository variable and enable detailed publication only after review.
- Verify repository access controls, trusted main and release tag rules, least-privilege workflow permissions, and history branch protections.

Only trusted, policy-eligible scheduled and newly created stable release-tag executions can publish. Stable release tags require verified source identity and main-branch ancestry. Pull requests, ordinary pushes, manual validation and untrusted executions may create normal validation artifacts but cannot deploy the official site.

Valid completed ordinary failed tests remain publishable when all reporting evidence is complete, consistent and public-safe. Application release decisions are independent of website publication.

## 3. Official suite artifacts

The three required suites run independently from the same verified source revision.

| Suite ID | Runner | Detailed report |
|---|---|---|
| end-to-end | Playwright | Allure |
| reporting-integration | Node.js node:test | HTML |
| reporting-portal | Playwright | Allure |

Each reusable suite produces standardized summaries, detailed reports and normalized `individual-test-results.json`. Individual validation checks schema, suite, runner, full publication identity, statuses, durations and count reconciliation before artifact security validation and upload.

The existing artifacts are associated with the workflow attempt:

```text
official-reporting-results/downloaded-suites/
  official-suite-end-to-end-attempt-<attempt>/
  official-suite-reporting-integration-attempt-<attempt>/
  official-suite-reporting-portal-attempt-<attempt>/
```

Missing, malformed, stale, conflicting, cancelled or insecure execution evidence must not reach protected publication. Cross-run evidence and local fixtures cannot substitute for actual official artifacts.

## 4. Unified publication artifact

The fresh website is assembled under `official-reporting-results/pages/`. It contains the portal frontend, validated datasets, three latest detailed HTML report trees, release archive catalog, retained historical detailed reports and historical navigation.

### Required Reporting Files

| File relative to staging root | Responsibility |
|---|---|
| `data/dashboard.json` | Verified application analytics or explicit unavailable data |
| `data/multi-suite-dashboard.json` | Official overall and independent suite summaries |
| `data/suite-result-views.json` | Public individual test result views |
| `data/detailed-reports.json` | Validated latest detailed report catalog |
| `data/release-archives.json` | Durable release archive catalog |
| `data/historical-executions.json` | Retained historical execution and release reporting views |
| `assets/js/dashboard/multi-suite-contract.js` | Centralized dashboard contract |
| `assets/js/dashboard/multi-suite-dashboard.js` | Centralized dashboard renderer |
| `assets/js/dashboard/suite-result-views.js` | Dedicated result rendering and filtering |
| `assets/js/dashboard/historical-execution-contract.js` | Historical execution dataset contract |
| `assets/js/dashboard/historical-execution-views.js` | Historical execution filtering, visualization and navigation |

Required files must exist, be nonempty regular files and satisfy their respective validation contracts. Symbolic links, unsafe filesystem entries and prohibited content are rejected.

The centralized generator populates verified base End-to-End metrics where appropriate. Richer application analytics require authoritative current-execution sources; unavailable quality, risk and historical metrics remain unavailable. Neither framework regression metrics nor fixture data may be used to fabricate application analytics.

## 5. Dedicated suite result generation and verification

The generator reads the verified execution context, current-attempt normalized individual artifacts, staged centralized dashboard and detailed report catalog, plus the reviewed public catalog:

```text
.github/config/public-test-catalog.json
```

Generation and independent read-only verification:

```bash
node .github/scripts/reporting/generate-suite-result-views.js
node .github/scripts/reporting/generate-suite-result-views.js --check
```

The generator CLI requires official GitHub Actions identity. Check mode reconstructs expected results and compares against the existing staged dataset; it must not silently replace a tampered file.

Only approved public test metadata, normalized statuses, durations and safe failure classifications are projected. Unapproved metadata is replaced with generic descriptions, while actual counts remain accurate. Raw errors, stack traces, private source paths, credentials and unapproved attachments are prohibited from the public projection.

## 6. Mandatory Publication Workflow Ordering

The official publication job requires the following protected sequence:

1. Verify trusted eligibility, source revision, and current-attempt execution context and manifest.
2. Download official suite artifacts and the validated publication history snapshot.
3. Prepare a fresh Pages staging directory, including current detailed reports and release archives.
4. Restore retained historical detailed report archives.
5. Build historical report navigation and validate historical archive integrity.
6. Generate the centralized multi-suite dashboard and verified application projection.
7. Generate dedicated suite result views (`generate_suite_result_views`).
8. Generate historical execution views (`generate_historical_execution_views`).
9. Validate unified publication evidence, including independent native individual test evidence reconciliation.
10. Validate the frontend reporting contract.
11. Validate the unified Pages staging directory.
12. Verify the staged centralized dashboard and application projection in check mode.
13. Verify the staged dedicated suite result views (`verify_suite_result_views`).
14. Verify the staged historical execution views (`verify_historical_execution_views`).
15. Perform final publication security inspection.
16. Complete remaining staged site inspection and Pages configuration.
17. Upload the unified GitHub Pages artifact.
18. Validate superseded execution protection.
19. Upload authorized historical publication recovery evidence.
20. Deploy the unified website.
21. Persist authorized historical Allure evidence after successful deployment.
22. Generate unified publication and publication security summaries.
23. Enforce final publication status.

The precise workflow syntax and job dependencies remain authoritative.

Successful centralized dashboard, dedicated suite result views, and historical execution views generation and verification are mandatory prerequisites for protected Pages upload, recovery upload, deployment, and historical Allure persistence.

Existing evidence validation, archive integrity validation, publication security validation, supersession protection, and deployment success requirements remain applicable.

Mandatory validation failures must not be suppressed using continue-on-error or bypassed through weakened publication guards.

Unified evidence validation, structural validation, dataset verification, security validation, and supersession protection have different responsibilities. None substitutes for another.

See [Unified Publication Validation](publication-validation.md) and [Historical Execution and Release Reporting Views](historical-execution-views.md).

## 7. Concurrency and persistence

The Pages job uses the shared `qa-reporting-pages` concurrency group with active deployment cancellation disabled. Official executions are independently controlled by the official workflow concurrency policy. GitHub Actions concurrency does not guarantee FIFO ordering of pending executions; retain supersession checks.

Structured historical metrics and release records persist on `qa-reporting-history`. Historical detailed reports and suite-specific Allure history persist on `qa-allure-history`. These branches are data stores, not deployment sources. The workflow must have appropriately restricted permissions to update them.

The latest HTML report trees are published with retained historical reports and a historical navigation page. Archive retention and integrity checks preserve immutable retained evidence while allowing authorized pruning.

## 8. Published navigation

Report links are project-relative and identify the current successful publication.

| Destination | Path or anchor |
|---|---|
| Dedicated suite view section | #suite-results |
| End-to-End results | #suite-end-to-end |
| Reporting Integration results | #suite-reporting-integration |
| Reporting Portal results | #suite-reporting-portal |
| End-to-End detailed report | reports/end-to-end/index.html |
| Reporting Integration detailed report | reports/reporting-integration/index.html |
| Reporting Portal detailed report | reports/reporting-portal/index.html |
| Historical detailed reports | reports/history/index.html |
| Historical execution and release views | #history |
| Release archive selection | #release-archives |
| Historical suite detailed report | reports/history/run-<runId>-attempt-<runAttempt>/<suiteId>/index.html |

Each dedicated view provides official metrics, approved test identifiers and titles, status, duration, module, failure classification, suite-specific filtering and detailed navigation. A link must not point to unrelated evidence.

## 9. Failure and recovery

If a required identity, suite, normalized evidence, archive, dataset, frontend, security or supersession check fails before deployment, publication is blocked and the last successfully published website remains available. Ordinary failed tests are not by themselves a publication validation failure.

A historical persistence failure *after* successful deployment is a distinct reporting infrastructure failure. It does not automatically roll back the deployed website. Authorized recovery artifacts may support reconciliation before subsequent publication. The configured recovery retention is 14 days when the recovery upload succeeds.

Publication success does not override Quality Gates, Release Governance or application release restrictions.

## 10. Workflow publication summary

The eligible publication job's summary should identify source revision, official execution type, eligibility, website/archives preparation, centralized dashboard and dedicated result generation/verification, evidence and frontend validation, archive integrity, security, supersession outcome, Pages deployment and post-deployment history persistence.

| Diagnostic state | Meaning |
|---|---|
| SUCCESS | Website deployed and historical persistence completed |
| PARTIAL SUCCESS | Website deployed but historical persistence did not complete |
| BLOCKED BY MULTI-SUITE DASHBOARD GENERATION | Centralized generation failed |
| BLOCKED BY MULTI-SUITE DASHBOARD VERIFICATION | Centralized staged verification failed |
| BLOCKED BY SUITE RESULT VIEWS GENERATION | Dedicated generation failed |
| BLOCKED BY SUITE RESULT VIEWS VERIFICATION | Dedicated staged verification failed |
| BLOCKED BY EVIDENCE VALIDATION | Required evidence failed validation |
| BLOCKED BY SECURITY VALIDATION | Security inspection rejected the site |
| BLOCKED BY SUPERSESSION CHECK | Supersession protection prevented deployment |
| NOT COMPLETED | Publication did not complete |
| BLOCKED BY HISTORICAL EXECUTION VIEWS GENERATION | Historical dataset generation failed |
| BLOCKED BY HISTORICAL EXECUTION VIEWS VERIFICATION | Staged historical dataset verification failed |

These states describe reporting publication, not test execution outcomes. Actual workflow labels should match its implemented summary. Publish current report links only after successful Pages deployment. Ineligible executions retain the eligibility summary without running the protected publication job.

## 11. Local validation

Run from the repository root:

```powershell
npm ci
npx playwright install chromium
node --test .github/scripts/tests/pages-deployment-ownership.test.js
node --test .github/scripts/tests/individual-results-workflow.test.js
node --test .github/scripts/tests/individual-test-results.test.js
node --test .github/scripts/tests/suite-result-views.test.js
node --test .github/scripts/tests/validate-pages-publication.test.js
node --test .github/scripts/tests/validate-publication-evidence.test.js
npm run test:publication-security
node --test tests/reporting-integration/suite-result-views.test.js
node --test tests/reporting-integration/suite-result-views-publication.test.js
npm run test:suite-result-views:portal
npm run test:multi-suite-dashboard
npm run validate:syntax
npm run validate:frontend-contract
npm run test:unit
npm run test:historical-execution-views
npm run test:historical-execution-views:workflow
npm run test:historical-execution-views:portal
```

Local integration tests use temporary workspaces. They do not deploy Pages. Review platform-specific symlink skips and verify safety coverage on a compatible CI runner.

## 12. Official deployment verification checklist

### Before deployment

- [ ] Trusted repository, commit, run and attempt match.
- [ ] All three required suites provide reportable evidence.
- [ ] Normalized individual results match native runner evidence and standardized metrics.
- [ ] Suite artifact security passed before upload.
- [ ] The central summary, individual results and detailed reports match.
- [ ] Historical archives, required frontend files and catalogs are valid.
- [ ] Multi-suite dashboard generation and verification succeeded.
- [ ] Dedicated suite result views generation and verification succeeded.
- [ ] Historical execution views generation and verification succeeded.
- [ ] Historical execution identities match retained source evidence.
- [ ] Historical report links reference validated retained archives.
- [ ] Unified evidence, frontend, structural and security checks passed.
- [ ] The supersession guard permits deployment.

### After deployment

- [ ] Pages deployment succeeded and the latest links work.
- [ ] All three dedicated views are present and filter independently.
- [ ] Failed evidence and missing metrics render correctly.
- [ ] No unapproved sensitive evidence, synthetic metrics or deployment authorization appears.
- [ ] Historical persistence succeeded or the recovery path is documented.
- [ ] Verify actual eligible scheduled and stable release-tag executions.
- [ ] Historical execution views are accessible.
- [ ] Scheduled execution history is displayed.
- [ ] Release-tag execution history is displayed.
- [ ] Execution type, test suite and release filters work.
- [ ] Historical charts handle unavailable metrics.
- [ ] Genuine zero metrics remain available.
- [ ] Archived report links preserve the original execution identity.
- [ ] Expired or unavailable archives are handled gracefully.
- [ ] Existing release archive navigation remains functional.

If a check fails, trace from suite execution and normalization through artifact validation, aggregation, historical preparation, dataset generation, native evidence reconciliation, staged verification, security, deployment and persistence.

## Related documentation

- [Dedicated Suite Result Views](suite-result-views.md)
- [Centralized Multi-Suite Dashboard](multi-suite-dashboard.md)
- [Unified Publication Validation](publication-validation.md)
- [Publication Security](publication-security.md)
- [Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md)
- [Historical Execution and Release Reporting Views](historical-execution-views.md)

## Historical Execution and Release Reporting Publication

### Objective

The official GitHub Pages publication pipeline includes historical execution and release reporting views to provide access to retained scheduled executions, release-tag executions, historical test suite metrics, and archived detailed reports.

Historical reporting is integrated into the existing centralized publication workflow.

No additional GitHub Pages deployment workflow or deployment owner is introduced.

### Authoritative Publication Workflow

| Component | Configuration |
|---|---|
| Workflow | `.github/workflows/official-reporting.yml` |
| Publication job | `publish-official-reports` |
| Publication concurrency group | `qa-reporting-pages` |
| Historical execution storage branch | `qa-reporting-history` |
| Detailed report history branch | `qa-allure-history` |
| Pages staging directory | `official-reporting-results/pages` |
| Historical dataset | `data/historical-executions.json` |

### Historical Publication Pipeline

The historical reporting feature extends the existing publication pipeline in the following order:

1. Download official publication artifacts.
2. Download the validated publication history snapshot.
3. Prepare the official reporting website.
4. Prepare historical detailed reports.
5. Validate historical archive integrity.
6. Generate the official multi-suite dashboard.
7. Generate dedicated test suite result views.
8. Generate historical execution views.
9. Validate unified publication evidence.
10. Validate the frontend reporting contract.
11. Validate the unified Pages staging directory.
12. Verify the staged multi-suite dashboard.
13. Verify the staged dedicated suite result views.
14. Verify the staged historical execution views.
15. Validate publication security.
16. Inspect the Pages publication artifact.
17. Upload the GitHub Pages artifact.
18. Validate superseded execution protection.
19. Upload historical publication recovery artifacts.
20. Deploy GitHub Pages.
21. Persist published historical detailed reports.
22. Generate publication summaries.
23. Enforce final publication status.

### Historical Dataset Generation

The historical dataset is generated using:

```bash
node .github/scripts/reporting/generate-historical-execution-views.mjs
```

Workflow step identifier:

```text
generate_historical_execution_views
```

The generated dataset must exist at:

```text
official-reporting-results/pages/data/historical-executions.json
```

The generated dataset must be a non-empty regular file and must not be a symbolic link.

### Historical Dataset Verification

The staged historical dataset is verified using:

```bash
node .github/scripts/reporting/generate-historical-execution-views.mjs --check
```

Workflow step identifier:

```text
verify_historical_execution_views
```

Verification reconstructs the expected dataset from validated source evidence and compares it with the staged publication dataset without modifying it.

### Mandatory Publication Conditions

The following conditions are required in addition to all existing publication security conditions:

```yaml
steps.generate_historical_execution_views.outcome == 'success' &&
steps.verify_historical_execution_views.outcome == 'success' &&
```

These conditions apply to the following protected workflow operations:

| Workflow Operation | Step ID |
|---|---|
| GitHub Pages artifact upload | `upload_pages_artifact` |
| Historical publication recovery | `upload_publication_recovery` |
| GitHub Pages deployment | `deployment` |
| Historical Allure persistence | `persist_allure_history` |

Existing evidence validation, archive integrity validation, security validation, superseded execution protection, and deployment success requirements must not be removed or weakened.

### Publication Failure Handling

| Failure Scenario | Expected Behavior |
|---|---|
| Historical dataset generation fails | Publication is blocked. |
| Historical dataset is missing | Publication is blocked. |
| Historical dataset file is empty | Publication is blocked. |
| Historical dataset is a symbolic link | Publication is blocked. |
| Historical dataset verification fails | Publication is blocked. |
| Historical dataset is inconsistent with source evidence | Publication is blocked. |
| Historical metrics are legitimately unavailable | Valid dataset may be published with N/A values. |
| No retained historical executions exist | Valid empty-state dataset may be published. |
| Detailed report archive is unavailable | Archive link is not presented as available. |
| Publication security validation fails | Publication is blocked. |
| GitHub Pages deployment fails | Historical Allure persistence is skipped. |

When publication is blocked before deployment, the last successfully deployed website remains unchanged.

### Final Publication Enforcement

The final publication enforcement step requires successful historical dataset generation and verification.

An unsuccessful required outcome must cause the official publication job to fail.

The unified publication summary and publication security summary expose the historical reporting validation outcomes.

### Regression Validation

Historical publication workflow behavior is protected by regression tests HEW-001 through HEW-012.

These tests are maintained in:

```text
.github/scripts/tests/pages-deployment-ownership.test.js
```

All existing deployment ownership and publication security regression tests remain applicable.