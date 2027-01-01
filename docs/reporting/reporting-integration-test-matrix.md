# Reporting Integration Test Matrix

> Release target: v0.8.0

## 1. Purpose

Define reporting integration scenarios for reporting accuracy, data consistency, availability, execution traceability, governance integrity and safe official publication.

## 2. Initial baseline inventory

The original inventory represents a baseline, not the current total across all files.

| Test suite | Test count |
|---|---:|
| Report Generation | 4 |
| Metrics Consistency | 6 |
| Quality Intelligence | 5 |
| Governance Integration | 5 |
| Execution Context | 4 |
| Availability Integration | 5 |
| Dashboard Adapter | 5 |
| Notification Consistency | 3 |
| Stale Artifacts | 3 |
| **Baseline total** | **40** |

## 3. Execution scenarios

| Scenario | Passed | Failed | Flaky | Skipped | Total |
|---|---:|---:|---:|---:|---:|
| All Passed | 4 | 0 | 0 | 0 | 4 |
| Failed Tests | 3 | 1 | 0 | 0 | 4 |
| Flaky Tests | 2 | 0 | 2 | 0 | 4 |
| Skipped Tests | 3 | 0 | 0 | 1 | 4 |
| All Skipped | 0 | 0 | 0 | 4 | 4 |
| Mixed Results | 5 | 2 | 2 | 1 | 10 |

## 4. Validation requirements

- Required artifacts are generated and contain valid JSON.
- Metrics match authoritative inputs; zero is preserved and unavailable metrics remain null.
- Quality scores, gate evaluations and governance decisions remain consistent.
- Execution identity and timestamps remain traceable.
- Invalid, missing, stale and mixed-execution sources are rejected or isolated.
- Reporting datasets satisfy the frontend contract.
- Independent runs and suites remain isolated.
- Complete safe failed-test evidence stays reportable.
- Invalid normalized or staged evidence blocks protected publication.

Additional cross-component coverage includes historical baseline and Test Stability Index, Quality Gate decisions, release recommendations, actual Slack/PR/workflow-summary payloads, and live Pages verification. A controlled integration test does not prove actual notification delivery or production website publication.

## 5. Dedicated suite result integration

### Result extraction and reconciliation

File: `tests/reporting-integration/suite-result-views.test.js`

| Test ID | Scenario |
|---|---|
| SVI-001 | Extract nested Playwright results |
| SVI-002 | Consolidate flaky retries into one logical result |
| SVI-003 | Preserve failed and skipped Playwright results |
| SVI-004 | Reject unsupported Playwright outcomes |
| SVI-005 | Reconcile Node.js individual results with standardized summary |
| SVI-006 | Exclude nested Node.js suite containers from duplicate counting |
| SVI-007 | Preserve skipped, cancelled and TODO Node.js records |
| SVI-012 | Reject inconsistent Node.js individual result counts |
| SVI-013 | Reconcile Playwright individual results with official metrics |

**Test inventory: 9.** SVI-008–011 were proposed publication scenarios covered instead by the SVGI and deployment ownership groups. Do not renumber existing IDs or add duplicate cases merely to fill gaps.

### Publication integration

File: `tests/reporting-integration/suite-result-views-publication.test.js`

| Test group | IDs | Coverage |
|---|---|---|
| Generation | SVGI-001–002 | Official dataset generation and verification |
| Evidence | SVGI-003–006 | Missing, stale and inconsistent evidence |
| Verification | SVGI-007–008 | Tampering and read-only verification |
| Filesystem | SVGI-009–010 | Malformed JSON and symbolic links |
| Reconciliation | SVGI-011–014 | Metrics, identity and report formats |
| Schema | SVGI-015–016 | Unsupported reporting schemas |
| Security and isolation | SVGI-017–020 | Private metadata, missing staged data, previous attempts and cancellation |

**Test inventory: 20.** The generator executes against isolated temporary workspaces. A rejected generation must not overwrite an existing staged dataset. Actual deployment prevention is separately protected by workflow guards.

