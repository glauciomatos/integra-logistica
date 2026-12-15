import { expect, type Page } from "@playwright/test";

export const SENHA = process.env.SEED_ADMIN_PASSWORD!;
const dominio = process.env.SEED_ADMIN_EMAIL!.split("@")[1];
export const USUARIOS = {
  administrador: process.env.SEED_ADMIN_EMAIL!,
  gestor: `gestor@${dominio}`,
  profissional: `profissional@${dominio}`,
  estudante: `estudante@${dominio}`,
};

export async function entrar(page: Page, email: string, senha = SENHA) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL("/");
}
