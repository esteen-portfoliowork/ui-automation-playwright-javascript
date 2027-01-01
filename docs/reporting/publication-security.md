# QA Reporting Publication Security and Access Controls

## 1. Overview

The QA Reporting Publication Security and Access Controls capability protects the automated reporting pipeline against unauthorized publication, sensitive information exposure, excessive workflow permissions, and unauthorized historical report modification.

Security controls apply to the unified QA Reporting Portal and its associated reporting components:

- End-to-End test reports
- Reporting Integration test reports
- Reporting Portal regression test reports
- Allure detailed reports
- Quality intelligence and analytics
- Historical test trends
- Release archives
- Publication metadata

The reporting pipeline follows the principles of least privilege, trusted execution, defense in depth, and fail-closed publication validation.

## 2. Security Objectives

The publication security architecture is designed to:

- Restrict publication to authorized official executions.
- Prevent untrusted pull request artifacts from being published.
- Verify repository, workflow, commit, and execution identity.
- Prevent sensitive credentials and test data from being exposed.
- Restrict screenshots, videos, traces, and Allure attachments.
- Protect existing historical reports against unauthorized modification.
- Restrict workflow permissions to required operations.
- Preserve the last valid published website when publication validation fails.
- Allow valid and safe failed-test evidence to remain publishable.

## 3. Security Architecture

The required security validation sequence includes normalized result and public dataset verification:

```mermaid
flowchart TD
    A[Official Execution Request] --> B[Trusted Execution Validation]
    B --> C{Authorized Execution}
    C -->|No| X[Reject Execution]
    C -->|Yes| D[Official QA Suite Execution]
    D --> E[Public Reporting Restrictions]
    E --> F[Allure Attachment Validation]
    F --> V[Individual result schema, identity and metric validation]
    V --> G[Suite Artifact Security Validation]
    G --> H{Safe Reporting Evidence}
    H -->|No| Y[Block Artifact Upload]
    H -->|Yes| I[Upload Official Suite Artifacts]
    I --> J[Aggregate Official Results]
    J --> K[Historical Archive Protection]
    K --> S[Generate centralized and dedicated result datasets]
    S --> T[Native evidence reconciliation and Pages validation]
    T --> W[Read-only staged dataset verification]
    W --> L[Final Publication Security Validation]
    L --> M{Publication Authorized}
    M -->|No| N[Preserve Last Valid Website]
    M -->|Yes| O[Deploy GitHub Pages]
```

## 4. Security Configuration

Publication security policies are maintained in:

```text
.github/config/publication-security.json
```

The configuration defines:

- Trusted repository identity
- Trusted official reporting workflow
- Trusted source branch
- Authorized GitHub Actions events
- Authorized execution types
- Stable release tag requirements
- Attachment restrictions
- Historical archive protection
- GitHub Pages visibility policy

Publication security must remain enabled for official reporting.

Invalid or disabled security configurations must prevent authorized publication.

## 5. Trusted Execution Policy

Only eligible official executions are permitted to publish QA reporting evidence.

| Execution type | Publication eligibility |
| --- | --- |
| Scheduled execution | Eligible when all required validations pass |
| Stable release-tag execution | Eligible when all required validations pass |
| Pull request validation | Not eligible |
| Pull request target execution | Not eligible |
| Regular branch push | Not eligible |
| Manual workflow execution | Not eligible |
| Untrusted repository execution | Not eligible |

Execution authorization and reporting evidence validation are independent of the actual test outcome.

A failed test execution may remain eligible for publication when its reporting evidence is complete, valid, authorized, and safe.

### 5.1 Untrusted Pull Request Artifact Prevention

The official reporting workflow accepts only scheduled executions and authorized stable release-tag executions.

Pull request, pull request target, manual, regular branch push, and unrelated workflow executions are not authorized publication sources.

Trusted execution authorization validates:

- Repository identity
- Official reporting workflow reference
- GitHub Actions event
- Trusted scheduled execution branch
- Stable release tag format
- Deleted tag restrictions

Runtime authorization is performed before source checkout and repository script execution.

Successful authorization exposes a trusted execution output. Official suite execution, aggregation, historical retention, and GitHub Pages publication require this output.

### 5.2 Official Artifact Isolation

Official reporting artifacts are retrieved from the current GitHub Actions workflow run.

Artifact names include the current workflow run attempt to prevent accidental reuse of artifacts from earlier attempts.

Cross-run and cross-repository artifact retrieval is not authorized by the official publication pipeline.

Downloaded execution context and reporting evidence must match the authorized repository, run ID, run attempt, commit SHA, execution type, and applicable release tag.

Manifest upload requires successful execution identity validation.

Artifact naming conventions alone are not considered sufficient proof of execution authorization.

### 5.3 Failed-Test Evidence

Test execution failure does not automatically invalidate publication eligibility.

