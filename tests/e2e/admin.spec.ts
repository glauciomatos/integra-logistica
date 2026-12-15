import { expect, test } from "@playwright/test";
import { entrar, USUARIOS } from "./apoio";

test("administrador cadastra usuário com validação e o novo usuário entra", async ({ page, browser }) => {
  const email = `novo.${Date.now()}@demo.local`;
  const senha = "SenhaForte123";
  await entrar(page, USUARIOS.administrador);
  await page.goto("/admin/usuarios");

  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText("Informe o nome completo.")).toBeVisible();
  await expect(page.getByText("Escolha um perfil.")).toBeVisible();

  await page.getByLabel("Nome completo").fill("Pessoa de Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha inicial").fill("fraca");
  await page.getByLabel("Perfil", { exact: true }).selectOption({ label: "Estudante" });
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText("Mínimo de 10 caracteres").last()).toBeVisible();

  await page.getByLabel("Senha inicial").fill(senha);
  await page.getByRole("button", { name: "Cadastrar" }).click();
  await expect(page.getByText("Usuário cadastrado.")).toBeVisible();
  await expect(page.getByRole("cell", { name: new RegExp(email) })).toBeVisible();

  // persistência: o novo usuário consegue entrar e recebe a notificação de boas-vindas
  const outro = await browser.newContext();
  const p2 = await outro.newPage();
  await entrar(p2, email, senha);
  await p2.goto("/notificacoes");
  await expect(p2.getByText("Bem-vindo à plataforma")).toBeVisible();
  await outro.close();

  // inativar bloqueia o acesso
  await page.reload();
  await page.getByRole("button", { name: "Inativar Pessoa de Teste" }).last().click();
  await expect(page.getByRole("row", { name: new RegExp(email) }).getByText("Inativo")).toBeVisible();
  const terceiro = await browser.newContext();
  const p3 = await terceiro.newPage();
  await p3.goto("/login");
  await p3.getByLabel("E-mail").fill(email);
  await p3.getByLabel("Senha", { exact: true }).fill(senha);
  await p3.getByRole("button", { name: "Entrar" }).click();
  await p3.waitForURL("/");
  await expect(p3.getByText("Sem empresa vinculada").first()).toBeVisible();
  await terceiro.close();
});

test("administrador não consegue tirar do próprio perfil a gestão de usuários", async ({ page }) => {
  await entrar(page, USUARIOS.administrador);
  await page.goto("/admin/perfis");
  await expect(page.getByRole("checkbox", { name: "Gerenciar usuários e vínculos para Administrador" })).toBeDisabled();
});

test("permissão retirada some do menu do perfil e volta ao conceder", async ({ page, browser }) => {
  await entrar(page, USUARIOS.administrador);
  await page.goto("/admin/perfis");
  const caixa = page.getByRole("checkbox", { name: "Usar o laboratório de simulações (dados fictícios) para Estudante" });
  await expect(caixa).toBeChecked();
  await caixa.uncheck();
  await expect(caixa).not.toBeChecked();

  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await entrar(p, USUARIOS.estudante);
  await expect(p.getByRole("navigation", { name: "Menu principal" }).getByRole("link", { name: /Laboratório/ })).toHaveCount(0);
  await ctx.close();

  await caixa.check();
  await expect(caixa).toBeChecked();
});

test("dados da empresa: valida CNPJ e salva", async ({ page }) => {
  await entrar(page, USUARIOS.administrador);
  await page.goto("/admin/configuracoes");
  await page.getByLabel("CNPJ (opcional)").fill("123");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("CNPJ deve ter 14 dígitos.")).toBeVisible();
  await page.getByLabel("CNPJ (opcional)").fill("");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Dados da empresa salvos.")).toBeVisible();
  await expect(page.getByText("Pendente de configuração.")).toBeVisible();
});
