# Reporting Integration Test Matrix

## 1. Purpose

Define the reporting integration scenarios required to validate reporting accuracy, data consistency, availability, execution traceability and governance integrity.

## 2. Initial Test Inventory

| Test Suite | Test Count |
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
| Total | 40 |

## 3. Execution Scenarios

| Scenario | Passed | Failed | Flaky | Skipped | Total |
|---|---:|---:|---:|---:|---:|
| All Passed | 4 | 0 | 0 | 0 | 4 |
| Failed Tests | 3 | 1 | 0 | 0 | 4 |
| Flaky Tests | 2 | 0 | 2 | 0 | 4 |
| Skipped Tests | 3 | 0 | 0 | 1 | 4 |
| All Skipped | 0 | 0 | 0 | 4 | 4 |
| Mixed Results | 5 | 2 | 2 | 1 | 10 |

## 4. Validation Requirements

- Required reporting artifacts are generated.
- Generated JSON files are valid.
- Execution metrics remain consistent.
- Available zero values are preserved.
- Unavailable metrics remain null.
- Quality scores match authoritative reporting sources.
- Release governance restrictions remain enforced.
- Execution identity and timestamps remain traceable.
- Invalid reporting sources are rejected or isolated.
- Generated dashboard data satisfies the frontend contract.
- Independent executions remain isolated.

## 5. Additional Coverage Requirements

- Historical baseline and Test Stability Index integration.
- Explicit Quality Gate decision consistency.
- Release recommendation and governance decision consistency.
- Missing and malformed required input handling.
- Mixed-execution source rejection.
- Actual Slack, PR Comment and Workflow Summary payload consistency.
- Live GitHub Pages publication verification.

## 6. Execution Evidence

Integration execution evidence should record the workflow run, commit SHA, test results, identified failures and outstanding corrective actions.

The initial test inventory represents planned implementation and must not be treated as a confirmed passing result until the tests have been executed.

## Unified Publication Validation Coverage

| Test IDs | Coverage | Test file |
| --- | --- | --- |
| PVE-001 to PVE-024 | Unified publication evidence validation | validate-publication-evidence.test.js |
| PDO-009 | Publication validation ordering | pages-deployment-ownership.test.js |
| DRP-004 | Failed suite visibility | detailed-reports.spec.js |
| DRP-005 | Missing metric availability handling | detailed-reports.spec.js |

## Reusable Official Suite Security Coverage

| Test ID | Validation |
| --- | --- |
| PDO-017 | Allure attachment validation ordering |
| PDO-018 | Suite artifact security validation ordering |
| PDO-019 | Mandatory artifact security upload guards |
| PDO-020 | Security validation failure enforcement |
| PDO-021 | Official checkout credential protection |
| PDO-022 | Final suite security enforcement |

Official suite artifacts must pass security validation
before upload.

Failed QA executions remain eligible for artifact
upload when their reporting evidence is valid and safe.

Security validation failures prevent artifact upload
and cause official suite enforcement to fail.

## Publication Security Coverage

| Test IDs | Coverage |
| --- | --- |
| PSC-001 to PSC-028 | Publication security unit validation |
| PDO-010 to PDO-014 | Deployment security regression |
| PSI-001 to PSI-007 | Unified report security integration |
| PSI-009 | Rejected publication preservation |

## Centralized Multi-Suite Dashboard Coverage

| Test IDs | Coverage | Test File |
| --- | --- | --- |
| MSD-001–024 | Dashboard generation, aggregation and validation | multi-suite-dashboard.test.mjs |
| MSP-001–012 | Multi-suite dashboard frontend regression | multi-suite-dashboard.spec.js |
| PDO-015 | Dashboard publication workflow ordering | pages-deployment-ownership.test.js |

## Dedicated Suite Result Views Publication

| Test group | Test IDs | Coverage |
|---|---|---|
| Generation | SVGI-001–002 | Official dataset generation and verification |
| Evidence | SVGI-003–006 | Missing, stale and inconsistent evidence |
| Verification | SVGI-007–008 | Tamper detection and read-only verification |
| Filesystem | SVGI-009–010 | Malformed JSON and symbolic links |
| Reconciliation | SVGI-011–014 | Metrics, identities and report formats |
| Schema | SVGI-015–016 | Unsupported reporting schemas |
| Security and isolation | SVGI-017–020 | Private metadata, missing staged data, stale attempts and cancellation |

Total additional integration tests: 20.

### Dedicated Suite Result Views Integration

| Test group | Test IDs | Test count |
|---|---|---:|
| Playwright individual result extraction | SVI-001–004 | 4 |
| Node.js individual result integration | SVI-005–007 | 3 |
| Additional metric reconciliation | SVI-012–013 | 2 |
| Dedicated publication integration | SVGI-001–020 | 20 |
| Total | | 29 |

Publication integration tests validate staged publication
behavior. Deployment ownership tests separately enforce
the workflow guards that prevent invalid evidence from
replacing the deployed website.

## Dedicated Suite Result Views Integration

| Test IDs | Coverage |
|---|---|
| SVI-001–004 | Playwright individual result extraction |
| SVI-005–007 | Node.js individual result normalization |
| SVI-012–013 | Official metric reconciliation |
| SVGI-001–020 | Dataset generation and publication integrity |

### GitHub Actions Execution

Workflow: Reporting Pipeline Integration

Supported scopes:

- all
- suite-results

Both dedicated result integration test files are
included in automatic full-suite discovery.git