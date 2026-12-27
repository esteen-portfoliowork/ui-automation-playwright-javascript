// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

// Report Output Configuration
const testOutputDir =
  process.env.QA_TEST_OUTPUT_DIR || 'test-results';

const isPublicReporting =
    process.env.QA_PUBLIC_REPORTING === 'true';

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',
  /* Test Output Directory */
  outputDir: testOutputDir,
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 4 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['list'],
    ['html', { outputFolder: process.env.QA_HTML_REPORT_DIR || 'playwright-report', open: 'never' }],
    ['json', { outputFile: process.env.QA_JSON_REPORT_FILE || 'playwright-report/results.json' }],
    ['allure-playwright', { resultsDir: process.env.QA_ALLURE_RESULTS_DIR || 'allure-results', detail: !isPublicReporting }]
  ],
  testIgnore: [
    '**/reporting-portal/**',
    '**/reporting-integration/**'
  ],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    headless: true,
    screenshot: isPublicReporting
            ? 'off'
            : 'only-on-failure',
    video: isPublicReporting
      ? 'off'
      : 'retain-on-failure',
    trace: isPublicReporting
      ? 'off'
      : 'on-first-retry'
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      outputDir: `${testOutputDir}/chromium`,
    },

    {
      name: 'firefox',
      timeout: 90000, // 90 seconds per test
      use: { 
        ...devices['Desktop Firefox'],
        actionTimeout: 15000,
        navigationTimeout: 45000,
      },
      outputDir: `${testOutputDir}/firefox`,
    },

    {
      name: 'webkit',
      timeout: 90000, // 90 seconds per test
      use: { 
        ...devices['Desktop Safari'],
        actionTimeout: 15000,
        navigationTimeout: 45000,
      },
      outputDir: `${testOutputDir}/webkit`,
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});