Authorized executions may publish failed-test evidence when the evidence is complete, valid, safe, and associated with the current trusted execution.

Security validation failures must not be bypassed to publish failed-test evidence.

### 5.4 Regression Protection

Publication security tests PSC-051 through PSC-062 verify trusted execution restrictions, authorization ordering, downstream job guards, current-attempt artifact isolation, and mandatory identity validation before manifest upload.

Static workflow regression tests supplement runtime execution identity validation and repository-level access controls.

### 5.5 Trusted Release Source and Commit Ancestry

Stable release tags are authorized for official reporting only when their source commits belong to the trusted main branch history.

A valid release tag name alone is insufficient to establish publication authorization.

The official reporting workflow performs trusted release source validation before executing repository scripts, generating official execution context, uploading official reporting artifacts, or persisting historical records.

The validation process verifies:

- Publication security policy availability.
- Mandatory trusted branch ancestry enforcement.
- Exact checked-out source revision.
- Complete Git commit history.
- Authorized execution event.
- Stable release tag format.
- Release tag and triggering commit consistency.
- Availability of the trusted main reference.
- Release commit ancestry within trusted main history.

Release ancestry is validated using:

```bash
git merge-base --is-ancestor "$RELEASE_SHA" "$TRUSTED_MAIN_SHA"
```

Only a successful ancestry validation authorizes release-tag execution.

Scheduled executions from the trusted main branch remain authorized without requiring release-tag ancestry validation.

### 5.6 Release Source Authorization

Successful trusted release source validation exposes the following workflow outputs:

| Output | Purpose |
| --- | --- |
| trusted_release_source | Indicates successful source authorization |
| release_ancestry_status | Indicates VERIFIED or NOT_APPLICABLE |
| trusted_main_sha | Identifies the trusted main commit used for release ancestry validation |

Official suite execution, results aggregation, historical retention, and unified GitHub Pages publication require successful trusted release source authorization.

### 5.7 Release Source Failure Handling

The reporting pipeline must reject:

- Release tags pointing to unmerged feature branch commits.
- Release tags that do not match the triggering source revision.
- Missing or unavailable trusted main history.
- Incomplete Git history.
- Disabled or invalid release source security policies.
- Git ancestry validation errors.

Unauthorized release sources must not produce official publication evidence or modify persistent historical reporting records.

### 5.8 Release Source Regression Protection

Publication security tests PSC-063 through PSC-072 verify trusted release source configuration, complete source history, validation ordering, mandatory authorization outputs, downstream job guards, and Git ancestry behavior.

Git ancestry tests use isolated temporary repositories and synthetic commits.

These tests do not create production release tags, modify the framework repository history, or push changes to remote repositories.

### 5.9 Repository-Level Release Protection

Commit ancestry validation supplements repository-level access controls.

The trusted main branch must be protected against unauthorized changes.

Release tag creation, modification, and deletion should be restricted through appropriate repository rulesets.

Commit ancestry validation does not independently prove that a commit received the required code review or that the workflow definition itself has not been modified by an authorized repository contributor.

## 6. Repository and Execution Identity

Official reporting evidence must be associated with the authorized execution identity.

Identity validation includes:

- Repository name
- Official workflow reference
- GitHub Actions event
- Git reference
- Source commit SHA
- Workflow run ID
- Workflow run attempt
- Execution type
- Release tag, when applicable
- Official reporting eligibility
- Publication eligibility
- Historical retention eligibility

Identity mismatches must be rejected.

Artifacts from unrelated executions, repositories, or workflow attempts must not be treated as authorized publication evidence.

## 7. Sensitive Content Protection

The publication security utility is maintained in:

```text
.github/scripts/reporting/publication-security.js
```

The security utility provides capabilities for:

- Security configuration validation
- Trusted execution validation
- Sensitive content detection
- Publication file inspection
- Static asset integrity verification
- Historical archive inventory generation
- Historical archive integrity validation

Sensitive content detection includes recognized credential patterns, such as:

- Private keys
- GitHub access tokens
- Bearer tokens
- Other supported credential patterns

Publication inspection also restricts prohibited files, directories, symbolic links, and unapproved binary assets.

Security scanning is an additional protection mechanism. It does not replace secure test data management, credential handling, or manual review.

## 8. Public Reporting Execution Mode

Official reporting uses the following environment variable:

```yaml
QA_PUBLIC_REPORTING: 'true'
```

Public reporting mode is intended to prevent sensitive execution evidence from being included in publicly accessible reports.

The configuration is applied to:

- Reusable official QA suite execution
- Official results aggregation
- Unified reporting publication

### 8.1 Playwright Configuration

Public reporting restrictions are implemented in:

```text
playwright.config.js
playwright.dashboard.config.js
```

