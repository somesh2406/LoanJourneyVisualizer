import { defineConfig, devices } from '@playwright/test';

// Runs against the production build of the showcase (which consumes the packed SDK).
// Build first: `npm run setup && npm run build`.
export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:5177', trace: 'retain-on-failure', timezoneId: 'Asia/Kolkata' },
  webServer: {
    command: 'npx vite preview --port 5177 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:5177',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testIgnore: /mobile\.spec\.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
});
