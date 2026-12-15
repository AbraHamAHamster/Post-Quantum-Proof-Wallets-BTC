import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:4175'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 45000,
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: '4175' },
    url: baseURL,
    reuseExistingServer: false,
  },
})
