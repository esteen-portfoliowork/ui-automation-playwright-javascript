# QA Dashboard Architecture

> Release target: v0.8.0 | Component: QA Reporting Portal | Contract: 1.0.0

## 1. Purpose and scope

The static QA Reporting Portal presents official End-to-End, Reporting Integration and Reporting Portal execution results, detailed evidence, historical reporting and existing application quality intelligence. It is informational, not a deployment approval system. The audience includes architects, QA leads and developers.

## 2. System context

```mermaid
flowchart TD
    A[Trusted scheduled or stable release-tag execution] --> B[End-to-End Playwright]
    A --> C[Reporting Integration node:test]
    A --> D[Reporting Portal Playwright]
    B --> E[Validated current-attempt suite artifacts]
    C --> E
    D --> E
    E --> F[Unified manifest]
    F --> G[Durable structured history and release catalogs]
    F --> H[Fresh Pages staging]
    G --> H
    E --> H
    H --> I[Application analytics and multi-suite dashboard]
    H --> J[Detailed report catalog and archive trees]
    I --> K[Dedicated test result views]
    J --> K
    E --> K
    L[Reviewed public metadata] --> K
    K --> M[Native evidence and staged dataset validation]
    M --> N[Publication security, supersession and deployment]
    N --> O[Static GitHub Pages portal]
    N --> P[Authorized detailed archive persistence]
    Q[Regular PR, push and manual tests] --> R[Independent validation artifacts]
```

There is one authoritative Pages publisher: `official-reporting.yml`. The earlier two-workflow legacy design, which uploaded a dashboard from a regular branch validation workflow for separate deployment, is superseded.

## 3. Component responsibilities

| Component | Responsibility |
|---|---|
| `.github/scripts/core/test-data.js`, `metrics.js` | Normalize automation evidence and calculate execution metrics |
| `.github/scripts/core/quality-scoring.js` | Existing quality and risk scoring rules |
| `.github/scripts/analytics/` | Application analytics, risk, historical trends and related reports |
| `.github/scripts/reporting/generate-notification-data.js` | Execution and notification data |
| `.github/scripts/reporting/generate-dashboard-data.js` | Legacy application dashboard adapter |
| `.github/scripts/testing/run-official-suite.js` | Isolated official execution and normalized test evidence |
| `.github/scripts/reporting/generate-multi-suite-manifest.js` | Validate suite common summaries and official identity |
| `.github/scripts/reporting/prepare-official-report-site.js` | Assemble fresh website and detailed report data |
| `.github/scripts/reporting/generate-multi-suite-dashboard.mjs` | Build centralized official metrics and validate application projection |
| `.github/scripts/reporting/generate-suite-result-views.js` | Generate and verify dedicated test-level dataset |
| `.github/config/public-test-catalog.json` | Reviewed public metadata |
| `.github/scripts/reporting/validate-publication-evidence.js` | Validate source and native runner evidence |
| `site/index.html` | Semantic HTML and navigation |
| `site/assets/js/dashboard/` | Rendering, validation, filtering and refresh |
| `site/assets/css/` | Responsive presentation |

## 4. Dataset boundaries

| Public dataset | Responsibility |
|---|---|
| `data/dashboard.json` | End-to-End application metrics and available quality analytics |
| `data/multi-suite-dashboard.json` | Official execution identity, overall and independent suite summaries |
| `data/suite-result-views.json` | Public-safe individual test results and suite-level reconciliation |
| `data/detailed-reports.json` | Validated latest detailed report links and execution identity |
| `data/release-archives.json` | Durable structured release archive catalog |

The standardized common summary remains the aggregation boundary. Each suite contributes valid runner-specific metrics to the official manifest. The centralized dashboard computes weighted overall metrics from complete suite evidence. Framework regression metrics do not affect application quality, risk, stability or release governance.

The dedicated result generator consumes normalized individual artifacts, verifies their relationship to the centralized dashboard and detailed catalog, applies approved public metadata, and builds a deterministic public projection. Repeated retries and multiple associated IDs do not inflate logical result counts. Native runner evidence is reconciled independently before publication.

