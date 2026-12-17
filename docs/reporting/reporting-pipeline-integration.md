# Reporting Pipeline Integration Testing

> Release: v0.8.0  
> Component: QA Reporting Platform  
> Related Issue: Ticket 08 — Validate End-to-End Reporting Pipeline Integration

## 1. Overview

Reporting pipeline integration testing validates the collaboration between Playwright execution, analytics generation, quality intelligence, release governance, notification data, dashboard normalization and website publication.

The objective is to ensure that reporting information remains accurate, consistent, traceable and reliable throughout the reporting lifecycle.

## 2. Testing Architecture

| Test Layer | Runner | Responsibility |
|---|---|---|
| Application Automation | Playwright | Application functionality |
| Reporting Unit Tests | Node.js | Individual reporting components |
| Reporting Integration Tests | Node.js | Reporting pipeline collaboration |
| Dashboard Regression Tests | Playwright | Reporting portal functionality |
| Live Publication Validation | HTTP and browser validation | GitHub Pages integration |

## 3. Controlled Execution Strategy

Reporting integration tests generate actual Playwright JSON results using deterministic execution scenarios.

Supported scenarios include successful, failed, flaky, skipped, all-skipped and mixed-result executions.

The generated results are processed by actual reporting generators rather than mocked reporting outputs.

Controlled executions must not be published as actual application reporting results.

## 4. Workspace Isolation

Each integration scenario executes inside an isolated temporary workspace.

The workspace contains copied reporting generators, required configuration, controlled Playwright results and generated reporting datasets.

Temporary workspaces are removed after test execution.

Production notification delivery, historical baseline updates and GitHub Pages publication are excluded from controlled integration testing.

## 5. Integration Test Suites

- Report Generation
- Metrics Consistency
- Quality Intelligence
- Governance Integration
- Execution Context
- Availability Integration
- Dashboard Adapter
- Notification Consistency
- Stale Artifacts

## 6. Local Execution

Install repository dependencies:

    npm ci

Execute integration tests serially:

    npm run test:reporting-integration:serial

Execute all integration tests:

    npm run test:reporting-integration

Execute a specific suite:

    node --test tests/reporting-integration/metrics-consistency.test.js

## 7. CI/CD Integration

The reporting-integration.yml workflow provides independent reporting integration validation.

The workflow supports pull requests, pushes and manual execution.

Integration test scopes and concurrency can be selected during manual execution.

Test results are uploaded as workflow artifacts.

## 8. Data Integrity

Integration tests verify that valid execution counts, quality scores, governance information and execution metadata remain consistent across reporting datasets.

Unavailable metrics remain null. Valid zero values remain available.

The dashboard adapter and frontend must not independently recalculate authoritative quality metrics.

## 9. Release Governance

Release readiness, Quality Gates, release recommendations and release governance remain separate assessment layers.

Deployment authorization and automatic deployment remain disabled within the reporting portal.

## 10. Live End-to-End Validation

Live validation requires actual application execution, reporting generation, dashboard contract validation and GitHub Pages publication.

Published dashboard data must match the originating workflow execution and dashboard artifact.

## 11. Completion Criteria

Reporting integration tests must pass locally and in GitHub Actions.

Actual application reporting and GitHub Pages publication must be verified before end-to-end integration is considered complete.

Outstanding source lineage, historical integration and notification payload scenarios must be tracked until implemented and verified.
## Unified suite contract regression coverage (v0.8.0 Ticket 08)

Run the isolated common-contract tests with `node --test .github/scripts/tests/suite-reporting-contract.test.js`. Existing standardized report generator regression tests also verify that each actual generated summary is accepted by its manifest reader and reject missing, unsupported or tampered summaries. These tests use fixtures and must never be published as official execution evidence. See [Unified Test Suite Reporting Data Contract](unified-suite-reporting-contract.md). The earlier Ticket 08 reference in this document concerns a separate reporting pipeline integration issue.

## Official historical retention validation

History unit tests verify eligible and ineligible events, invalid or incomplete manifests, failed test retention, identity matching and duplicate suppression. Integration fixtures remain isolated from the official history branch. See [Official Historical Test Trend Collection](official-historical-trend.md).

## Persistent historical storage (Ticket 11)

Persistent history tests validate schema and checksum, legacy migration, archive retention, expired reruns, consumer compatibility and a real local Git non-fast-forward conflict. See [Persistent Historical Reporting Storage](persistent-historical-storage.md).