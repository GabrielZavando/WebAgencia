import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/validation/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      // Playwright's bundled Chromium is unavailable on Ubuntu 20.04;
      // the system Chrome installation is used instead.
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  webServer: {
    // Single foreground process that: binds the contract fixture API on
    // :4318, runs `astro build` with PUBLIC_API_URL pointing at it (so
    // getStaticPaths discovers real slugs), and then serves dist/ on :4321.
    // The blog runtime therefore performs REAL HTTP requests; ghost endpoints
    // are 404-enforced by the fixture. One process tree = reliable cleanup,
    // no detached daemons or orphans between runs.
    command: 'node tests/validation/e2e/fixtures/contract-api-server.mjs',
    url: 'http://localhost:4321',
    // Reuse is intentionally disabled: a stale server without the fixture
    // companion would silently break every contract request.
    reuseExistingServer: false,
    timeout: 120000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
