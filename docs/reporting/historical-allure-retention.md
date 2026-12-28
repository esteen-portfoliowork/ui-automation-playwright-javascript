# Historical Allure Report Retention

## Overview

The historical Allure reporting mechanism preserves compatible test history and previously published detailed QA reports across eligible official executions.

Historical retention is integrated into the unified official reporting pipeline.

## Supported Test Suites

| Suite | Reporting Format | Historical Trends | HTML Retention |
|---|---|---|---|
| End-to-End | Allure | Supported | Supported |
| Reporting Integration | Node.js HTML | Not applicable | Supported |
| Reporting Portal | Allure | Supported | Supported |

## Eligible Executions

Historical report retention is restricted to:

- Eligible scheduled executions.
- Eligible stable release-tag executions.

Pull request, regular push, and manual validation executions do not update official historical report storage.

Completed executions containing ordinary test failures may be retained when their reporting evidence satisfies publication requirements.

## Persistent Storage

The `qa-allure-history` branch provides persistent storage for historical detailed reports.

Structured historical metrics remain independently stored in the `qa-reporting-history` branch.

The historical Allure storage branch contains:

- Archive catalog.
- Execution-specific detailed report directories.
- Suite-specific Allure history.
- Historical Reporting Integration HTML reports.

## Retention Configuration

Retention is configured in `.github/config/allure-retention.json`.

Default limits:

| Configuration | Default |
|---|---:|
| Scheduled report snapshots | 7 |
| Release report snapshots | 10 |
| Allure trend entries | 20 |

Scheduled and release report retention limits are applied independently.

The latest detailed report remains available through its stable publication URL.

Release-specific detailed reports are preserved until their configured retention limit is exceeded.

## History Compatibility

Previous Allure history is restored only when the historical execution is compatible with the current suite configuration.

Compatibility considers:

- Suite identity.
- Browser.
- Environment.
- Execution mode.
- Workers and retries.
- Excluded test tag.
- Allure reporter version.
- Allure CLI version.
- Historical compatibility version.

The compatibility version must be incremented when incompatible test identity or reporting configuration changes are introduced.

## Workflow Reruns

Previous attempts of the same workflow run are excluded from the historical restoration baseline.

The latest retained attempt replaces the previous archived attempt.

Only one detailed report archive is retained for each release tag.

## History Restoration

Compatible history is restored after test execution and before Allure HTML generation.

A missing compatible historical baseline is treated as a valid first-run condition.

Malformed historical catalogs and missing required history evidence are treated as reporting infrastructure failures.

## Historical Report Navigation

The QA Reporting Portal provides independent links to the latest detailed reports and the historical report archive.

Stable report paths:

- `reports/end-to-end/index.html`
- `reports/reporting-integration/index.html`
- `reports/reporting-portal/index.html`

Historical archive path:

- `reports/history/index.html`

Execution-specific reports are available under:

`reports/history/run-{runId}-attempt-{runAttempt}/`

## Publication and Persistence

The official publication job validates the current reporting evidence, prepares the retained archive, and deploys the complete Pages snapshot.

Persistent historical storage is updated after successful Pages deployment.

If persistence fails after deployment, the workflow reports an infrastructure failure. The missing archive must be recovered before subsequent publication.

## Storage Management

Retention removes expired report directories from the current storage branch tree and subsequent GitHub Pages publications.

Removing directories does not remove their contents from previous Git commits.

Repository storage consumption must be monitored. A dedicated object storage solution or controlled Git history maintenance may be required as report volume increases.

## Security

Generated reports must not expose credentials, tokens, sensitive test data, or confidential application information.

Allure screenshots, attachments, and execution metadata must be reviewed before public publication.

Historical report deletion is not a substitute for sensitive information removal.

## Local Validation

Run the historical retention unit tests:

`npm run test:allure-history`

Run the Reporting Portal regression suite using the existing dashboard Playwright configuration.

## Related Documentation

- Multi-Suite Allure Publishing
- GitHub Pages Deployment
- Dashboard Architecture
- Unified Suite Reporting Contract
- Persistent Historical Reporting

## Consolidated Historical Report Publication

The qa-allure-history branch is used exclusively
for persistent historical report storage.

Retained historical reports are included in the
complete official GitHub Pages publication artifact.

Before deployment, the unified publication validator
compares archived report files with the prepared
persistent storage snapshot.

Missing, modified, unexpected, or expired archive
content prevents publication.

The current execution archive must match its
corresponding stable latest report.

Historical reports are not deployed through an
independent workflow.

## Historical Archive Security

Historical archive integrity is verified using
SHA-256 file inventories.

Existing retained archives must not be
modified or partially deleted.

Archive removal is permitted only through
the authorized retention policy.

All retained archives are subject to the same
public reporting security requirements as
the latest execution.

## Historical Stability Compatibility

The Test Stability Index uses compatible official
End-to-End executions collected during scheduled
and release-tag workflows.

Historical compatibility requires matching:

- Repository
- Suite identity
- Test runner
- Browser
- Environment
- Playwright project
- Execution mode
- Worker count
- Retry count
- Other suite-specific configuration metadata

### Legacy Project Compatibility

Legacy official End-to-End historical records may
contain a null Playwright project.

For approved browser-named End-to-End projects,
the browser identity may be used to resolve the
legacy project during compatibility comparison.

Explicitly different project identities remain
incompatible.

This normalization does not modify the authoritative
historical storage and does not apply to Reporting
Portal or Reporting Integration records.

### Stability Requirements

- Minimum compatible historical executions: 3
- Maximum compatible historical executions: 30
- Minimum required Test Stability Index: 75

Invalid or unavailable historical evidence must
not be represented as a successful stability score.

### Historical Compatibility Diagnostics

The Playwright validation workflow generates:

historical-compatibility-diagnostics.json

The diagnostic report contains:

- Current execution configuration
- Historical storage validation status
- Historical suite configurations
- Configuration compatibility results
- Compatible execution count
- Test Stability Index
- Initial branch bootstrap eligibility

Quality Gate diagnostics are uploaded as GitHub
Actions artifacts even when Quality Gate
enforcement fails.

Diagnostic artifacts are not included in the
official GitHub Pages publication.

### Automated Regression Tests

Historical compatibility and stability resolution
are validated by:

- suite-history.test.js
- stability-history.test.js

Run the dedicated test suites using:

npm run test:stability-history