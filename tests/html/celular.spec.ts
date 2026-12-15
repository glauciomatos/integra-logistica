import { expect, test } from "@playwright/test";
import { abrir } from "./apoio";

const semRolagemLateral = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("celular: navegação inferior, menu em gaveta e sem rolagem lateral", async ({ page, context }) => {
  await context.setOffline(true);
  const { erros } = await abrir(page);
  await expect(page.locator(".nav-inferior")).toBeVisible();
  await expect(page.locator("#menu")).not.toBeInViewport();
  await semRolagemLateral(page);
  await page.locator(".nav-inferior").getByRole("button", { name: "Abrir menu completo" }).click();
  await expect(page.locator("#menu")).toBeInViewport();
  await page.locator("#menu").getByRole("link", { name: "Calculadoras" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Calculadoras");
  await expect(page.locator("#menu")).not.toBeInViewport();
  await semRolagemLateral(page);
  await page.locator(".card-calc").filter({ hasText: "Tempo de recebimento" }).click();
  await page.getByRole("button", { name: "Carregar exemplo" }).click();
  await expect(page.locator('[data-rotulo="Diferença (h e min)"] .v')).toHaveText("4 h 20 min");
  await semRolagemLateral(page);
  const altura = await page.getByRole("button", { name: "Calcular", exact: true }).boundingBox();
  expect(altura!.height).toBeGreaterThanOrEqual(44);
  expect(erros).toEqual([]);
});

test("celular: aprendizagem offline sem rolagem lateral", async ({ page, context }) => {
  await context.setOffline(true);
  const { erros } = await abrir(page);
  for (const h of ["#/aprendizagem/biblioteca", "#/aprendizagem/biblioteca/documentos", "#/aprendizagem/trilhas/recebimento-expedicao", "#/aprendizagem/exercicios/ex-materiais", "#/aprendizagem/estudos-de-caso/caso-offshore", "#/aprendizagem/laboratorio/sim-corte", "#/aprendizagem/laboratorio/sim-doca"]) {
    await page.goto(page.url().split("#")[0] + h);
    await expect(page.locator("h1")).not.toBeEmpty();
    await semRolagemLateral(page);
  }
  const opcao = await page.locator(".botao").first().boundingBox();
  expect(opcao!.height).toBeGreaterThanOrEqual(44);
  expect(erros).toEqual([]);
});

test("celular: gestão e relatórios sem rolagem lateral", async ({ page }) => {
  const { erros } = await abrir(page, "#/gestao/estoques");
  await page.getByRole("button", { name: "Carregar demonstração" }).click();
  for (const h of ["#/gestao/estoques", "#/gestao/estoques/movimentacoes", "#/gestao/armazenagem", "#/gestao/recebimento/novo", "#/gestao/expedicao", "#/gestao/expedicao/romaneios", "#/gestao/compras/novo", "#/ferramentas/checklists/recebimento", "#/ferramentas/modelos/ficha-conferencia", "#/relatorios/gerenciais", "#/relatorios/indicadores", "#/relatorios/operacionais"]) {
    await page.goto(page.url().split("#")[0] + h);
    await expect(page.locator("h1")).not.toBeEmpty();
    await semRolagemLateral(page);
  }
  expect(erros).toEqual([]);
});