| Evidence type | Regular execution | Public reporting execution |
| --- | --- | --- |
| Automatic screenshots | Configured failure diagnostics | Disabled |
| Manual failure screenshots | Permitted when configured | Disabled |
| Video recordings | Configured failure diagnostics | Disabled |
| Playwright traces | Configured retry diagnostics | Disabled |
| Allure detailed automatic steps | Enabled | Disabled through reporter configuration |
| Normalized attachment metadata | Permitted | Excluded |
| Test execution metrics | Available | Available |
| Test outcomes | Available | Available |

Public reporting restrictions must not modify actual test outcomes or reporting metrics.

### 8.2 Explicit Attachment Protection

Test-level screenshot and attachment creation must respect public reporting restrictions.

Manual failure screenshots are permitted only when public reporting mode is disabled.

Normalized Reporting Portal attachment metadata is excluded during public reporting execution.

Attachment metadata exclusion does not automatically remove sensitive files from raw test results. Raw and generated reporting artifacts require separate validation.

### 8.3 Sensitive Test Data

Test implementations must avoid exposing:

- Real user credentials
- Access tokens
- Session cookies
- Authentication headers
- Personal information
- Confidential application data
- Sensitive environment variables
- Private infrastructure information

Public demonstration applications should use synthetic or approved demonstration data.

Credentials must not be written to test titles, Allure parameters, console logs, error messages, screenshots, or published report content.

## 9. Allure Attachment Security

Allure results are inspected before detailed HTML report generation.

The attachment validation process checks for:

- Physical Allure attachment files
- Nonempty attachment metadata
- Malformed attachment metadata
- Nested step attachments
- Fixture attachments
- Attachment directories
- Symbolic links
- Malformed JSON files
- Unsupported filesystem entries

Attachment validation failures prevent successful detailed report generation.

Allure reporter configuration alone is not considered sufficient protection because explicit test attachments and other reporter-generated evidence may still be present.

## 10. Official Suite Artifact Security

The reusable official QA suite workflow is maintained in:

```text
.github/workflows/reusable-official-suite.yml
```

The workflow performs artifact security validation before uploading official suite reporting evidence.

The security validation step uses the following identifier:

```text
suite_artifact_security
```

Official suite artifact upload requires:

- Successful detailed report generation
- Successful normalized individual result validation (schema, identity, runner, status, duration and count reconciliation)
- Successful artifact security validation
- An eligible suite execution outcome
- An execution that has not been cancelled

Failed test executions may upload valid and safe reporting evidence.

Security validation failures must:

- Prevent official suite artifact upload.
- Be reflected in the workflow execution summary.
- Cause final official suite status enforcement to fail.

## 11. Approved Static Assets

Approved publication assets are configured in:

```text
.github/config/approved-publication-assets.json
```

Binary assets must be reviewed before being authorized for publication.

Approved asset verification uses SHA-256 file hashes.

A modified asset must be reviewed again before its approved hash is updated.

Generated execution screenshots, videos, traces, and other sensitive test evidence must not be automatically approved.

An empty approved asset configuration indicates that no binary assets have been explicitly approved.

Legitimate Allure vendor assets require separate review before publication.

### Release Source Security Configuration Enforcement

The publication security configuration requires:

- Trusted branch set to `main`.
- Trusted branch ancestry validation enabled.
- Authorization of unmerged release commits disabled.
- A valid release tag pattern.

The centralized publication security configuration validator
rejects missing, disabled, or unsafe release source policies.

The official reporting workflow independently performs Git
commit ancestry validation before executing official test suites
or authorizing historical retention and publication.

Publication security tests PSC-073 through PSC-076 verify
that unsafe release source configurations are rejected.

## Historical Archive Security and Integrity

### Archive Immutability

Historical detailed reports are stored in the dedicated `qa-allure-history` branch.

Each retained execution is identified using its workflow run ID and run attempt:

```text
run-{runId}-attempt-{runAttempt}
```

Existing historical archives must not be overwritten, modified, or extended with additional files.

New authorized executions may create distinct archives. Reprocessing an existing execution is permitted only when the execution identity, archive metadata, and complete report file inventory match the existing archive.

### SHA-256 File Integrity Validation

Historical archive protection uses SHA-256 file inventories to detect:

- Unauthorized file modifications.
- Unauthorized file deletions.
- Unauthorized additions to existing archives.
- Unexpected archive directories.
- Missing registered archives.
- Symbolic links and unsupported file types.

Archive integrity is validated before and after applying the configured retention policy.

### Authorized Retention Removals

Historical archives may be removed only when excluded by the configured retention policy.

Authorized removal applies to an entire registered archive. Partial archive deletion is prohibited.

Scheduled and release-tag detailed reports remain subject to their respective retention limits.

Distinct workflow attempts are retained independently while eligible under the retention policy.

### Historical Publication Integrity

Historical reports copied into the GitHub Pages staging directory must match the corresponding durable archive file inventories.

GitHub Pages artifact upload, deployment, and historical Allure persistence require successful archive integrity validation.

Historical storage updates must not use force pushes.