The application adapter can provide verified base End-to-End metrics while richer quality, risk or governance data remains unavailable. Do not substitute fixtures or ordinary CI artifacts for authoritative official evidence.

## 5. Design principles

- Centralize reporting calculations in generators; the frontend validates, formats and presents them.
- Preserve zero; use null and N/A for unavailable values.
- Distinguish source, metric and suite availability.
- Keep generation, execution and deployment timestamps distinct.
- Keep runner-specific metrics separate and unsupported metrics unavailable.
- Preserve separate application release quality, readiness, Quality Gates, recommendations and governance.
- Keep refresh and filtering independent of application analytics and authoritative metrics.
- Preserve public-safe presentation, semantic navigation and accessible responsive design.

## 6. Publication architecture

Eligible scheduled and newly created stable release-tag executions run all three suites against a verified source commit. Each suite produces standardized summary evidence, detailed reports and normalized individual results. The reusable suite validates individual evidence and artifact security before upload.

The publication job downloads artifacts from the current workflow attempt, validates identity, stages a fresh website, and restores compatible historical archives. It validates archive integrity, generates the centralized and dedicated datasets, reconciles original runner evidence, verifies staged datasets in read-only mode, validates Pages structure and frontend contracts, and performs final security and deployment checks.

Completed ordinary failed tests are eligible when evidence is valid and safe. Infrastructure errors, invalid reporting or cancellation block protected publication. Pre-deployment rejection preserves the last valid site. Only the existing official workflow can deploy; regular validation produces independent artifacts.

See [GitHub Pages Deployment](github-pages-deployment.md) for the precise workflow ordering and recovery behavior.

## 7. Historical architecture

### Structured history

The authoritative `qa-reporting-history` branch stores versioned historical records and release summaries. Eligible official executions append validated records; regular validation and trend generators read historical snapshots. Persistent storage uses integrity checks, bounded active projections, retained archives and consistent run identity handling.

See [Official Historical Test Trend Collection](official-historical-trend.md) and [Persistent Historical Reporting Storage](persistent-historical-storage.md).

### Release archives

The release archive pipeline consumes validated stable release-tag manifests, validates release identity and integrity, persists records using the existing concurrency protections, and generates a public archive catalog. It does not change Test Stability Index, quality policy or deployment authorization.

### Historical detailed reporting

The separate `qa-allure-history` branch stores retained detailed HTML reports and suite-specific Allure history. Compatible Allure history is restored before report generation. Latest and retained report trees are staged together and subject to integrity and security validation. Authorized detailed archive persistence follows successful Pages deployment.

History branches are data stores, not independent website deployment sources. Historical report availability does not depend on application analytics availability.

## 8. Security and reliability

Restrict privileged operations to trusted repository workflows. Validate full execution identity, suite completeness, native and normalized evidence, metrics, URLs and public metadata. Never publish raw notification payloads, credentials, private paths, attachments or confidential test data in the public projection.

The final security scan covers the complete staged site, not just the dedicated JSON. Public reporting restrictions and scanner checks supplement (not replace) review of real evidence and repository access controls.

## 9. Validation and maintenance

Run the centralized unit suite, reporting integration suite, frontend contract checks and independent portal Playwright suite. Verify missing, malformed, duplicate, stale and conflicting evidence; valid zeros; accessibility; report navigation; and preservation of existing analytics. Verify actual official scheduled and release-tag publication separately from fixture tests.

Coordinate contract changes across generators, frontend, validation, public metadata and documentation.

## Related documentation

- [Dashboard Data Contract](dashboard-data-contract.md)
- [Reporting Source Mapping](reporting-source-mapping.md)
- [Unified Test Suite Reporting Data Contract](unified-suite-reporting-contract.md)
- [Centralized Multi-Suite Dashboard](multi-suite-dashboard.md)
- [Dedicated Test Suite Result Views](suite-result-views.md)
- [Multi-Suite Detailed Report Publishing](multi-suite-allure-publishing.md)
- [Local Reporting Generation](local-reporting-generation.md)
- [Dashboard Troubleshooting](dashboard-troubleshooting.md)
- [Publication Security](publication-security.md)
