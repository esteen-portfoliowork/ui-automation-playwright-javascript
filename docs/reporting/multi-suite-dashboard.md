# Centralized Multi-Suite QA Reporting Dashboard

## Purpose

The QA Reporting Portal provides an independent official execution overview
for End-to-End, Reporting Integration, and Reporting Portal. Existing
End-to-End application analytics, module health, quality intelligence,
governance, detailed reports, release archives and historical sections
remain separate and accessible.

## Data flow and publication

The existing official reporting workflow downloads the current-attempt
unified manifest and suite artifacts, then prepares the Pages staging tree.
The dashboard generator projects the manifest's validated standardized
common summaries into `official-reporting-results/pages/data/multi-suite-dashboard.json`.
The generator verifies the source identity and rejects missing,
ineligible, duplicate, malformed or inconsistent suites.

Application analytics remain in `data/dashboard.json`. When the original
staging code supplies an unavailable dashboard, the generator populates
the base End-to-End metrics and application counts from the current
End-to-End common summary and identity-verified analytics artifact.
Only application aggregate rows are copied. Quality, risk, governance and
historical metrics not supplied by valid current sources remain unavailable.
Any richer already-available dashboard must match the official identity,
counts and application breakdown before it is preserved.

After generation, the existing evidence and Pages validation steps run.
The dashboard generator in `--check` mode reconstructs the expected
public dataset and validates the staged application dashboard before
the final security scan and Pages upload. No PR or manual test can deploy
this dataset. Only the existing eligible publication workflow deploys.

The committed local site dataset is an unavailable placeholder. Never
commit generated official evidence to that placeholder or copy a fixture
to the publication tree. Raw suite results, failure messages and
attachments are not added to the dashboard projection.

## Metrics

Each suite has independently validated total, executed, passed, failed,
skipped, pass rate, execution status and duration. Playwright summaries
also have flaky counts; node:test summaries have cancelled and todo
counts. Unsupported metrics are null and are not displayed for that runner.

The overall test count is the sum of the three suite inventories.
Its pass rate is weighted by total tests:

    (sum of passed tests + sum of Playwright flaky tests) / sum of total tests * 100

This follows the established common summary policy, including skipped
and todo tests in the denominator. Do not average the three pass-rate
percentages. Passed counts exclude flaky passes; the overall dashboard
shows Playwright-only flaky and Node-only todo/cancelled counts separately
to reconcile totals. Overall duration is not obtained by summing parallel
suite durations.

An overall PASSED execution has no failed suite; any completed ordinary
test failure yields FAILED. This is an execution outcome, not release
authorization or a quality gate decision.

## Execution metadata

Display official workflow run ID, attempt, run number, commit, execution
type and completion date (UTC). Completion is the latest suite completion
timestamp, not website deployment time. Release-tag executions display
their exact stable release tag. Scheduled executions display the highest
stable semantic-version tag reachable from the verified checkout, labelled
"Latest reachable stable tag"; it is not a claim that the tested commit
is exactly that release. If no stable tag is reachable, display N/A.
Publication checkout requires full Git history and tags.

## Missing data and refresh

The generator and deployment validators reject incomplete datasets,
preserving the last valid website. The browser still handles missing or
damaged data defensively:

- Missing file, invalid JSON or invalid root identity: unavailable.
- Missing, duplicate, foreign, malformed or inconsistent suite: that
  suite is unavailable, while trustworthy suite cards remain visible.
- Overall metrics are unavailable unless all three suite records and
  overall counts match. Never represent missing results as zero.
- Each section loads asynchronously and independently. Refresh Official
  Results clears stale values before fetching; application analytics remain
  accessible when the official summary fails and vice versa.

## Local and CI validation

Run:

    node --test .github/scripts/tests/multi-suite-dashboard.test.mjs
    npx playwright test --config=playwright.dashboard.config.js tests/reporting-portal/multi-suite-dashboard.spec.js

The Node tests use fixtures and real common summary/manifest builders;
browser fixtures are marked FIXTURE. The production generator CLI requires
GitHub Actions identity and is not a local fixture generator.

Continue to run existing detailed report, publication evidence,
deployment ownership, security, dashboard contract and browser regression
tests. Validate an actual scheduled publication and a release-tag
publication in GitHub Actions before closing the ticket.
