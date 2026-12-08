import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.DEV_HTTPS_PORT ?? 5173)
const baseURL = `https://localhost:${port}`

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  workers: 1,
  retries: 0,
  timeout: 90_000,
  use: { ...devices['Desktop Chrome'], baseURL, viewport: { width: 1440, height: 900 }, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: process.env.E2E_PREVIEW === 'true' ? 'npm run preview' : 'npm run dev',
    url: baseURL, reuseExistingServer: !process.env.CI, timeout: 30_000,
  },
})
