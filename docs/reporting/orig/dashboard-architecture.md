# QA Dashboard Architecture

> Release: v0.8.0 | Component: QA Reporting Portal | Contract: 1.0.0 (target)

## Description

Covers system architecture, component responsibilities, reporting data flow, GitHub Pages integration, architectural principles, security and maintainability.
Includes a Mermaid architecture diagram.

### Purpose

System design, components, data flow and architectural decisions

### Target Audience

Architects, developers, QA leads

## 1. Purpose and scope

The portal presents Playwright execution results, quality intelligence, risk analysis and release governance through a static GitHub Pages website. It is an informational reporting system, not a deployment approval system. Legacy dashboard analytics remain separate from the official detailed report publication described below.

## 2. System context

```mermaid
flowchart TD
    A[Playwright execution] --> B[playwright-report/results.json]
    B --> C[Reporting and analytics generators]
    C --> D[Nine reporting datasets]
    D --> E[Centralized dashboard adapter]
    E --> F[site/data/dashboard.json]
    F --> G[Publication validation]
    G --> H[qa-dashboard-data artifact]
    H --> I[GitHub Pages workflow]
    I --> J[Static QA Reporting Portal]
```

## 3. Component responsibilities

| Component | Responsibility |
|---|---|
| `core/test-data.js`, `core/metrics.js` | Normalize results and calculate execution metrics |
| `core/quality-scoring.js` | Existing quality and risk scoring rules |
| `scripts/analytics/` | Analytics, risk, gates, governance, quality dashboard and breakdown reports |
| `scripts/reporting/generate-notification-data.js` | Execution metadata and notification dataset |
| `scripts/reporting/generate-dashboard-data.js` | Read, validate and normalize reporting sources |
| `site/data/dashboard.json` | Frontend data boundary |
| `site/index.html` | Semantic page structure |
| `site/assets/css/styles.css` | Responsive presentation |
| `site/assets/js/app.js` | Fetch, format, render and filter data |

Script paths in this table are relative to `.github/` unless prefixed with `site/`.

## 4. Design principles

- Centralize metric calculations in reporting generators. The adapter maps values; the browser formats them and draws visualizations.
- Preserve zero as a valid value; represent unavailable numeric data as `null` and display `N/A`.
- Distinguish source availability from individual metric availability.
- Keep execution timestamps separate from dashboard generation and website deployment timestamps.
- Keep score-based release readiness, Quality Gate evaluation, policy recommendation and governance distinct.
- Never authorize or automatically initiate application deployment from the portal.

## 5. Publication architecture

The original, now superseded Phase 8 deployment design used two workflows. `playwright-test.yml` generates reports, validates the normalized dashboard and uploads `qa-dashboard-data` on trusted main-branch pushes. `deploy-pages.yml` is intended to consume the artifact from the originating completed workflow run, validate its identity and publish `site/` using GitHub Pages actions. The Pages workflow needs `contents: read`, `actions: read`, `pages: write` and `id-token: write` at the appropriate scope.

A valid report from a failed application test run or failed Quality Gate is eligible for website publication. Invalid or missing datasets must not replace the existing website. Application release enforcement remains independent of website publication.

The last reviewed producer workflow contains generation, validation and upload steps. The final consumer workflow, stale-run protection and manual/site-only deployment behavior must be confirmed against the current repository before claiming end-to-end completion.

## 6. Security and reliability

Publish only curated, non-sensitive reporting fields. Do not publish raw notification payloads, tokens, private URLs, exception records or personal information. Review free-text reasons and test/module names before publishing to a public site. Restrict privileged workflow execution to trusted repository runs. Validate source run identity, counts and governance flags before publication. Run identity alone does not establish that every input report belongs to the same run; clean generated files and use a shared execution manifest when available.

## 7. Validation and maintenance

Run adapter unit and fixture-based component tests before browser execution. Verify actual JSON mappings, missing and zero values, responsive layouts, keyboard navigation and deployment artifact retrieval. Keep the contract and source mapping synchronized when generators change. Treat breaking field changes as contract changes.

## Related documentation

