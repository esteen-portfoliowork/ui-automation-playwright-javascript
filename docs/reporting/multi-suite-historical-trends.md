# Multi-Suite Historical Trend Segmentation

## Overview

The QA reporting platform supports independent historical trend analysis for the following official test suites:

- End-to-End
- Reporting Integration
- Reporting Portal

Historical records are collected exclusively from eligible scheduled and release-tag executions.

## Historical Storage

Multi-suite historical records are retained within the persistent official historical reporting store on the `qa-reporting-history` branch.

All suite records share the same official publication identity.

Existing End-to-End historical projections are preserved for backward compatibility.

## Execution Filters

The historical reporting platform supports three execution filters:

- ALL
- SCHEDULED
- RELEASE_TAG

Filtering is performed before applying the historical series size limit.

## Metric Availability

Each suite exposes metrics supported by its execution runner.

Unsupported metrics are represented by null values. Zero represents a valid measured result and must not be used as a replacement for unavailable information.

Node.js reporting integration executions do not provide Playwright-style flaky test metrics.

## Historical Compatibility

Historical comparisons require compatible suite identities and execution configurations.

Configuration compatibility considers the execution runner, browser, environment, project, execution mode, workers, retries, Node.js version, data source, and fixture-based execution metadata where applicable.

Commit SHA and release tag differences are permitted.

Historical comparisons exclude the current execution and future execution records.

## Legacy Historical Records

Existing End-to-End historical records remain retained under the persistent storage policy.

Legacy records without standardized multi-suite data are excluded from the new segmented historical series.

Missing suite metrics are never fabricated.

## Test Stability Index

Application Test Stability Index calculations remain isolated from Reporting Integration and Reporting Portal results.

Configuration-aware TSI selection requires validated execution configuration metadata from the current execution.

At least three eligible historical executions are required before TSI can be calculated.

## Generated Output

The multi-suite historical trend dataset is generated at:

`official-reporting-results/historical-trends/suite-historical-trends.json`

The dataset contains independent historical series for each suite and execution filter.

## Historical Comparisons

Rate changes are represented in percentage points.

Duration changes are represented in milliseconds.

Count changes are represented as absolute differences.

Unavailable comparison baselines produce null changes.

## Local Validation

Run the following commands:

```bash
npm run test:suite-history
npm run test:persistent-history
npm run generate:suite-historical-trends
```

## Governance

Historical trend generation does not authorize deployment or override Quality Gate and Release Governance decisions.

Invalid, corrupted, duplicate, or mismatched historical records must be rejected.

## Configuration-Aware Test Stability Index

The application Test Stability Index uses eligible official End-to-End historical records only.

Historical records are filtered according to the current execution configuration before the stability calculation is performed.

Reporting Integration and Reporting Portal results are excluded from the application stability calculation.

Incompatible execution configurations must not be silently combined.

Verified empty historical data is treated as a valid initialization state. Missing, corrupted, or invalid historical data must be distinguished from insufficient historical records.

The existing branch history bootstrap policy and strict Release Governance requirements remain unchanged.

## Automated Trend Generation

Multi-suite historical trends are generated after successful persistent historical storage within the official reporting workflow.

The generated dataset is uploaded as a GitHub Actions artifact named:

`official-suite-historical-trends-attempt-{runAttempt}`

Historical trend artifacts are retained for 14 days. The persistent historical storage branch remains the authoritative historical data source.

## Automated Regression Validation

Historical reporting validation includes:

- Suite-specific historical segmentation.
- Execution type filtering.
- Configuration compatibility.
- Legacy historical record compatibility.
- Multi-suite persistence.
- Checksum validation.
- Historical retention.
- Rerun deduplication.
- Stability history availability.
- Execution identity validation.

## Release-Specific Historical Reporting

Official release-tag executions contribute to eligible historical trend series and may also produce dedicated release QA archives.

Historical trend datasets and release archives serve different purposes.

Historical trends support longitudinal quality analysis, configuration-compatible comparisons, and stability calculations.

Release archives preserve the original validated reporting record associated with an individual release version.

Release archive datasets must not be counted as additional historical executions when calculating the Test Stability Index.

All three suite records remain independently identifiable within each release archive.