import { defineConfig } from '@playwright/test';

/** E2E runs the real static export against the real backend (fake adapters, memory store). */
const FRONTEND_PORT = 3100;
const BACKEND_PORT = 8100;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    permissions: ['microphone'],
    launchOptions: {
      // Optional: point at an already-installed Chromium (e.g. PW_CHROMIUM_PATH=/path/to/chrome).
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
    },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      command: 'node tests/e2e/start-backend.mjs',
      url: `http://localhost:${BACKEND_PORT}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(BACKEND_PORT),
        APP_ENV: 'local',
        STORE: 'memory',
        ALLOWED_ORIGINS: `http://localhost:${FRONTEND_PORT}`,
        SESSION_SECRET: 'e2e-only-secret-not-a-real-secret',
        SESSION_TTL_MINUTES: '120',
        STT_PROVIDER: 'fake',
        TTS_PROVIDER: 'fake',
        LLM_PROVIDER: 'fake',
        LOG_LEVEL: 'INFO',
      },
    },
    {
      command: 'node tests/e2e/serve-static.mjs',
      url: `http://localhost:${FRONTEND_PORT}/`,
      reuseExistingServer: false,
      timeout: 240_000, // includes the static export build
      env: { PORT: String(FRONTEND_PORT), BUILD_API_BASE_URL: `http://localhost:${BACKEND_PORT}` },
    },
  ],
});
