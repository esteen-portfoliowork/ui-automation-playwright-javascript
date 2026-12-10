# 🏷️ GitHub Labels and Classification Guide

## 1. Overview

This document defines the GitHub labels used across the UI Automation Playwright JavaScript repository.

Labels provide a consistent classification system for issues and pull requests. They help identify the purpose, scope, technical area, and type of work being performed.

The labeling system also integrates with Release Drafter to automatically organize merged pull requests into meaningful release note categories.

## 2. Label Categories

### 💥 Breaking Changes

| Label | Description | When to Use |
|---|---|---|
| `breaking-change` | Introduces changes that may break existing functionality, workflows, configurations, or compatibility. | When an update requires existing users or integrations to modify their implementation. |

### 🧪 Automated Tests

| Label | Description | When to Use |
|---|---|---|
| `testcase` | Adds, updates, or improves automated test cases and test coverage. | When implementing new test scenarios, test suites, or regression coverage. |
| `unit-test` | Adds or improves isolated unit tests for individual functions, modules, or components. | When validating utility functions, analytics calculations, reporting generators, or other individual units. |

### 🏗 Framework Enhancements

| Label | Description | When to Use |
|---|---|---|
| `framework` | Enhances the automation framework architecture, structure, configuration, or reusable capabilities. | When improving framework design, test architecture, shared utilities, or configuration management. |

### 🔗 Integrations

| Label | Description | When to Use |
|---|---|---|
| `integration` | Introduces or improves connections between the framework and external tools, platforms, or services. | When integrating applications, APIs, reporting tools, or third-party services. |

### ⚙️ CI/CD

| Label | Description | When to Use |
|---|---|---|
| `cicd` | Adds or improves continuous integration and continuous delivery workflows and automation. | When modifying GitHub Actions, Jenkins pipelines, workflow execution, or automated delivery processes. |

### 📊 Reporting

| Label | Description | When to Use |
|---|---|---|
| `reporting` | Adds or improves test execution reports, reporting structures, and report presentation. | When modifying report generators, report formats, or reporting outputs. |
| `github-pages` | Implements or improves the GitHub Pages website, hosting, or deployment configuration. | When building or maintaining the centralized QA reporting portal. |
| `allure` | Adds or improves Allure report generation, configuration, presentation, or integration. | When working with Allure results, dashboards, report generation, or publication. |
| `historical-reporting` | Adds or improves historical report storage, retrieval, comparison, and presentation. | When preserving previous test executions or displaying historical reporting data. |

### 📣 Notifications

| Label | Description | When to Use |
|---|---|---|
| `notification` | Adds or improves automated notifications and reporting messages. | When modifying Slack notifications, PR comments, or workflow summaries. |

### ✅ Report Validation

| Label | Description | When to Use |
|---|---|---|
| `report-validation` | Adds or improves validation of generated reports, reporting data, and report completeness. | When validating report structures, required fields, empty states, or reporting consistency. |

### 📈 Analytics

| Label | Description | When to Use |
|---|---|---|
| `analytics` | Adds or improves the collection, processing, calculation, and analysis of test execution data. | When implementing metrics, trends, quality calculations, or historical analysis. |
| `dashboard` | Adds or improves interactive dashboards and visual presentations of quality and execution metrics. | When developing dashboard interfaces, charts, visual summaries, or dashboard components. |

### ⚡ Performance

| Label | Description | When to Use |
|---|---|---|
| `performance` | Improves execution speed, resource utilization, scalability, or overall system performance. | When optimizing test execution, workflows, report generation, or application performance. |

### 🎯 Quality Engineering

| Label | Description | When to Use |
|---|---|---|
| `quality` | Improves software quality practices, testing standards, and quality engineering processes. | When introducing quality strategies, testing standards, or improvements to the overall QA process. |

### 🤖 Intelligent Insights

| Label | Description | When to Use |
|---|---|---|
| `intelligence` | Adds or improves intelligent analysis, predictive insights, and automated quality recommendations. | When implementing risk insights, predictive quality analysis, or intelligent recommendations. |

### 🏛 Governance

| Label | Description | When to Use |
|---|---|---|
| `governance` | Adds or improves release governance, quality policies, enforcement rules, and decision controls. | When implementing quality gates, release authorization, governance checks, or deployment policies. |

