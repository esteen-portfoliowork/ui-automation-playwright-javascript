# Versioned Release QA Reporting Archives

## Overview

The release archive capability preserves official QA execution results associated with individual framework release versions.

Each archived release provides traceability between the release tag, source commit, official workflow execution, and standardized results from all supported test suites.

## Supported Test Suites

- End-to-End
- Reporting Integration
- Reporting Portal

## Execution Eligibility

Only validated official release-tag executions are eligible for release archive creation.

Scheduled executions, pull request validations, manual executions, and regular branch pushes must not create or overwrite release-specific archives.

Completed executions containing ordinary failed tests may be archived when their reporting data is valid and complete.

Cancelled executions, incomplete manifests, execution errors, and invalid reporting records are rejected.

## Storage Architecture

Release archives are stored in the dedicated `qa-reporting-history` branch.

```text
qa-reporting-history/
├── history/
│   └── official-history-store.json
└── release-archives/
    ├── v0.8.0.json
    ├── v0.8.1.json
    └── v0.9.0.json
```

Each release version has an independent archive file.

Historical storage and release archive updates are committed through the same protected Git persistence process.

## Release Identity

Every release archive preserves:

- Repository identity.
- Release version tag.
- Source commit SHA.
- Publication identity.
- GitHub Actions run ID.
- Run attempt.
- Execution timestamp.
- Unified test execution status.
- All three suite historical records.

## Rerun Policy

The archive uses the `FIRST_VALID_ATTEMPT` policy.

Once a valid release archive has been retained, subsequent reruns must not overwrite the original record.

A successful rerun must not replace an originally failed archived execution.

A release tag associated with a different commit SHA is treated as an identity conflict.

## Retention Policy

Release archives use indefinite retention.

Scheduled historical retention must not remove release-specific archive files.

GitHub Actions artifact expiration does not remove the authoritative release archive records.

## Data Integrity

Release archive validation includes:

- Schema validation.
- Official execution eligibility.
- Release identity validation.
- Suite completeness.
- Historical metric validation.
- SHA-256 checksum verification.
- Duplicate release protection.

The checksum detects accidental data modification and is not a digital signature.

## Portal Integration

The reporting portal consumes a validated release archive catalog generated from the persistent historical storage branch.

Users can select an archived release and inspect its execution timestamp, commit SHA, test status, suite metrics, and original workflow link.

Unavailable and empty archive datasets are handled independently from the main reporting dashboard.

## Governance Boundary

Archived test execution results are informational.

A successful archived execution does not automatically authorize release deployment.

Existing Quality Gate and Release Governance policies remain authoritative.

## Local Validation

```bash
npm run test:release-archives
npm run validate:syntax
npm run test:unit
```

## Scope Limitations

Release archives retain structured QA reporting records.

Permanent Playwright HTML reports, Allure reports, screenshots, traces, and raw execution artifacts are managed through separate report publication and retention capabilities.