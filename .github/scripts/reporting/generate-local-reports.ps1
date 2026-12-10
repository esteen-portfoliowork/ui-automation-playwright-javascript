# ============================================================
# LOCAL QA REPORTING GENERATION
# ============================================================
#
# Generates reporting datasets from an existing Playwright
# JSON results file.
#
# This script does not execute Playwright tests.
# It does not enforce deployment authorization.
# It does not send Slack notifications.
# It does not update historical execution records.
#
# ============================================================

$ErrorActionPreference = "Stop"

# Resolve the repository root from this script's location.
$Root = (Resolve-Path (
    Join-Path $PSScriptRoot "../../.."
)).Path

Push-Location $Root

try {

    # --------------------------------------------------------
    # Validate Playwright results before generating reports.
    # --------------------------------------------------------

    $ResultsPath = "playwright-report/results.json"

    if (-not (Test-Path $ResultsPath)) {
        throw "Playwright results.json is missing. Run Playwright first."
    }

    # Verify that the results file contains valid JSON.
    $Results = Get-Content $ResultsPath -Raw |
        ConvertFrom-Json

    if ($null -eq $Results -or $null -eq $Results.suites) {
        throw "Invalid Playwright results structure."
    }

    # --------------------------------------------------------
    # Remove previous generated reporting files.
    #
    # This prevents stale reports from being consumed if a
    # generator fails during the current execution.
    # --------------------------------------------------------

    $GeneratedFiles = @(
        "analytics.json",
        "risk-analysis.json",
        "release-readiness.json",
        "release-recommendations.json",
        "quality-gates.json",
        "release-governance.json",
        "quality-scoring-dashboard.json",
        "application-health.json",
        "notification-data.json"
    )

    foreach ($File in $GeneratedFiles) {

        if (Test-Path $File) {
            Remove-Item $File -Force
        }
    }

    # --------------------------------------------------------
    # Execute each reporting generator.
    # Stop immediately if a generator fails.
    # --------------------------------------------------------

    function Invoke-ReportGenerator {

        param (
            [string]$Name,
            [string]$Script
        )

        Write-Host ""
        Write-Host "Generating $Name..." -ForegroundColor Cyan

        & node $Script

        if ($LASTEXITCODE -ne 0) {
            throw "$Name generation failed."
        }

        Write-Host "$Name completed." -ForegroundColor Green
    }

    # --------------------------------------------------------
    # Reporting dependency order.
    # --------------------------------------------------------

    Invoke-ReportGenerator `
        "Analytics" `
        ".github/scripts/analytics/generate-analytics.js"

    Invoke-ReportGenerator `
        "Risk Analysis and Release Readiness" `
        ".github/scripts/analytics/generate-risk-report.js"

    Invoke-ReportGenerator `
        "Quality Gates" `
        ".github/scripts/analytics/evaluate-quality-gates.js"

    Invoke-ReportGenerator `
        "Release Governance" `
        ".github/scripts/analytics/generate-release-governance.js"

    Invoke-ReportGenerator `
        "Quality Scoring Dashboard" `
        ".github/scripts/analytics/generate-quality-scoring-dashboard.js"

    Invoke-ReportGenerator `
        "Application and Module Breakdown" `
        ".github/scripts/analytics/generate-breakdown.js"

    Invoke-ReportGenerator `
        "Notification Data" `
        ".github/scripts/reporting/generate-notification-data.js"

    # --------------------------------------------------------
    # Display generated reporting files.
    # --------------------------------------------------------

    Write-Host ""
    Write-Host "Generated reporting files:" -ForegroundColor Cyan

    foreach ($File in $GeneratedFiles) {

        if (Test-Path $File) {

            Get-Item $File |
                Select-Object Name, Length, LastWriteTime

        } else {

            Write-Warning "$File was not generated."
        }
    }

    Write-Host ""
    Write-Host "Local reporting generation completed." `
        -ForegroundColor Green

} finally {

    # Restore the original terminal working directory.
    Pop-Location
}

# ============================================================
# CODE
# ============================================================
#
# powershell -NoProfile -File ".github/scripts/reporting/generate-local-reports.ps1"
# 
# Step 1: Execute tests
# npx playwright test --grep-invert "@skip"

# Step 2: Generate reporting datasets
# powershell -NoProfile -File ".github/scripts/reporting/generate-local-reports.ps1"

# Step 3: Generate website dashboard data
# node .github/scripts/reporting/generate-dashboard-data.js
#
# ============================================================