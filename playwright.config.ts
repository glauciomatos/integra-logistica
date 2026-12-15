import { defineConfig, devices } from "@playwright/test";
import { config as carregarEnv } from "dotenv";

// Os testes de interface usam o banco de TESTE (.env.test) e um servidor de produção local.
carregarEnv({ path: ".env.test" });

const PORTA = 3100;
// Permite apontar um Chromium já instalado (ex.: ambientes sem acesso ao download do Playwright).
const executablePath = process.env.CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORTA}`,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    launchOptions: { executablePath },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } }, testIgnore: /responsivo\.spec\.ts/ },
    { name: "celular", use: { ...devices["Pixel 7"], launchOptions: { executablePath } }, testMatch: /responsivo\.spec\.ts/ },
  ],
  webServer: {
    command: `npx prisma migrate deploy && npx prisma db seed && npx next build && npx next start -p ${PORTA}`,
    url: `http://localhost:${PORTA}/login`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { DATABASE_URL: process.env.DATABASE_URL!, SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL!, SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD! },
  },
});
