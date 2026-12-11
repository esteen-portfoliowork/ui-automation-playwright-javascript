# QA Dashboard Troubleshooting

> Release: v0.8.0 | Scope: adapter, local portal and GitHub Pages integration

## Description

Covers missing reporting data, incorrect metrics, unavailable scores, fixture failures, artifact download errors, GitHub Pages failures and governance safety.
Includes diagnostic commands and defect reporting guidance.

### Purpose

Common failures, diagnostic procedures and resolutions

### Target Audience

Developers, support engineers

## 1. Diagnostic order

Check the original Playwright results, reporting generator logs, normalized JSON, browser network/console, artifact upload/download, then Pages deployment logs. Diagnose the earliest failing stage rather than modifying the displayed values.

## 2. Common symptoms

| Symptom | Likely cause | Resolution |
|---|---|---|
| `MODULE_NOT_FOUND` | Missing script/fixture or incorrect path | Check committed files and run from repository root |
| All cards show N/A | Placeholder JSON, missing sources or invalid schema | Regenerate reports; inspect availability and sourceErrors |
| Zero shown as N/A | Truthiness-based formatter | Use explicit finite-number checks; retain zero |
| TSI unavailable | Insufficient valid historical data | Display upstream reason; do not fabricate a baseline |
| Execution duration includes unit tests | Start captured before framework validation | Move start capture immediately before Playwright execution |
| Incorrect timestamp | Adapter or deployment time used as execution time | Use original completion timestamp; prefer ISO UTC |
| Application health unavailable | Dedicated JSON not generated | Verify breakdown generator enhancement and fallback |
| Gate failed despite high score | Gate policy differs from score-based readiness | Inspect gate results; preserve both statuses |
| Inconsistent metrics across reports | Mixed runs, stale data or generator discrepancy | Regenerate from one fresh execution; compare sources |
| Dashboard fetch fails | file://, wrong relative path, missing file or HTTP error | Serve site over HTTP and inspect Network tab |
| Empty module chart | No valid modules or active filter excludes them | Inspect module records and reset filter |
| Artifact not found | Producer skipped, validation failed, artifact expired or wrong name/run | Inspect originating run and artifact list |
| Pages permission denied | Missing token permissions or Pages environment configuration | Check actions/pages/id-token permissions and Pages source |
| Old results displayed | Old artifact, cached page or out-of-order deployment | Compare run IDs, refresh and inspect deployment ordering |

## 3. Inspect data and run adapter tests

```powershell
Test-Path 'playwright-report/results.json'
Test-Path 'site/data/dashboard.json'
$d = Get-Content 'site/data/dashboard.json' -Raw | ConvertFrom-Json
$d.availability
$d.sourceErrors
$d.metrics
$d.execution
node --test .github/scripts/reporting/generate-dashboard-data.test.js .github/scripts/reporting/generate-dashboard-data.integration.test.js
```

If tests fail after a fixture update, compare assertions to the current fixture and contract. Do not delete a source and then dereference it in the same test. Test missing-source and unavailable-score scenarios independently. A passing fixture test does not prove real-report compatibility.

## 4. Investigate cross-report discrepancies

```powershell
$q = Get-Content 'quality-scoring-dashboard.json' -Raw | ConvertFrom-Json
$g = Get-Content 'quality-gates.json' -Raw | ConvertFrom-Json
$q.execution
$q.scores
$g.results
$d.metrics
```

Compare values from the same run. Verify counts sum to total and executed equals total minus skipped. Check generator order and input availability. Do not adjust gate thresholds or recalculate scores in the frontend to conceal discrepancies. Record persistent upstream inconsistencies as defects.

## 5. Diagnose GitHub Pages publication

In GitHub Actions, open the originating Playwright Validation run and inspect dashboard generation, validation and artifact upload. Confirm `qa-dashboard-data` contains `dashboard.json`. The intended Pages workflow downloads that artifact using the originating run ID, validates website files and dataset identity, and deploys `site/`. Verify Settings → Pages uses GitHub Actions as the source and inspect the deployment environment logs.

A failed test run can legitimately publish valid reporting data. A missing or invalid dataset must not replace the existing portal. Under the proposed main-push-only policy, PR and manual runs do not publish. If a run produces no artifact, the consumer may fail rather than deploy; the existing site should remain unchanged. Stale-run protection and independent/manual deployment behavior require confirmation in the final workflow.

## 6. Governance safety

If either `deploymentAuthorization` or `automaticDeployment` is not explicitly false in a publishable dataset, stop publication and inspect the adapter and validation steps. A GO recommendation or eligible governance status is not application deployment authorization. Never edit a generated report to bypass a gate.

## 7. Defect reporting template

Record the commit SHA, workflow run ID and attempt, environment, browser, reproduction steps, expected and actual behavior, affected dataset, sanitized logs and screenshots. Include whether the failure occurs locally, in the producer workflow or in Pages deployment. Avoid attaching secrets or private notification payloads.

## Troubleshooting

| Problem | Resolution |
|---|---|
| Filters return no modules | Reset filters and verify module records |
| Distribution chart unavailable | Verify count consistency and availability |
| Dashboard schema error | Verify the generated schema version |
| JavaScript module loading error | Check relative paths and use an HTTP server |
| Dashboard tests included in application reports | Verify testIgnore in the primary Playwright configuration |
| Dashboard refresh fails | Check HTTP response and regenerate the reporting dataset |

## Related documentation

- [Architecture](dashboard-architecture.md)
- [Data contract](dashboard-data-contract.md)
- [Source mapping](reporting-source-mapping.md)
- [Local generation](local-reporting-generation.md)