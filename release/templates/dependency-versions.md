# Dependency Versions

**Document Version:** v0.7.2

## Dependencies

| Dependency | Version | Source |
|---|---|---|
| Node.js | 24.22.1 | `node -v` |
| npm | 11.19.1 | `npm -v` |
| Playwright | 1.64.1 | `npx playwright --version` |
| VSCode | 1.143.1 | Check VSCode UI |
| Java | 21.0.10 | `java --version` |
| Git | 2.47.1 | `git --version` |
| GitHub Actions Runner | ubuntu-latest | Check workflow YAML |
| Jenkins | 2.580.1 | Check Jenkins UI |
| Slack GitHub Action | v4 | Check workflow YAML |
| Allure Commandline | 2.43.0 | `allure --version` |
| Allure Playwright | 3.12.0 | `npm list allure-playwright` |
| Chromium | 156.0.8078.4 | `npx playwright install --dry-run` |
| WebKit | 27.2 | `npx playwright install --dry-run` |
| Firefox | 157.0 | `npx playwright install --dry-run` |

## v0.7.2 Dependency Review

### Dependency Changes

No dependency upgrades are documented as part of the v0.7.2 release.

The existing dependency baseline is retained while the release focuses on:
- Release readiness and recommendation clarity
- Historical trend validation
- Report completeness testing
- Slack notification generation testing
- Release governance enforcement unit tests

### Dependency Management

The framework continues to use:
- Node.js for JavaScript execution
- npm for package management
- Playwright for browser automation
- GitHub Actions for automated CI/CD validation
- Allure for test execution reporting
- Slack integration for execution notifications

### Compatibility and Validation Focus

The v0.7.2 dependency review focuses on maintaining compatibility with the existing automation and reporting environment.

Validation areas include:
- JavaScript syntax validation
- Automated unit-test execution
- Historical analytics test execution
- Report completeness validation
- Slack notification generation tests
- Release governance enforcement tests
- Integration-test execution
- GitHub Actions workflow validation
- Existing Playwright and reporting compatibility

## Release Metadata

| Item | Value |
|---|---|
| Release Version | v0.7.2 |
| Release Date | 2026-12-08 |
| Release Focus | Dependency Baseline Maintenance |
| Dependency Upgrades | None documented |
| Previous Release | v0.7.1 |
| Repository | UI Playwright - JavaScript |

## Verification Information

| Item | Value |
|---|---|
| Verified By | GitHub Release Process |
| Verification Date | 2026-12-08 |
| Release Version | v0.7.2 |

**Verification Note:** Dependency versions are carried forward from the existing v0.7.1 documentation. Confirm the installed versions against the actual release environment before publishing.