- [Dashboard data contract](dashboard-data-contract.md)
- [Reporting source mapping](reporting-source-mapping.md)
- [Local reporting generation](local-reporting-generation.md)
- [Troubleshooting](dashboard-troubleshooting.md)
## Official multi-suite contract extension (Ticket 08)

The legacy application dashboard generator remains available for regular CI artifacts; its Pages consumer is disabled. Official suite execution produces three runner-specific standardized reports that expose a common versioned summary. The aggregation boundary validates each summary before including it in the unified manifest. Historical retention and publication of the combined data remain separate stages.

```mermaid
flowchart TD
    A[Official execution context] --> B[End-to-End suite]
    A --> C[Reporting Integration suite]
    A --> D[Reporting Portal suite]
    B --> E[Standardized E2E report]
    C --> F[Standardized Integration report]
    D --> G[Standardized Portal report]
    E --> H[Common summary contract validation]
    F --> H
    G --> H
    H --> I[Multi-suite manifest]
    I --> J[Future unified dashboard and history]
```

See [Unified Test Suite Reporting Data Contract](unified-suite-reporting-contract.md).

## Official historical trend storage

The official reporting pipeline retains one E2E historical record per eligible, complete scheduled or stable release-tag workflow run on the dedicated `qa-reporting-history` branch. Ordinary validation workflows read the snapshot; trend and risk generators never append official history. See [Official Historical Test Trend Collection](official-historical-trend.md).

## Persistent historical storage (Ticket 11)

Ticket 11 introduces a versioned canonical store with an integrity checksum, retained archives, permanent run identity index and a bounded active trend projection. See [Persistent Historical Reporting Storage](persistent-historical-storage.md).

## Release Archive Architecture

The release archive layer consumes validated official execution manifests through the existing historical record builder.

The archive pipeline consists of:

1. Official release-tag execution.
2. Independent execution of all supported QA suites.
3. Unified execution manifest validation.
4. Multi-suite historical record generation.
5. Release archive identity and integrity validation.
6. Durable Git-based persistence.
7. Public release archive catalog generation.
8. GitHub Pages reporting portal presentation.

Release archive persistence shares the existing historical storage concurrency protection.

The archive layer does not modify the Test Stability Index calculation, Quality Gate thresholds, Release Governance decisions, or deployment authorization policies.

## Official detailed report publication

`official-reporting.yml` now owns the sole Pages deployment path. After the
three isolated suite runs, validated manifest and durable history/catalog
retention, a separate job checks eligibility, current-attempt identity and
complete HTML evidence. It stages both Allure report trees and the dedicated
Node HTML report with fixed project-relative paths and a curated report catalog.
The frontend renders report links independently of legacy dashboard analytics.
See [Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md).

## Historical Detailed Reporting Architecture

Historical detailed reports are maintained separately
from structured historical analytics.

The qa-reporting-history branch stores structured
historical execution metrics.

The qa-allure-history branch stores retained detailed
HTML reports and suite-specific Allure history.

The official reporting pipeline restores compatible
Allure history before generation and publishes the
latest reports together with retained historical
snapshots.

Historical report availability is independent of
the availability of legacy dashboard metrics.

## Unified GitHub Pages Deployment Architecture

The Official Reporting Execution workflow is the
single authoritative website deployment mechanism.

Dashboard assets, validated reporting datasets,
detailed suite reports, and historical report
archives are packaged together.

The complete publication artifact is validated
before GitHub Pages deployment.

Regular validation workflows remain independent
from official website publication.

Persistent reporting storage branches provide
historical data and report archives but do not
serve as independent deployment sources.

## Centralized Multi-Suite Dashboard

The QA Reporting Portal presents official execution
results from three independent automated test suites:

- End-to-End
- Reporting Integration
- Reporting Portal

The official execution overview consumes
multi-suite-dashboard.json.

Existing End-to-End application analytics continue
to consume dashboard.json.

The separation prevents Reporting Integration and
Reporting Portal metrics from influencing application
quality, risk, and release governance calculations.

Both reporting datasets are validated before
official GitHub Pages deployment.