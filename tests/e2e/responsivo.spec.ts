import { expect, test } from "@playwright/test";
import { entrar, USUARIOS } from "./apoio";

test("no celular, menu vira gaveta e há navegação inferior", async ({ page }) => {
  await entrar(page, USUARIOS.gestor);
  await expect(page.getByRole("navigation", { name: "Navegação rápida" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeHidden();
  await page.getByRole("button", { name: "Abrir menu" }).click();
  const gaveta = page.getByRole("dialog", { name: "Menu" });
  await expect(gaveta).toBeVisible();
  await gaveta.getByRole("link", { name: /Atividades recentes/ }).click();
  await expect(page).toHaveURL("/atividades");
  await expect(gaveta).toBeHidden();
  // sem rolagem horizontal
  const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(largura).toBeLessThanOrEqual(0);
});

test("no celular, o estudante não vê o atalho de Gestão", async ({ page }) => {
  await entrar(page, USUARIOS.estudante);
  const nav = page.getByRole("navigation", { name: "Navegação rápida" });
  await expect(nav.getByRole("link", { name: "Aprender" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Gestão" })).toHaveCount(0);
});
