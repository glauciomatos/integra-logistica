import { defineConfig, devices } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

// Testes do app HTML de arquivo único (sem servidor: abre o arquivo direto, como o usuário fará).
const executablePath = process.env.CHROMIUM_PATH || undefined;
export const ARQUIVO_HTML = pathToFileURL(resolve(__dirname, "dist-html/integra-logistica.html")).href;

export default defineConfig({
  testDir: "tests/html",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: { locale: "pt-BR", timezoneId: "America/Sao_Paulo", trace: "retain-on-failure", acceptDownloads: true },
  projects: [
    { name: "html-desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } }, testIgnore: /celular\.spec\.ts/ },
    { name: "html-celular", use: { ...devices["Pixel 7"], launchOptions: { executablePath } }, testMatch: /celular\.spec\.ts/ },
  ],
});
