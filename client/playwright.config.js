import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: 'node ../server/tests/e2eServer.js',
    url: 'http://127.0.0.1:5199/health',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
