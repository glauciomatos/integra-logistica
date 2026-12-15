import { expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const URL_APP = pathToFileURL(resolve(__dirname, "../../dist-html/integra-logistica.html")).href;

/** Abre o app limpo, falhando o teste se houver erro de JavaScript ou pedido de rede externo. */
export async function abrir(page: Page, hash = "#/") {
  const erros: string[] = [];
  const externos: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  page.on("request", (r) => !/^(file|data|blob):/.test(r.url()) && externos.push(r.url()));
  await page.goto(URL_APP + hash);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator("#conteudo")).not.toBeEmpty();
  return { erros, externos };
}