### Separate Release Summary Archives

Release-summary archives stored in the `qa-reporting-history` branch follow their independently defined release archive policy.

The detailed report retention policy does not automatically replace or modify the first-valid-attempt policy for release-summary archives.

### Failure Handling

An archive integrity failure prevents the affected detailed reporting publication and historical Allure persistence.

The last successfully deployed GitHub Pages website remains available when validation fails before deployment.

The archive preparation process operates on a workflow-local working tree. Failed validation must not authorize changes to the durable remote history branch.

### Regression Protection

Publication security tests PSC-077 through PSC-090 validate archive identifiers, inventory comparison, archive catalog consistency, authorized retention removals, publication validation ordering, deployment guards, and historical persistence restrictions.

Full retention integration tests additionally verify archive creation, idempotent reuse, unauthorized replacement rejection, and configured retention behavior.

Repository rulesets and controlled write permissions supplement file inventory validation.

## 12. Workflow Permission Controls

The official reporting pipeline follows the principle of least privilege.

The authoritative reporting workflow is maintained in:

```text
.github/workflows/official-reporting.yml
```

Workflow-level permissions are restricted to:

```yaml
permissions:
    contents: read
```

### 12.1 Authorized Job Permissions

| Workflow component | Authorized permissions |
| --- | --- |
| Official reporting workflow default | `contents: read` |
| Execution validation | `contents: read` |
| Official End-to-End execution | `contents: read` |
| Official Reporting Integration execution | `contents: read` |
| Official Reporting Portal execution | `contents: read` |
| Official results aggregation | `contents: read` |
| Historical retention | `contents: write` |
| Unified reporting publication | `contents: write`, `actions: read`, `pages: write`, `id-token: write` |
| Reusable official QA suite | `contents: read` |

Unrestricted `write-all` and `read-all` permissions are prohibited by the reporting permission policy.

### 12.2 Historical Retention Permissions

The historical retention job requires repository write access to persist authorized historical records and release archives.

Historical storage operations must use the designated reporting storage branch.

### 12.3 Publication Permissions

The unified publication job requires the following permissions:

| Permission | Purpose |
| --- | --- |
| `contents: write` | Persist authorized historical Allure reports |
| `actions: read` | Inspect workflow execution information |
| `pages: write` | Deploy the unified GitHub Pages website |
| `id-token: write` | Obtain the OIDC token required for Pages deployment |

Permissions must not be expanded without a documented operational requirement.

### 12.4 Current Architectural Limitation

The unified publication job currently performs both GitHub Pages deployment and historical Allure report persistence.

Consequently, it requires both repository write permissions and Pages deployment permissions.

A future architectural improvement may separate publication preparation, Pages deployment, and historical persistence into independently authorized jobs.

## 13. Credential Protection

Official source checkouts disable persisted Git credentials:

```yaml
persist-credentials: false
```

Read-only Allure history checkouts in the reusable official suite also disable persisted credentials.

Authenticated historical storage checkouts may retain credentials when required for authorized Git push operations.

Historical write credentials must not be exposed through:

- Workflow logs
- Published reports
- Generated configuration files
- Uploaded reporting artifacts
- Test execution metadata

## 14. Historical Archive Protection

Historical reporting storage includes:

```text
qa-reporting-history
qa-allure-history
```

Historical archive protection is designed to prevent:

- Unauthorized archive modification
- Unauthorized archive deletion
- Unauthorized additions to existing immutable archives
- Replacement of historical report content
- Unapproved retention pruning

Authorized retention policies may remove eligible historical archives.

Historical archive inventory and integrity validation must be completed before protected historical changes are persisted.

The official workflow must enforce these protections. Confirm the actual workflow and repository-level rulesets before marking runtime verification complete.

## 15. Publication Failure Handling

Publication security follows a fail-closed approach.

The intended behavior is:

| Condition | Required behavior |
| --- | --- |
| Untrusted execution | Reject publication |
| Execution identity mismatch | Reject publication |
| Sensitive content detected | Reject publication |
| Prohibited attachment detected | Reject artifact upload or publication |
| Unauthorized archive modification | Reject historical persistence |
| Invalid publication evidence | Reject publication |
| Failed tests with safe and valid evidence | Permit eligible publication |
| Cancelled execution | Prevent publication |
| Failed final publication security validation | Preserve the last valid website |

Final Pages publication security validation is mandatory; verify its enforcement in actual eligible executions before declaring the control verified.

### Final Publication Security Gate

The official reporting workflow performs mandatory
publication security validation after historical archive
integrity, publication evidence, frontend contract,
unified Pages validation, and read-only verification of both the centralized
and dedicated suite result datasets.

Security validation must complete successfully before:

- GitHub Pages artifact upload.
- Historical publication recovery artifact upload.
- GitHub Pages deployment.
- Persistent Allure history updates.

Security validation failures block publication and
preserve the last successfully deployed website.

