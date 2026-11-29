import { defineConfig, devices } from '@playwright/test';

/**
 * Os E2E usam um build próprio (dist-e2e, porta 4174) apontando para um Supabase FALSO, que os
 * testes interceptam com page.route. Variáveis já definidas no processo têm prioridade sobre o
 * .env no Vite, então um .env com o Supabase real nunca é usado aqui.
 */
import { E2E_SUPABASE_URL } from './tests/e2e/constants';
const PORT = 4174;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  webServer: {
    command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: E2E_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
    },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
