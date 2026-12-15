import { expect, test } from "@playwright/test";
import { entrar, USUARIOS } from "./apoio";

test("sem login, qualquer página leva ao login", async ({ page }) => {
  await page.goto("/admin/usuarios");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("valida o formulário de login no navegador", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
  await expect(page.getByText("Informe a senha.")).toBeVisible();
});

test("credenciais erradas mostram mensagem genérica", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill("ninguem@exemplo.com");
  await page.getByLabel("Senha", { exact: true }).fill("qualquer-coisa");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("administrador entra, vê todas as seções e sai", async ({ page }) => {
  await entrar(page, USUARIOS.administrador);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Administrador");
  const menu = page.getByRole("navigation", { name: "Menu principal" });
  for (const s of ["Início", "Gestão logística", "Ferramentas", "Aprendizagem", "Relatórios", "Administração"]) {
    await expect(menu.getByText(s, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Menu do usuário" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("estudante não vê gestão nem administração e é barrado nas rotas", async ({ page }) => {
  await entrar(page, USUARIOS.estudante);
  const menu = page.getByRole("navigation", { name: "Menu principal" });
  await expect(menu.getByText("Aprendizagem", { exact: true })).toBeVisible();
  await expect(menu.getByText("Gestão logística", { exact: true })).toHaveCount(0);
  await expect(menu.getByText("Administração", { exact: true })).toHaveCount(0);

  await page.goto("/admin/usuarios");
  await expect(page.getByRole("heading", { name: "Você não tem permissão para acessar esta página" })).toBeVisible();
  await page.goto("/gestao/estoques");
  await expect(page.getByRole("heading", { name: "Você não tem permissão para acessar esta página" })).toBeVisible();
});

test("gestor acessa módulo em breve, que informa a etapa sem botões de ação", async ({ page }) => {
  await entrar(page, USUARIOS.gestor);
  await page.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: /Recebimento/ }).click();
  await expect(page).toHaveURL("/gestao/recebimento");
  await expect(page.getByText("etapa 5 do plano de desenvolvimento")).toBeVisible();
  await expect(page.locator("main").getByRole("button")).toHaveCount(0);
});

test("rota inexistente mostra página não encontrada", async ({ page }) => {
  await entrar(page, USUARIOS.gestor);
  const resp = await page.goto("/gestao/nao-existe");
  expect(resp?.status()).toBe(404);
});
