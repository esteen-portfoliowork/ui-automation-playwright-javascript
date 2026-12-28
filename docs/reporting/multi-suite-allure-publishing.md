# Automated multi-suite detailed report publishing

## Scope

The existing official workflow is the only publisher. Scheduled executions and
new stable release tags must first pass the centralized publication policy.
PRs, ordinary pushes and manual runs may retain CI artifacts; they cannot publish
official reports. This reports-only publication does not authorize application
deployment, modify release governance, or calculate quality scores.

| Suite | Runner | Raw result | Hosted report |
|---|---|---|---|
| End-to-End | Playwright | results.json, allure-results/ | reports/end-to-end/index.html |
| Reporting Integration | node:test | results.json, results.tap | reports/reporting-integration/index.html |
| Reporting Portal | Playwright | results.json, allure-results/ | reports/reporting-portal/index.html |

The two Playwright suites use Allure 2 HTML. Reporting Integration uses its existing
structured Node.js results to create a separate HTML report, including each test
name, source file, status, duration and diagnostic category. It does not run
Playwright or rerun tests to produce a second result. Raw failure text, stack
traces, logs and TAP remain in the attempt-scoped Actions artifacts.

## Dependencies and configuration

Check existing versions before changing them:

```powershell
npm ls @playwright/test allure-playwright allure-commandline
npm view allure-playwright@3.4.1 peerDependencies
```

For Playwright >=1.53, the example pinned combination is:

```powershell
npm install --save-dev --save-exact allure-playwright@3.4.1 allure-commandline@2.34.1
npm pkg set "scripts.test:detailed-reports=node --test .github/scripts/tests/detailed-suite-reports.test.js"
npm ci
npx --no-install allure --version
```

Do not downgrade an already-working, compatible newer dependency pair just for
this ticket. Instead pin the exact installed versions after checking peer
dependencies. Commit package.json and package-lock.json together. Allure 2
requires Java; Java 17 is configured for Playwright suite jobs and regular CI.
Use the local, locked CLI rather than installing a global latest version.

The official suite runner already sets QA_ALLURE_RESULTS_DIR for both Playwright
suites. Merge the following reporter entry into playwright.config.js (retain
other reporter settings and do not register it twice):

```js
[
    'allure-playwright',
    { resultsDir: process.env.QA_ALLURE_RESULTS_DIR || 'allure-results' }
]
```

In playwright.dashboard.config.js add the equivalent entry with its own
local fallback:

```js
[
    'allure-playwright',
    { resultsDir: process.env.QA_ALLURE_RESULTS_DIR || 'dashboard-allure-results' }
]
```

Continue honoring QA_TEST_OUTPUT_DIR, QA_HTML_REPORT_DIR and QA_JSON_REPORT_FILE
in both configs. Preserve projects, browsers, web server and annotation settings.
No changes to the node:test runner or reporting-suites.json are required.
Add /dashboard-allure-results/ and /dashboard-allure-report/ to .gitignore if
absent. The cleanup allowlist and repository validation exclusions include both.

## Official execution and publication

1. Validate policy and run identity.
2. Execute all three suites in fresh output directories.
3. Generate Allure for each Playwright suite using the pinned CLI. Generate Node
   HTML from validated structured results for the integration suite.
4. Keep suite JSON, HTML, TAP and logs in current-attempt CI artifacts.
5. Generate and validate the unified manifest; retain history and release catalog.
6. In the publication job, download exactly the current attempt's manifest,
   three suite artifacts and release catalog. Verify shared identity, completion,
   readiness, evidence and expected paths before preparing a fresh Pages tree.
7. Copy each complete HTML report tree, prepare the curated report-link catalog,
   and deploy the Pages artifact. The last-minute stale-run check rejects a
   superseded run/attempt. A newer ineligible or pending official run may also
   block an older publication conservatively.

Allure's widgets/data/assets must be retained with index.html. Do not copy
allure-results, raw JSON, logs or TAP into the public report directories.
The detailed report catalog (data/detailed-reports.json) contains only curated
identity, suite status/counts and fixed relative URLs. Missing or invalid
catalogs show an unavailable state and hide all report links.