The publication summary distinguishes security
validation failures from test execution failures,
evidence validation failures, and deployment failures.

Failed test results remain eligible for publication
when all required publication and security validations
complete successfully.

## 16. GitHub Pages Visibility

The reporting portal must be treated as publicly accessible unless restricted access has been explicitly configured and verified.

Repository visibility alone must not be assumed to determine GitHub Pages visibility.

Public reporting content must not contain:

- Production credentials
- Confidential business information
- Real customer data
- Sensitive execution attachments
- Private environment configuration
- Unauthorized historical evidence

GitHub Pages access requirements, deployment environment restrictions, and repository rulesets must be reviewed separately from automated workflow validation.

## 17. Automated Security Testing

The publication security test suite is maintained in:

```text
.github/scripts/tests/publication-security.test.js
```

The suite uses the native Node.js test framework, synthetic security fixtures, temporary filesystem workspaces, and structured YAML workflow inspection.

### 17.1 Publication Security Test Coverage

| Test IDs | Coverage | Test count |
| --- | --- | ---: |
| PSC-001–002 | Security configuration | 2 |
| PSC-003–011 | Trusted execution validation | 9 |
| PSC-012–015 | Sensitive content detection | 4 |
| PSC-016–022 | Publication file security | 7 |
| PSC-023–027 | Historical archive integrity | 5 |
| PSC-028 | Failed-test publication eligibility | 1 |
| PSC-029–037 | Allure attachment security | 9 |
| PSC-038–040 | Official suite artifact security | 3 |
| PSC-041–050 | Workflow permission security | 10 |
| PSC-051–062 | Trusted execution and artifact isolation | 12 |
| PSC-063–072 | Trusted release source and commit ancestry | 10 |
| PSC-073–076 | Release source configuration enforcement | 4 |
| PSC-077–090 | Historical archive security and integrity | 14 |
| PSC-091–112 | Later existing publication safeguards (refer to test definitions for exact scenarios) | 22 |
| PSC-113–118 | Dedicated result publication and normalized artifact security | 6 |
| **Expected inventory through PSC-118** | | **118** |

Confirm actual discovery and execution results; inventory does not establish that all tests passed.

### 17.2 Workflow Permission Regression Tests

Publication security regression tests verify the
permission boundaries of the official reporting
workflow and reusable official QA suite workflow.

| Test ID | Validation |
| --- | --- |
| PSC-041 | Official workflow defaults to read-only permissions |
| PSC-042 | Execution validation uses read-only permissions |
| PSC-043 | Official End-to-End execution uses read-only permissions |
| PSC-044 | Official Reporting Integration uses read-only permissions |
| PSC-045 | Official Reporting Portal uses read-only permissions |
| PSC-046 | Aggregation uses read-only permissions |
| PSC-047 | Historical retention uses only authorized permissions |
| PSC-048 | Publication uses only authorized permissions |
| PSC-049 | Reusable official suite uses read-only permissions |
| PSC-050 | Reporting workflows prohibit unauthorized permission escalation |

Workflow configuration is parsed as YAML to ensure
that permission validation is based on structured
configuration rather than text matching.

Run the security regression tests using:

    npm run test:publication-security

Permission regression tests are also included in
the approved framework unit test execution.

These tests validate repository workflow configuration.
Repository rulesets, environment protection, and
runtime authorization must be verified separately.

### 17.3 Deployment Ownership Regression Tests

Additional security workflow regression tests are maintained in:

```text
.github/scripts/tests/pages-deployment-ownership.test.js
```

| Test ID | Validation |
| --- | --- |
| PDO-017 | Allure attachment validation ordering |
| PDO-018 | Suite artifact security validation ordering |
| PDO-019 | Mandatory artifact security upload guards |
| PDO-020 | Security validation failure enforcement |
| PDO-021 | Official checkout credential protection |
| PDO-022 | Final suite security enforcement |

### 17.4 Reporting Portal Evidence Tests

Reporting Portal attachment protection tests are maintained in:

```text
.github/scripts/tests/reporting-portal-results.test.js
```

Tests PRR-021 through PRR-026 cover:

- Public reporting attachment exclusion
- Regular execution attachment preservation
- Missing attachment handling
- Malformed attachment handling
- Evidence path isolation
- Failed-test outcome and metric preservation

### 17.5 Local Test Execution

Run publication security tests:

```powershell
npm run test:publication-security
```

Run deployment ownership regression tests:

```powershell
node --test .github/scripts/tests/pages-deployment-ownership.test.js
```

Run Reporting Portal evidence tests:

```powershell
node --test .github/scripts/tests/reporting-portal-results.test.js
```

Run repository syntax validation:

```powershell
npm run validate:syntax
```

Run the complete approved unit test suite:

```powershell
npm run test:unit
```

### 17.6 Platform-Specific Considerations

