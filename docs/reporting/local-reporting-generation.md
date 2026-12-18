# Local Reporting Generation

> Release: v0.8.0 | Environment: Windows PowerShell, Node.js 22 (CI baseline)

## Description

Provides prerequisites, PowerShell commands, adapter testing, Playwright execution, report generation order, local website hosting and validation procedures.
Designed for contributors using Windows and PowerShell.

### Purpose

Local execution, report generation and website validation

### Target Audience

Contributors, QA engineers

## 1. Prerequisites

Run commands from the repository root. Install Node.js, npm and Git; use the repository's lockfile and Playwright configuration. Ensure the JSON reporter writes `playwright-report/results.json` and the quality gate/governance configuration files are present. Configure the target test environment using the repository's normal settings.

```powershell
npm ci
npx playwright install
```

## 2. Run reporting adapter tests

```powershell
node --test .github/scripts/reporting/generate-dashboard-data.test.js .github/scripts/reporting/generate-dashboard-data.integration.test.js
```

These tests use fixtures and do not require browser execution. Resolve failures before generating actual reports. Fixture-based component tests are not an end-to-end website test.

## 3. Generate fresh Playwright results

```powershell
Remove-Item 'playwright-report/results.json' -ErrorAction SilentlyContinue
npx playwright test --project=chromium --grep-invert '@skip'
Test-Path 'playwright-report/results.json'
```

For a smaller run, add `--grep '@smoke'`. Failed tests can still produce valid JSON. If the file is absent or malformed, stop and investigate. Do not use stale results from another run.

## 4. Generate reports in dependency order

The following PowerShell sequence removes only generated root datasets, not configuration files or historical baselines. It stops on generator errors.

```powershell
$results = Get-Content 'playwright-report/results.json' -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
if ($null -eq $results.suites) { throw 'Invalid Playwright results: suites missing.' }

$generated = @(
    'analytics.json', 'risk-analysis.json', 'application-health.json',
    'quality-scoring-dashboard.json', 'notification-data.json',
    'quality-gates.json', 'release-readiness.json',
    'release-recommendations.json', 'release-governance.json'
)
foreach ($file in $generated) {
    if (Test-Path $file) { Remove-Item $file -ErrorAction Stop }
}

$scripts = @(
    'analytics/generate-analytics.js',
    'analytics/generate-risk-report.js',
    'analytics/evaluate-quality-gates.js',
    'analytics/generate-release-governance.js',
    'analytics/generate-quality-scoring-dashboard.js',
    'analytics/generate-breakdown.js',
    'reporting/generate-notification-data.js',
    'reporting/generate-dashboard-data.js'
)
foreach ($script in $scripts) {
    node ".github/scripts/$script"
    if ($LASTEXITCODE -ne 0) { throw "Generator failed: $script" }
}
```

If the optional `generate-local-reports.ps1` helper has been implemented, it can replace the manual generator sequence. This process does not update historical baselines, send Slack notifications or enforce deployment policies. Local CI-specific metadata may be N/A; historical stability may be unavailable. Do not fabricate workflow run IDs to satisfy publication checks.

## 5. Inspect normalized data

```powershell
$d = Get-Content 'site/data/dashboard.json' -Raw | ConvertFrom-Json
$d.metrics
$d.availability
$d.metricAvailability
$d.execution
$d.qualityIntelligence
$d.releaseGovernance
$d.sourceErrors
```

Verify that counts match the consolidated quality dashboard, zero values remain zero, missing metrics are null, and governance authorization flags are false. Review unavailable sources and explanations. Local data need not satisfy main-push identity requirements.

## 6. Start the portal

```powershell
npx --yes http-server site -p 8080 -c-1
```

Alternatively, if Python is installed: `python -m http.server 8080 --directory site`.

Open <http://localhost:8080>. Do not use `file://` because browser fetch restrictions may prevent loading JSON. Inspect the browser Console and Network tabs; `data/dashboard.json` should return HTTP 200. Stop the server with Ctrl+C.

## 7. Verification checklist

- [ ] Execution counts, rates and quality scores match the JSON.
- [ ] Zero and unavailable values render differently.
- [ ] Duration and execution timestamp are accurate when available.
- [ ] Application/module tables and filters work.
- [ ] Gate results, readiness, recommendation and governance remain distinct.
- [ ] Charts handle empty/unavailable data and responsive layouts.
- [ ] Keyboard navigation and accessible labels work.
- [ ] No deployment authorization actions are present.
- [ ] No sensitive generated data is committed or published.

See [troubleshooting](dashboard-troubleshooting.md) if any check fails.
## Official history (Ticket 10)

Historical trend generation is read-only with respect to `history/previous-summary.json`. A missing history file means no baseline. Local runs and validation workflows only generate trend outputs, never official records. See [Official Historical Test Trend Collection](official-historical-trend.md).

## Persistent historical storage (Ticket 11)

The Ticket 11 store is retrieved as a validated local snapshot. Local generation uses the active runs projection and never changes the storage branch. See [Persistent Historical Reporting Storage](persistent-historical-storage.md).

## Detailed HTML reports

The two Playwright configurations use QA_ALLURE_RESULTS_DIR for official runs
and separate local Allure result folders. For pinned dependencies, report
generation commands and fixture-based Node HTML verification, see
[Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md).
Local executions cannot publish official Pages reports.