### 🔒 Security

| Label | Description | When to Use |
|---|---|---|
| `security` | Addresses security vulnerabilities, access controls, permissions, and security-related improvements. | When modifying secrets management, permissions, workflow security, or security validation. |

### 📦 Dependencies

| Label | Description | When to Use |
|---|---|---|
| `dependency` | Adds, updates, removes, or manages project dependencies and external packages. | When upgrading npm packages, Playwright, libraries, or other project dependencies. |

### ♻️ Refactored Code

| Label | Description | When to Use |
|---|---|---|
| `refactor` | Restructures existing code to improve maintainability, readability, modularity, or reusability without changing intended behavior. | When reorganizing scripts, extracting shared functions, or improving existing implementations. |

### 💻 Code Improvements

| Label | Description | When to Use |
|---|---|---|
| `code` | Improves existing implementation details, code quality, or maintainability without fitting a more specific category. | When making general code-level improvements that are not primarily refactoring or bug fixes. |

### 🐞 Bug Fixes

| Label | Description | When to Use |
|---|---|---|
| `bugfix` | Fixes defects, unexpected behavior, or incorrect functionality in the framework or its supporting tools. | When correcting implementation errors, workflow failures, or incorrect reporting behavior. |

### 🔧 Maintenance

| Label | Description | When to Use |
|---|---|---|
| `maintenance` | Performs routine maintenance and operational improvements to keep the project stable and manageable. | When updating configuration, cleaning up obsolete files, or performing general repository maintenance. |

### 🎨 User Experience

| Label | Description | When to Use |
|---|---|---|
| `ux` | Improves the usability, navigation, layout, and overall user experience of project interfaces. | When improving the reporting portal, dashboard navigation, or visual presentation. |
| `accessibility` | Improves accessibility and inclusive usability across project interfaces. | When implementing keyboard navigation, accessible labels, contrast improvements, or assistive technology support. |

### 📚 Documentation

| Label | Description | When to Use |
|---|---|---|
| `documentation` | Adds, updates, or improves project documentation, technical guides, and usage instructions. | When modifying README files, architecture documents, release notes, or implementation guides. |

### 🚀 Release Management

| Label | Description | When to Use |
|---|---|---|
| `release-management` | Adds or improves release planning, versioning, release notes, and release coordination. | When preparing releases, managing version updates, or improving release documentation. |
| `deployment` | Adds or improves deployment processes, publishing workflows, and environment delivery. | When configuring automated deployments or publishing the reporting portal and generated reports. |

## 3. Labeling Guidelines

To maintain consistent repository management:

1. Every issue and pull request should have at least one relevant label.
2. Use the most specific label that describes the primary work.
3. Additional labels may be applied when they describe meaningful supporting areas.
4. Avoid assigning labels that do not directly relate to the task.
5. Use `breaking-change` only when existing functionality or compatibility may be affected.
6. Use `bugfix` for correcting defects and `refactor` for restructuring code without changing intended behavior.
7. Use `testcase` for automated test scenarios and `unit-test` for isolated unit-level validation.
8. Keep GitHub label descriptions and Release Drafter categories synchronized.
9. Review the labeling structure when introducing new project capabilities.

## 4. Release Classification

Release classifications are default guidance, not automatic versioning rules. The final release type must be determined by evaluating the actual impact, compatibility, and scope of merged changes.

- Patch: bug fixes and non-breaking maintenance.
- Minor: new features and backward-compatible enhancements.
- Major: intentional breaking changes requiring migration.

## 5. Release Drafter Integration

The repository uses Release Drafter categories to organize merged pull requests into release note sections.

Each category references one or more GitHub labels.

A pull request can have multiple labels, but Release Drafter uses the configured category mappings to determine how changes appear in generated release notes.

Labels should be created in the GitHub repository before being used in issues or pull requests.

## 6. Label Maintenance

The label classification system should be reviewed periodically to:

- Remove obsolete labels.
- Consolidate duplicate or overlapping labels where appropriate.
- Introduce labels for new framework capabilities.
- Maintain consistency between GitHub labels and Release Drafter configuration.
- Keep label descriptions accurate as the framework evolves.