A complete failed test run can be published. An incomplete manifest, missing
report evidence, corrupt report, invalid release catalog, cancelled run or
unavailable history/catalog job prevents publication. Rerun all jobs, not just
failed jobs, to keep one shared attempt identity.

The latest successful Pages publication replaces the previous one, including
its detailed HTML. Stable suite URLs point to the **published** execution,
not necessarily the most recently triggered execution. This ticket does not
implement permanent historical Allure HTML archives; the existing release
archives continue to preserve structured release summaries.

The official workflow in this snapshot does not generate a complete legacy
dashboard data adapter. The staging step intentionally publishes an unavailable
legacy dashboard dataset rather than a local/PR fixture or stale metrics.
Detailed report cards and the current official release archive catalog are
independent. Full official dashboard/quality-score/history visualization is
a separate integration; no scores are fabricated here.

## GitHub configuration and evidence safety

- Settings > Pages > Build and deployment: select GitHub Actions.
- Protect main, release tag creation, and the github-pages environment. Permit
  the trusted default branch and stable release tags in deployment rules.
- Review test names, screenshots, traces, URLs, error text and Allure attachments
  for secrets or personal data. Pages may be public. Do not enable publishing
  until the complete HTML output is safe for the intended audience.
- Settings > Secrets and variables > Actions > Variables: create
  QA_PUBLISH_DETAILED_REPORTS with value true only after this review. It is
  not a token. Missing/false keeps the publication job skipped.
- Keep the legacy deploy-pages.yml disabled. It targets regular validations.

## Local verification

Use the full repository, Node 22, Java 17 and installed browsers. Clean old
generated results before executing tests; Allure raw directories accumulate
results otherwise. Do not delete tracked configuration or historical storage.

```powershell
npm run validate:syntax
npm run test:detailed-reports
npm run test:unit
npx playwright install chromium
npx playwright test tests/sauce-demo --config=playwright.config.js --project=chromium
npx --no-install allure generate allure-results --clean -o allure-report
npx playwright test tests/reporting-portal/detailed-reports.spec.js --config=playwright.dashboard.config.js --project=dashboard-chromium
npx --no-install allure generate dashboard-allure-results --clean -o dashboard-allure-report
npx --no-install allure open dashboard-allure-report
```

Use the real project browser/filters if local configuration differs.
The Node HTML generator expects an eligible official context and a suite result;
unit tests create these in isolated temporary fixtures. Do not fabricate official
run IDs in normal local executions. The test suite exercises the HTML generator.

## After merging

Verify normal push/PR/manual runs do not deploy. Let the scheduled run execute
or create a new stable release tag from the approved main commit. In the official
run confirm the three suite artifacts contain their own detailed HTML, the
manifest and durable history steps finish, and Publish Official Multi-Suite
Reports succeeds. Open the QA portal section #allure and all three links,
including Allure test detail views and widgets, and verify run ID, attempt,
status, execution type, timestamps and that no private data is visible.

For troubleshooting, check the original detailed generation step and artifact
first, then the manifest, prepare-site errors, stale-run check, and Pages
environment protection. If any required evidence is missing, leave the previous
publication untouched and correct the failing job before a full rerun.

## Historical Allure Report Retention

Compatible Allure history is restored before report
generation for the End-to-End and Reporting Portal
suites.

Each suite maintains independent Allure history.

Previously published detailed reports are preserved
in the qa-allure-history branch according to the
configured scheduled and release retention limits.

Reporting Integration retains its dedicated Node.js
HTML reports without introducing an Allure adapter.

See [Historical Allure Report Retention](historical-allure-retention.md).

## Consolidated Deployment Ownership

Allure reports are generated independently for each
supported Playwright suite but are not deployed
independently.

The official reporting publication job packages
End-to-End Allure, Reporting Portal Allure,
Reporting Integration HTML, dashboard assets,
and retained historical reports into a single
GitHub Pages artifact.

Regular validation workflows generate downloadable
reporting artifacts without modifying the official
QA Reporting Portal.

See [GitHub Pages Deployment](github-pages-deployment.md).

## Public Allure Report Security

Official public reporting disables automatic
screenshots, videos, and Playwright traces.

Explicit Allure attachments must not contain
credentials, confidential data, or unapproved
execution evidence.

The final publication security validator
inspects all generated suite reports and
retained historical archives.