Symbolic link tests may be skipped on Windows when symbolic link creation permissions are unavailable.

The symbolic link protection scenario must also be verified on a Linux CI runner.

Security test fixtures must use synthetic credentials and must not modify actual published reports or persistent historical reporting branches.

### Pages Deployment Ownership Regression Tests

The Pages deployment ownership regression suite verifies that the official reporting workflow remains the authoritative owner of GitHub Pages publication.

Test file:

`.github/scripts/tests/pages-deployment-ownership.test.js`

The regression suite validates:

- Exclusive GitHub Pages deployment ownership.
- Removal of legacy deployment mechanisms.
- Shared deployment concurrency.
- Official execution eligibility.
- Trusted execution and release source authorization.
- Mandatory publication evidence validation.
- Historical archive integrity validation.
- Final publication security validation.
- Secure Allure attachment handling.
- Secure suite artifact publication.
- Restricted credential persistence.
- Mandatory security conditions for Pages deployment.
- Mandatory security conditions for recovery artifact uploads.
- Protected historical Allure persistence.
- Restricted historical Git file staging.
- Prohibition of historical force pushes.
- Public reporting mode.
- GitHub Pages environment configuration.
- Non-blocking security diagnostics.

Publication security failures prevent Pages deployment, recovery artifact publication, and historical Allure persistence.

Security diagnostic uploads do not override mandatory publication security validation.

These regression tests verify repository-controlled workflow configuration. Live GitHub repository rulesets, deployment environment restrictions, and access permissions require independent verification.

The tests do not replace runtime publication security validation.

## 18. Security Limitations

Automated publication security controls reduce exposure risk but do not guarantee the detection of every possible sensitive value.

Known limitations include:

- Pattern-based credential detection may produce false positives or false negatives.
- Binary asset hash verification does not independently determine whether an asset contains sensitive information.
- Inline workflow scanner tests depend on workflow structure.
- Static permission tests do not independently verify runtime authorization.
- Repository rulesets and deployment environment protection require separate verification.
- Public reporting restrictions do not automatically sanitize all error messages or application logs.
- The combined publication job retains repository write and Pages deployment permissions.

Manual security review remains necessary.

## 19. Implementation and verification status

This document defines repository security requirements and regression coverage. Do not treat documented requirements or test inventories as proof that a GitHub Actions run completed successfully.

| Control | Verification requirement |
|---|---|
| Trusted execution, release ancestry and artifact isolation | Review workflow guards and validate authorized and rejected execution contexts |
| Public reporting restrictions and artifact security | Verify runner evidence and mandatory upload guards |
| Dedicated individual result evidence | Reconcile native evidence, validate normalized artifacts and check both staged datasets |
| Archive integrity and final Pages security | Verify rejection of unsafe or tampered publication evidence |
| Workflow permissions | Run structured workflow tests and review permission scopes |
| Repository rulesets, Pages environment and visibility | Independently inspect live GitHub settings |
| Notification authorization | Recheck credential availability, fork and Dependabot handling separately |

Update verification status only after the relevant tests and live checks have completed.

## 20. Security Maintenance Guidelines

Future changes to the reporting pipeline must:

- Preserve trusted execution restrictions.
- Maintain minimum necessary workflow permissions.
- Avoid exposing sensitive execution evidence.
- Preserve historical archive integrity.
- Maintain mandatory security validation before publication.
- Include regression tests for new security controls.
- Update this documentation when publication security policies change.

Security validation must not be disabled solely to resolve workflow failures.

Any proposed security exception must be reviewed, justified, and documented before implementation.

## Repository Access Controls

Repository-level security controls complement the
automated publication security validation process.

### GitHub Actions Permissions

- Default workflow permissions are read-only.
- Write permissions are explicitly assigned to authorized jobs.
- Automated pull request creation and approval are disabled
  unless explicitly required.
- External contributor workflow execution requires approval.

### GitHub Pages Deployment

- GitHub Actions is the authoritative deployment source.
- The github-pages environment restricts deployment
  to the main branch and approved release-tag patterns.
- Published reports must contain public-safe information only.
- Independent branch-based Pages deployment is prohibited.

### Branch and Tag Protection

The repository security policy requires protection for:

- main
- qa-reporting-history
- qa-allure-history
- Official release tags matching v*

The main branch requires pull request-based changes
and applicable validation checks.

Historical reporting branches prohibit force pushes
and unauthorized deletion while permitting legitimate
automated historical persistence.

Existing release tags must not be modified or deleted
without authorization.

### Code Ownership

The .github/CODEOWNERS file identifies responsible
owners for security-sensitive workflows, reporting
utilities, configuration, tests, and documentation.

### Repository Security Verification

Repository access controls must be verified directly
in GitHub settings.

Local regression tests verify repository-controlled
configuration but do not independently confirm live
GitHub ruleset enforcement.

### Repository Security Features

Where supported, the repository enables:

