import { expect, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";

// Versão instalável servida por HTTP (como numa hospedagem): manifesto, service worker e uso sem internet.
const PASTA = resolve(__dirname, "../../dist-pwa");
const TIPOS: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
let servidor: Server;
let url = "";

test.beforeAll(async () => {
  servidor = createServer(async (req, res) => {
    const caminho = decodeURIComponent((req.url ?? "/").split("?")[0]!);
    const arq = resolve(PASTA, "." + (caminho === "/" ? "/index.html" : caminho));
    if (!arq.startsWith(PASTA)) return void res.writeHead(403).end();
    try {
      const corpo = await readFile(arq);
      res.writeHead(200, { "content-type": TIPOS[extname(arq)] ?? "application/octet-stream" }).end(corpo);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
  const end = servidor.address();
  url = `http://127.0.0.1:${typeof end === "object" && end ? end.port : 0}/`;
});
test.afterAll(() => servidor?.close());

test("PWA: manifesto válido, service worker ativo e abre sem internet", async ({ page, context }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("console", (m) => m.type() === "error" && erros.push(m.text()));
  await page.goto(url);
  await expect(page.locator("#conteudo")).not.toBeEmpty();
  expect(await page.locator('link[rel="manifest"]').getAttribute("href")).toBe("manifest.webmanifest");
  const m = JSON.parse(await (await fetch(url + "manifest.webmanifest")).text());
  expect(m).toMatchObject({ name: "Integra Logística", display: "standalone", start_url: "./", lang: "pt-BR" });
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, undefined, { timeout: 10_000 });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto(url + "#/ferramentas/calculadoras");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Calculadoras");
  await page.goto(url + "#/gestao/estoques");
  await expect(page.getByRole("button", { name: "Carregar demonstração" })).toBeVisible();
  await context.setOffline(false);
  expect(erros).toEqual([]);
});
