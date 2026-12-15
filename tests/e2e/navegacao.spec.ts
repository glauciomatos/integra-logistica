import { expect, test } from "@playwright/test";
import { entrar, USUARIOS } from "./apoio";

test("dashboard mostra ambientes, indicadores, atividades e avisos de demonstração", async ({ page }) => {
  await entrar(page, USUARIOS.gestor);
  await expect(page.getByText("Você está na empresa de demonstração. Os dados aqui são fictícios.")).toBeVisible();
  for (const t of ["Gestão logística", "Ferramentas técnicas", "Aprendizagem"]) {
    await expect(page.locator("main").getByRole("heading", { name: t })).toBeVisible();
  }
  await expect(page.getByText("Indicadores de resumo")).toBeVisible();
  // o próprio login aparece nas atividades recentes
  await expect(page.locator("main").getByText("Entrou na plataforma").first()).toBeVisible();
});

test("busca leva ao módulo", async ({ page }) => {
  await entrar(page, USUARIOS.gestor);
  await page.getByLabel("Buscar módulos e ferramentas").fill("expedicao");
  await page.getByRole("option").first().click();
  await expect(page).toHaveURL("/gestao/expedicao");
});

test("favoritar um módulo na visão geral faz ele aparecer no dashboard", async ({ page }) => {
  await entrar(page, USUARIOS.profissional);
  await page.goto("/visao-geral");
  // garante o estado inicial (uma execução anterior interrompida pode ter deixado marcado)
  const remover = page.getByRole("button", { name: "Remover Atividades recentes dos favoritos" });
  if (await remover.isVisible()) {
    await remover.click();
    await expect(page.getByRole("button", { name: "Adicionar Atividades recentes aos favoritos" })).toBeVisible();
  }
  await page.getByRole("button", { name: "Adicionar Atividades recentes aos favoritos" }).click();
  await expect(page.getByRole("button", { name: "Remover Atividades recentes dos favoritos" })).toBeVisible();
  await page.goto("/");
  const favoritos = page.getByRole("region", { name: "Favoritos" });
  await expect(favoritos.getByRole("link", { name: "Atividades recentes" })).toBeVisible();
  // desfaz para manter o teste repetível
  await page.goto("/visao-geral");
  await page.getByRole("button", { name: "Remover Atividades recentes dos favoritos" }).click();
  await expect(page.getByRole("button", { name: "Adicionar Atividades recentes aos favoritos" })).toBeVisible();
});

test("troca de tema persiste após recarregar", async ({ page }) => {
  await entrar(page, USUARIOS.profissional);
  await page.goto("/configuracoes");
  await page.getByText("Roxo escuro", { exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tema atualizado." })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "roxo-escuro");
  await page.getByText("Automático", { exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Tema atualizado." })).toBeVisible();
});