- Dependency graph
- Dependabot alerts
- Dependabot security updates
- Secret scanning
- Secret scanning push protection

Repository security settings must be reviewed whenever
deployment permissions, reporting workflows, or
historical storage mechanisms change.

### Individual Test Result Evidence Protection

Normalized individual test result evidence must be
validated before reusable official suite artifacts
are uploaded.

The validation checks execution identity, supported
runner and status values, normalized result structure
and reconciliation with official suite metrics.

The authoritative publication workflow must generate
and independently verify the dedicated suite result
dataset before public security inspection. Normalized
records are independently reconciled against native
Playwright JSON or structured Node.js result evidence,
including identities, counts, statuses and durations.

Unsuccessful individual result validation, dedicated
dataset generation or dedicated dataset verification
must prevent the corresponding protected publication
operations.

Deployment ownership regression tests enforce these
workflow requirements.

## Dedicated Suite Result Publication Security

Dedicated test suite result views are protected by
security validation at two stages of official reporting.

### Normalized Suite Artifact Security

Before official suite artifacts are uploaded, the
suite artifact security scanner inspects the generated
individual-test-results.json file.

Sensitive content must prevent artifact publication.

Ordinary failed-test results remain eligible when their
execution identity, evidence and security checks are valid.

### Final Publication Security

The staged data/suite-result-views.json dataset is
included in the final publication security inspection.

The dataset must not contain:

- GitHub access tokens.
- Bearer tokens.
- Private key content.
- Other prohibited sensitive information.

Only approved public test metadata may be projected into
dedicated result views. The reviewed catalog is maintained
in `.github/config/public-test-catalog.json`. Unknown tests
use generic public-safe metadata; unapproved associated IDs
must not be exposed. The public projection does not contain
raw test errors, private titles or paths, assertion payloads,
stack traces, environment secrets or unapproved attachments.
The normalized artifacts are also scanned; review originals
and complete detailed HTML report trees independently.

### Regression Coverage

| Test ID | Security scenario |
|---|---|
| PSC-113 | Accepts safe dedicated result data |
| PSC-114 | Rejects GitHub token content |
| PSC-115 | Rejects bearer token content |
| PSC-116 | Rejects private key content |
| PSC-117 | Rejects sensitive normalized artifacts |
| PSC-118 | Accepts safe normalized artifacts |

These tests use synthetic security fixtures and
temporary workspaces.

Security scanning does not replace execution identity,
schema, metric reconciliation or publication evidence
validation.

A failed mandatory security validation prevents the
new publication from proceeding.
## Notification eligibility and Dependabot

Slack notification delivery must be restricted to authorized workflow executions with available credentials. Dependabot-triggered and external-fork workflows, cancelled runs and runs without required credentials should skip delivery. Skipping notification delivery must not bypass automation, reporting validation, Quality Gates or release governance.

This policy is independent of dedicated suite result publication. Dependabot/Slack credential handling and notification delivery require separate verification; do not infer a bot fix from successful reporting tests.

## Related documentation

- [Dedicated Suite Result Views](suite-result-views.md)
- [GitHub Pages Deployment](github-pages-deployment.md)
- [Reporting Integration Test Matrix](reporting-integration-test-matrix.md)

## Historical Execution Reporting Publication Security

### Security Objective

Historical execution and release reporting must not introduce unauthorized publication paths, expose unapproved historical data, weaken existing publication controls, or publish inconsistent historical reporting evidence.

Historical execution reporting is subject to the same trusted execution, publication eligibility, evidence validation, archive integrity, and security requirements as other official reporting components.

### Trusted Historical Data Sources

Historical execution reporting must use validated official historical records and approved archived reporting evidence.

Supported official execution types are:

| Execution Type | Authorized Source |
|---|---|
| SCHEDULED | Authorized scheduled execution from the trusted main branch |
| RELEASE_TAG | Authorized release-tag execution satisfying trusted source validation |

Pull request, ordinary push validation, and manual execution results must not be represented as official historical reporting records unless explicitly authorized by the publication policy.

### Execution Identity Protection

Historical reporting must preserve and validate applicable execution identity fields, including:

- Repository identity.
- Publication ID.
- Workflow run ID.
- Workflow run attempt.
- Commit SHA.
- Execution type.
- Release tag.

Archived detailed report links must correspond to the correct historical execution and test suite.

A report from another execution or rerun attempt must not be substituted for an unavailable historical archive.

### Public Dataset Protection

The historical execution dataset must contain only approved public reporting information.

The dataset must not expose:

- Authentication credentials.
- Access tokens.
- Repository secrets.
- Sensitive environment variables.
- Unapproved test attachments.
- Sensitive raw execution logs.
- Unauthorized filesystem paths.
- Unapproved external report destinations.

Existing publication security validation remains responsible for inspecting the staged public reporting website.

### Historical Archive Link Protection

Historical detailed report links must reference approved archived report locations.

