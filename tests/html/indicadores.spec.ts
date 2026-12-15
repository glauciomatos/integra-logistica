import { expect, test } from "@playwright/test";
import { INDICADORES } from "../../src/lib/indicadores";
import { abrir } from "./apoio";

test("biblioteca lista os 10 indicadores e filtra por área", async ({ page }) => {
  const { erros } = await abrir(page, "#/ferramentas/indicadores");
  await expect(page.locator(".card-kpi")).toHaveCount(10);
  await page.getByRole("button", { name: "Estoques" }).click();
  await expect(page.locator(".card-kpi")).toHaveCount(4);
  await page.getByRole("button", { name: "Serviço ao cliente" }).click();
  await expect(page.locator(".card-kpi")).toHaveCount(3);
  expect(erros).toEqual([]);
});

test("cada ficha mostra todos os itens pedidos e o cálculo confere", async ({ page }) => {
  await abrir(page);
  for (const i of INDICADORES) {
    await page.goto(page.url().split("#")[0] + `#/ferramentas/indicadores/${i.slug}`);
    const c = page.locator("#conteudo");
    for (const t of ["Objetivo", "Unidade de medida", "Frequência de medição", "Dados necessários", "Fórmula", "Exemplo", "Interpretação", "Possíveis ações corretivas"]) await expect(c, `${i.slug}: ${t}`).toContainText(t);
    await expect(c).toContainText(i.definicao);
    await page.getByRole("button", { name: "Carregar exemplo" }).click();
    await expect(page.locator("#resultado .linha-res.destaque"), i.slug).toBeVisible();
    await page.locator("#secao-conferir summary").click();
    await page.getByRole("button", { name: "Conferir agora" }).click();
    await expect(page.locator("#conferencia"), i.slug).toContainText("Todos os casos conferem.");
  }
});

test("OTIF: cálculo na ficha, validação e histórico volta para a ficha", async ({ page }) => {
  await abrir(page, "#/ferramentas/indicadores/otif");
  await page.getByLabel("Pedidos entregues no período").fill("800");
  await page.getByLabel("Pedidos no prazo E completos").fill("900");
  await page.getByLabel("Pedidos no prazo E completos").press("Tab");
  await expect(page.locator('[data-campo="perfeitos"] .erro')).toHaveText("Não pode ser maior que os pedidos entregues.");
  await page.getByLabel("Pedidos no prazo E completos").fill("728");
  await expect(page.locator('[data-rotulo="OTIF"] .v')).toHaveText("91");
  await page.getByRole("button", { name: "Salvar no histórico" }).click();
  await page.goto(page.url().split("#")[0] + "#/atividades");
  await page.locator(".lista a").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("OTIF · Entrega no prazo e completa");
  await expect(page.getByLabel("Pedidos no prazo E completos")).toHaveValue("728");
});

test("calculadora liga para a ficha do indicador e a busca encontra indicadores", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/giro-de-estoque");
  await page.getByRole("link", { name: /Ver a ficha do indicador/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Giro de estoque");
  await expect(page.locator("#conteudo")).toContainText("Possíveis ações corretivas");
  await page.getByRole("searchbox", { name: "Buscar" }).fill("otd");
  await page.getByRole("searchbox", { name: "Buscar" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("OTD · Entrega no prazo");
});
