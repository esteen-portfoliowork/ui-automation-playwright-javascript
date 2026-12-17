# Official Historical Test Trend Collection

## Purpose

Only scheduled executions and newly created stable release tags (vMAJOR.MINOR.PATCH) may retain official history. Centralized publication eligibility is necessary but not sufficient: the current-attempt unified manifest must be complete, validated and reporting-ready. A completed test failure is valid; a runner error, missing report, cancelled or skipped suite, zero executed tests, or inconsistent identity is not.

History currently describes the application End-to-End suite. Integration and portal results remain in the multi-suite manifest; their counts are not mixed into existing E2E trends or Test Stability Index (TSI). The whole official execution must have valid results from all three suites before the E2E sample is retained.

## Storage and ownership

The dedicated Git branch `qa-reporting-history` holds the canonical file `history/official-history-store.json` after Ticket 11 migration. The Ticket 10 file `history/previous-summary.json` is the legacy migration source and remains the local consumer path. Branch-scoped caches are not authoritative. See [Persistent Historical Reporting Storage](persistent-historical-storage.md) for migration, schema and retention policy.

Only the `retain-official-history` job in `official-reporting.yml` writes to this branch. It reads the current-attempt manifest artifact, checks the live event/policy and identity, and commits only the canonical storage file and the one-time legacy removal. This job requires repository contents:write; the rest of the official workflow remains read-only. Configure the history branch so the repository Actions token can push without bypassing protections on main. Do not force-push, delete, or manually edit historical records.

The writer attempts a normal push, fetching and reapplying the record after conflicts up to five times; if all attempts fail the job fails. No official history write occurs during local report generation, PR, main push or manual validation. CI environment checks are defense in depth, not a security boundary: the repository write permission and workflow triggers are the actual authority.

## Data model

Each record has schemaVersion 1.0.0, suiteId end-to-end, repository, publicationId, runId, runAttempt, runNumber, runUrl, commitSha, executionType, eventName, releaseTag, browser, environment, status, total, passed, failed, flaky, skipped, passRate, failRate, flakyRate, durationSeconds, successful and generatedAt (suite completion timestamp).

Pass rate includes flaky results, as in existing analytics. Duration is stored in seconds. Zero counts are valid; zero executed tests are not valid samples. A failed E2E execution is retained with successful=false and contributes to stability history, but is not selected as a successful trend comparison baseline.

The identity for deduplication is repository + GitHub run ID (not commit SHA or tag). First valid attempt wins; retries do not add a second record. Separate scheduled runs on the same commit are independent. Records sort by completion timestamp. Ticket 11 keeps the latest 30 retained samples in the active projection, retains scheduled archives for 365 days and release archives indefinitely, and preserves minimal run identity entries after expiration. The existing stability window still applies independently.

## Consumers and local usage

Playwright Validation reads the branch snapshot without committing to it. `generate-historical-trend.js` writes historical-trend.json and historical-test-trend.md only. It can compare with the latest successful previous official run. Risk analysis reads the same snapshot for TSI. Local execution can use a copied snapshot or no history; it never appends. No automatic Pages or Allure historical publication is introduced by this ticket.

From the repo root:

    npm run validate:syntax
    node --test .github/scripts/tests/official-history.test.js
    npm run test:unit

To inspect retained data without modifying it:

    git fetch origin qa-reporting-history
    git show FETCH_HEAD:history/official-history-store.json

Use an ordinary manual validation run to verify that history is unchanged. Verify the first scheduled run and first planned stable release tag by checking the retention job, branch commit, run ID, counts, commit SHA and execution type. Rerun all jobs for an already retained execution to confirm no duplicate. Never create a production release tag solely for a test; use a dedicated sandbox repository or wait for a planned release.

## Suite-Specific Historical Trends

Official historical reporting supports independent historical series for End-to-End, Reporting Integration, and Reporting Portal executions.

Scheduled and release-tag executions can be filtered independently.

Historical comparisons require compatible execution configurations.

The existing application historical trend and Test Stability Index remain isolated from reporting integration and reporting portal test results.

See [Multi-Suite Historical Trend Segmentation](multi-suite-historical-trends.md) for historical record structure, compatibility rules, metric availability, and validation requirements.