Historical reporting must reject unsafe or inconsistent archive links, including:

- JavaScript URLs.
- Unauthorized external URLs.
- Absolute filesystem paths.
- Path traversal references.
- Links associated with incorrect execution identities.
- Links associated with incorrect workflow run attempts.
- Links associated with incorrect test suites.

When an approved archive is unavailable, the reporting interface must display an explicit unavailable state rather than substituting an unrelated report.

### Mandatory Publication Security Conditions

Historical dataset generation and verification must complete successfully before protected publication operations can proceed.

Required workflow conditions:

```yaml
steps.generate_historical_execution_views.outcome == 'success' &&
steps.verify_historical_execution_views.outcome == 'success' &&
```

These conditions protect:

| Protected Operation | Required |
|---|---|
| GitHub Pages artifact upload | Generation and verification |
| Historical publication recovery upload | Generation and verification |
| GitHub Pages deployment | Generation and verification |
| Historical Allure persistence | Generation and verification |

Historical reporting conditions supplement existing publication security requirements.

They must not replace trusted execution authorization, evidence validation, archive integrity validation, superseded execution protection, or deployment success requirements.

### Failure Bypass Prevention

Historical dataset generation and verification must not use:

```yaml
continue-on-error: true
```

Command failures must not be suppressed using shell fallback expressions such as:

```bash
|| true
```

or:

```bash
|| exit 0
```

Mandatory publication conditions must not introduce alternative logical branches that bypass historical dataset validation.

### Staged Dataset Integrity Verification

The historical dataset verification command is:

```bash
node .github/scripts/reporting/generate-historical-execution-views.mjs --check
```

Verification must detect differences between the staged dataset and the expected dataset reconstructed from validated source evidence.

Verification must not overwrite or silently repair inconsistent staged reporting data.

The staged historical dataset must also pass existing publication security validation before artifact upload and deployment.

### Security Failure Handling

| Security Scenario | Required Behavior |
|---|---|
| Invalid historical execution identity | Reject dataset. |
| Corrupted historical source evidence | Reject dataset. |
| Unsafe historical archive URL | Reject invalid dataset or prevent unsafe link publication. |
| Incorrect archive execution association | Reject association. |
| Historical dataset is a symbolic link | Block publication. |
| Historical dataset generation fails | Block publication. |
| Historical dataset verification fails | Block publication. |
| Sensitive content is detected | Block publication. |
| Existing publication security validation fails | Block publication. |
| Approved archive is unavailable | Display unavailable state. |

### Final Publication Enforcement

The final publication enforcement step must receive and validate:

```yaml
HISTORICAL_VIEWS_GENERATION_OUTCOME: ${{ steps.generate_historical_execution_views.outcome }}
HISTORICAL_VIEWS_VERIFICATION_OUTCOME: ${{ steps.verify_historical_execution_views.outcome }}
```

Both required outcomes must equal `success`.

An unsuccessful required outcome must result in failed final publication enforcement.

### Security Diagnostics

Historical dataset generation and verification outcomes must be included in the unified publication summary and publication security summary.

Diagnostics must identify historical reporting validation failures without exposing sensitive source evidence or unauthorized reporting information.

### Security Regression Testing

Historical execution workflow security is covered by HEW-001 through HEW-012 in:

```text
.github/scripts/tests/pages-deployment-ownership.test.js
```

The historical execution dataset generator and frontend contract are additionally protected by dedicated historical reporting regression tests.

Existing publication security, deployment ownership, archive integrity, and trusted source regression tests must remain enabled.

### Security Boundaries

Historical execution reporting does not modify:

- Trusted repository configuration.
- Trusted workflow configuration.
- Trusted main branch ancestry requirements.
- Official execution eligibility policy.
- Publication security policy.
- Historical retention authorization.
- GitHub Pages deployment ownership.
- Application release governance policy.

The historical reporting feature extends reporting visibility without weakening existing security boundaries.

### Historical Execution Dataset Security

The historical execution dataset (`data/historical-executions.json`) is subject to the existing public publication security policy.

Historical execution dataset generation and staged dataset verification are mandatory prerequisites for:

- GitHub Pages artifact upload.
- Publication recovery artifact upload.
- GitHub Pages deployment.
- Historical detailed report persistence.

The publication security scanner inspects historical execution datasets for prohibited sensitive content before publication.

#### Historical Execution Security Regression Coverage

| Test ID | Validation |
|---|---|
| PSC-119 | Safe historical execution datasets are permitted |
| PSC-120 | GitHub token content in historical datasets is rejected |
| PSC-121 | Private key content in historical datasets is rejected |

Existing publication security tests PSC-089, PSC-090, and PSC-094 through PSC-097 enforce the updated mandatory publication conditions, including historical execution dataset generation and verification.

Historical execution reporting does not bypass repository authorization, archive integrity validation, publication security validation, or deployment ownership protections.