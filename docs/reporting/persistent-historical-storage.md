# Persistent Historical Reporting Storage (Ticket 11)

## Authority and scope

The dedicated `qa-reporting-history` Git branch is authoritative. Its canonical file is
`history/official-history-store.json` (storage schema 2.0.0). GitHub Actions artifacts and
cache are not the authoritative historical source; Git commits remain readable independently of artifact expiration.
The stored archive consists of sanitized End-to-End summary records, not raw browser traces,
HTML, Allure reports, screenshots, credentials, or the entire unified manifest. Those evidence and
publication archives are separate work. Official eligibility and completeness checks from Ticket 10
remain in effect. Integration and portal counts are not added to E2E quality trends.

## Retention policy

The proposed defaults in `.github/config/historical-retention.json` are:
- Last 30 retained samples in the active `runs` projection, sorted by E2E completion time.
- Scheduled summary archives retained for 365 days from completion (the exact boundary is included).
- Release-tag summary archives retained indefinitely.
- Minimal run identity index entries retained indefinitely, including expired scheduled samples.
- The first valid attempt for each repository/run ID wins; later attempts remain duplicates even after expiration.

Pruning happens on every valid official write, including duplicate reruns. No scheduled sample expires
merely by reading the file. The store records the retention evaluation timestamp in `updatedAt`.
A changed policy requires a deliberate migration; older tagged workflows cannot silently revert policy.
Expired archive records are removed from the current branch snapshot, not purged from earlier Git commits.
This is operational retention, not a legal or secure deletion policy. Do not store sensitive data.
Monitor file/branch growth as releases and index entries accumulate.

## Storage format

The envelope includes schemaVersion, repository, policy, updatedAt, runIndex, archives, runs and sha256.
The record schema stays 1.0.0. Archives contain sanitized historical records, the run index keeps
identity and completion metadata, and runs is the bounded projection consumed by existing analytics.
SHA-256 covers the canonical JSON payload excluding sha256 itself (object keys sorted recursively).
It detects accidental corruption, not malicious modification by someone with write access. Structural
validation also checks record counts, identity, expiry, archive/index consistency, ordering and the trend projection.

## Migration from Ticket 10

1. Confirm the history branch exists and back up its current tip by recording the commit SHA.
2. Do not reset or recreate an existing history file. An uninitialized branch should contain the Ticket 10
   `history/previous-summary.json` with `{"runs":[]}` only when genuinely empty.
3. Merge the updated framework. The first eligible, complete official execution reads and validates the
   legacy file, applies retention, writes the v2 store and removes the legacy file in the same Git commit.
   The previous file remains available in Git history. There is no cache import.
4. When the v2 store exists, never fall back to the old file if v2 validation fails. If both files
   exist, fail and investigate. Do not rerun pre-Ticket-11 workflow revisions after migration; their old
   writer lacks the required schema and will normally fail because its old file is gone.

The Playwright Validation workflow reads either the canonical store or the legacy snapshot during rollout
and validates it before storing a local copy at `history/previous-summary.json` for existing generators.
If the branch has not been initialized, ordinary validation logs a warning and uses an empty local snapshot.
Official writes still require the configured branch and an existing valid store or migration source.
Neither the local copy nor a missing-branch fallback is published.

## Concurrent updates and recovery

Only the official retention job obtains repository contents:write; it fetches the latest branch,
validates the input and existing store, stages only the canonical store and legacy migration removal,
and pushes normally. On a conflict it fetches, resets its disposable checkout, revalidates and reapplies.
After five failed pushes it reports failure. No force push or automatic reset of remote history is allowed.
Protect the branch against force pushes and deletion while permitting the repository Actions token to commit.
If corruption is detected, stop retention, inspect Git history, and restore a verified known-good snapshot
through an audited normal commit after reviewing which newer records need reconciliation.

## Local and CI verification

`node --test .github/scripts/tests/persistent-history.test.js`

`npm run validate:syntax`

`npm run test:unit`

The tests cover migration, retention, duplicate and expired reruns, unsupported versions, checksum and
structural corruption, read compatibility, repository identity and a real two-clone local Git conflict.
The local tests do not push to GitHub. Verify the next scheduled and planned release-tag runs in Actions,
then inspect the history branch:

    git fetch origin qa-reporting-history
    git show FETCH_HEAD:history/official-history-store.json

Check schemaVersion, updatedAt, policy, archives, runIndex and runs. Re-run all jobs for an already recorded
post-migration run and verify no duplicate record. If no retention change is due, the checksum and branch
tip must remain unchanged. Confirm ordinary validation never pushes, and corrupted snapshots are rejected.

## Initial history and branch validation

Test Stability Index (TSI) requires at least three distinct eligible historical runs.
The branch-only bootstrap policy in `.github/config/quality-gates.json` is explicit:
`policy.allowHistoryBootstrapForBranchValidation` can be set to true to allow a
warning on PR and main-push validation while a verified, initialized official history
contains insufficient samples. It requires all other Quality Gates to pass,
a valid blocked governance report and no test failures. A missing branch, missing
or corrupt history, any other unavailable/failed criterion, and manual or release
validation remain strict. The canonical Quality Gate remains FAILED and Release
Governance remains REVIEW REQUIRED; neither grants release authorization.
Set the option to false to enforce the strict gate on ordinary branch validation too.

The first eligible reporting-complete official run migrates the initialized empty
legacy snapshot to the versioned store. Wait for three distinct eligible retained
runs; retries of the same run ID do not build the baseline. Never fabricate
historical data or create release tags merely to fill it. Once TSI is available,
the normal gate applies automatically. The history writer still requires all
standardized reports to be complete; actual test failures may be retained if their
reports are valid, but infrastructure or reporting failures are not valid evidence.

## Multi-Suite Historical Record Support

The persistent historical storage envelope supports both legacy End-to-End historical records and versioned multi-suite historical records.

New official historical records contain standardized historical metrics for End-to-End, Reporting Integration, and Reporting Portal executions.

All suite records are retained atomically as part of the same official execution.

Historical retention, checksum validation, run identity protection, and rerun deduplication apply to the complete multi-suite record.

Legacy historical records remain readable and are excluded from segmented historical series when complete suite metadata is unavailable.

The existing persistent storage envelope remains at schema version 2.0.0.

## Multi-Suite Persistence Validation

Each new official historical record contains the historical datasets for all three supported test suites.

The datasets are retained atomically under the same official execution identity.

Persistent storage regression tests verify that:

- All required suite datasets are retained.
- Legacy historical records remain readable.
- Missing or duplicate suite records are rejected.
- Publication identity mismatches are rejected.
- Nested historical metrics are protected by checksum validation.
- Rerun attempts do not create duplicate historical records.
- Retention removes complete expired execution records.
- Archived release records remain available outside the active historical window.

Historical trend generation occurs only after successful persistent storage validation.

## Versioned Release Archive Storage

Release-specific QA reporting records are stored independently under the `release-archives/` directory of the authoritative historical reporting branch.

Historical execution records and release archive updates use the same optimistic Git persistence mechanism.

Release archives are protected against duplicate creation, conflicting release identities, incomplete reporting data, and accidental corruption.

Scheduled historical retention does not remove release archive records.

The first valid archived execution is retained for each release version. Subsequent reruns must not replace the original archive.

See [Versioned Release QA Reporting Archives](release-archives.md) for the complete archive policy.