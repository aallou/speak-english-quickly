import { defineConfig, devices } from '@playwright/test';

/**
 * Tests de bout en bout du parcours principal (étape 16). Ils tournent contre l'API et le
 * site construits (`pnpm build`), une base importée avec des audios provisoires, et Mailpit
 * pour lire les codes de connexion. Voir Architecture.md §11.
 */
const API = process.env.E2E_API_URL ?? 'http://localhost:4000';
const WEB = process.env.E2E_WEB_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  globalSetup: './tests/global-setup.ts',
  use: {
    baseURL: WEB,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    launchOptions: {
      args: ['--autoplay-policy=no-user-gesture-required'],
      ...(process.env.PW_CHROMIUM_PATH && { executablePath: process.env.PW_CHROMIUM_PATH }),
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /public|learner/ },
  ],
  webServer: [
    {
      command: 'pnpm --filter @speakloop/api start',
      url: `${API}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        ...(process.env as Record<string, string>),
        PORT: '4000',
        WEB_ORIGIN: WEB,
        SMTP_HOST: process.env.SMTP_HOST ?? 'localhost',
        SMTP_PORT: process.env.SMTP_PORT ?? '1025',
      },
    },
    {
      command: 'pnpm --filter @speakloop/web start',
      url: WEB,
      reuseExistingServer: !process.env.CI,
      env: { ...(process.env as Record<string, string>), NEXT_PUBLIC_API_URL: API },
    },
  ],
});