| Dedicated integration test file | Test count |
|---|---:|
| suite-result-views.test.js | 9 |
| suite-result-views-publication.test.js | 20 |
| **Dedicated addition** | **29** |

These counts describe the feature inventory, not the full integration-suite total or an assertion of passing results.

## 6. Related unit and browser regression groups

The following are cross-references, not additional Reporting Integration tests to count in the preceding totals.

| Group | Test IDs | Coverage | File |
|---|---|---|---|
| Dedicated dataset unit validation | SRV-001–060 | Public projection and deterministic verification | .github/scripts/tests/suite-result-views.test.js |
| Unified publication evidence | PVE-001–033 | Official evidence validation, including native individual evidence | .github/scripts/tests/validate-publication-evidence.test.js |
| Pages structure | UPV-001–032 | Required assets, datasets and file safety | .github/scripts/tests/validate-pages-publication.test.js |
| Deployment ownership | PDO and DSV | Ordering, sole ownership, generation/verification guards | .github/scripts/tests/pages-deployment-ownership.test.js |
| Reusable artifact security | PDO-017–022 | Attachment/artifact ordering, credential protection and enforcement | .github/scripts/tests/pages-deployment-ownership.test.js |
| Centralized dashboard unit | MSD-001–024 | Generation, aggregation and validation | .github/scripts/tests/multi-suite-dashboard.test.mjs |
| Centralized dashboard browser | MSP-001–016 | Independent summaries, availability and navigation | tests/reporting-portal/multi-suite-dashboard.spec.js |
| Dedicated browser views | SVP-001–048 | Individual results, filtering, responsive and safe rendering | tests/reporting-portal/suite-result-views.spec.js |
| Detailed report browser | DRP-010–011 | Failed evidence visibility and missing counts | tests/reporting-portal/detailed-reports.spec.js |
| Publication security | PSC-113–118 | Dedicated/normalized result dataset security | .github/scripts/tests/publication-security.test.js |

Existing PSI publication security integration scenarios continue to validate security and rejection preservation independently. Confirm their exact inventory through source discovery rather than assuming sequential IDs.

## 7. Execution and isolation

The integration suite uses Node.js `node:test`, synthetic evidence, actual reporting generators and temporary directories. Nested reporter fixtures run in isolated child processes. Tests must not mutate official artifacts, persistent historical storage, checked-in website datasets or live GitHub Pages. Clean temporary evidence at test completion.

Run full integration validation:

```powershell
npm ci
npm run test:reporting-integration
npm run test:reporting-integration:serial
```

Run the dedicated integration tests:

```powershell
node --test tests/reporting-integration/suite-result-views.test.js
node --test tests/reporting-integration/suite-result-views-publication.test.js
```

The dedicated publication npm shortcut is `npm run test:suite-result-views:publication`. The extraction shortcut is `npm run test:suite-result-views:integration` if present in package.json. The direct commands above do not depend on optional shortcuts.

Integration tests do not belong in the centralized unit allowlist. The official suite and regular integration runner must discover the relevant tests in their own folder.

## 8. CI and execution evidence

The Reporting Pipeline Integration workflow runs independent reporting tests and retains its configured logs, structured results, TAP evidence and workflow summary.

The full `all` scope must include both new top-level .test.js files. Where configured, manual `suite-results` scope selects both dedicated files for targeted execution. Validate discovery and artifacts in GitHub Actions. Official scheduled and release-tag executions run the complete official Reporting Integration suite; ordinary integration workflows cannot deploy official Pages content or modify authoritative history.

Record the workflow run, attempt, commit SHA, test counts, failures, skips and corrective actions. Confirm successful runs before treating planned inventory as verified coverage.

## Related documentation

- [Dedicated Test Suite Result Views](suite-result-views.md)
- [Dashboard Regression Testing](dashboard-regression-testing.md)
- [Publication Security](publication-security.md)
- [GitHub Pages Deployment](github-pages-deployment.md)
