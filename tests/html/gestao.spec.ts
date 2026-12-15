import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { abrir } from "./apoio";

const ir = (page: Page, hash: string) => page.goto(page.url().split("#")[0] + hash);
const toast = (page: Page) => page.locator(".toast");

async function comPerfil(page: Page, papel: string) {
  await page.evaluate((p) => localStorage.setItem("integra-logistica:v1", JSON.stringify({ perfil: { nome: "Pessoa Teste", papel: p } })), papel);
  await page.reload();
}

test("fluxo completo: cadastros → compra → recebimento com divergência → expedição → relatório", async ({ page }) => {
  const { erros, externos } = await abrir(page, "#/gestao/estoques");
  await expect(page.getByRole("button", { name: "Carregar demonstração" })).toBeVisible();
  await page.getByRole("link", { name: "Começar do zero" }).click();

  // Categoria e produto
  await page.getByLabel("Nome da categoria").fill("Peças");
  await page.getByRole("button", { name: "Salvar categoria" }).click();
  await expect(page.locator("#conteudo table")).toContainText("Peças");
  await page.getByRole("link", { name: "cadastrar produtos" }).click();
  await page.getByRole("button", { name: "Cadastrar produto" }).click();
  await expect(page.locator('[data-campo="codigo"] .erro')).not.toBeEmpty();
  await page.getByLabel("Código (SKU)").fill("flt-hid");
  await page.getByLabel("Descrição").fill("Filtro hidráulico");
  await page.getByLabel("Categoria").selectOption({ label: "Peças" });
  await page.getByLabel("Unidade").fill("pc");
  await page.getByLabel("Estoque mínimo").fill("10");
  await page.getByRole("button", { name: "Cadastrar produto" }).click();
  await expect(page.locator("#conteudo table")).toContainText("FLT-HID");

  // Endereços
  await ir(page, "#/gestao/armazenagem");
  for (const pos of ["01", "02"]) {
    await page.getByLabel("Rua").fill("A");
    await page.getByLabel("Prédio").fill("01");
    await page.getByLabel("Nível").fill("01");
    await page.getByLabel("Posição").fill(pos);
    await page.getByRole("button", { name: "Criar endereço" }).click();
    await expect(page.locator(".mapa-ends .end")).toHaveCount(Number(pos));
  }

  // Fornecedor e pedido de compra
  await ir(page, "#/gestao/compras/fornecedores");
  await page.getByLabel("Nome", { exact: true }).fill("Metalúrgica Teste");
  await page.getByLabel("CNPJ (opcional)").fill("11.222.333/0001-82");
  await page.getByRole("button", { name: "Cadastrar fornecedor" }).click();
  await expect(page.locator('[data-campo="cnpj"] .erro')).toContainText("CNPJ inválido");
  await page.getByLabel("CNPJ (opcional)").fill("11.222.333/0001-81");
  await page.getByRole("button", { name: "Cadastrar fornecedor" }).click();
  await expect(page.locator("#conteudo table")).toContainText("Metalúrgica Teste");
  await ir(page, "#/gestao/compras/novo");
  await page.getByLabel("Fornecedor").selectOption({ label: "Metalúrgica Teste" });
  await page.getByLabel("Produto").selectOption({ label: "FLT-HID · Filtro hidráulico" });
  await page.getByLabel("Quantidade").fill("40");
  await page.getByRole("button", { name: "Criar pedido" }).click();
  await expect(page.locator("h1")).toHaveText("Pedido PC-0001");

  // Recebimento: nota com 36 (material M3), contagem cega 35 com 1 avariado
  await page.getByRole("link", { name: "Receber este pedido" }).click();
  await expect(page.getByLabel("Quantidade")).toHaveValue("40");
  await page.getByLabel("Quantidade").fill("36");
  await page.getByLabel("Número da nota fiscal").fill("8841");
  await page.getByLabel("Guardar em").selectOption({ label: "A-01-01-01" });
  await page.getByLabel("Chave de acesso da NF-e (opcional)").fill("123");
  await page.getByRole("button", { name: "Registrar chegada" }).click();
  await expect(page.locator('[data-campo="nfChave"] .erro')).toContainText("44 números");
  await page.getByLabel("Chave de acesso da NF-e (opcional)").fill("");
  await page.getByRole("button", { name: "Registrar chegada" }).click();
  await expect(page.locator("h1")).toHaveText("Recebimento REC-0001");
  await expect(page.locator("#conteudo")).toContainText("A quantidade da nota fica oculta");
  await expect(page.locator("#conteudo table")).not.toContainText("36");
  await page.getByLabel("Contado de FLT-HID").fill("35");
  await page.getByLabel("Avariados de FLT-HID").fill("1");
  await page.getByRole("button", { name: "Registrar contagem" }).click();
  for (const t of ["Falta", "Avaria", "Nota diferente do pedido"]) await expect(page.locator("#conteudo")).toContainText(t);
  await page.getByRole("button", { name: "Aprovar e dar entrada" }).click();
  await expect(page.locator("#conteudo")).toContainText("Concluído em");
  await ir(page, "#/gestao/estoques");
  await expect(page.locator("#conteudo table")).toContainText("34 pc");
  await ir(page, "#/gestao/compras");
  await expect(page.locator("#conteudo table")).toContainText("Parcial");
  await ir(page, "#/gestao/recebimento/ocorrencias");
  await expect(page.locator("#conteudo tbody tr")).toHaveCount(3);

  // Expedição: pedido 30 → separa → conferência errada bloqueia → romaneio
  await ir(page, "#/gestao/expedicao/novo");
  await page.getByLabel("Cliente ou destino").fill("Plataforma P-09");
  await page.getByLabel("Produto").selectOption({ label: "FLT-HID · Filtro hidráulico" });
  await page.getByLabel("Quantidade").fill("30");
  await page.getByRole("button", { name: "Criar pedido" }).click();
  await page.getByRole("button", { name: "Gerar lista de separação" }).click();
  await expect(page.locator("#conteudo")).toContainText("Lista de separação");
  await page.getByLabel("Conferido de FLT-HID").fill("29");
  await page.getByLabel("Volumes").fill("2");
  await page.getByRole("button", { name: "Confirmar conferência" }).click();
  await expect(page.locator(".erro-form")).toContainText("Conferência não bate");
  await page.getByLabel("Conferido de FLT-HID").fill("30");
  await page.getByRole("button", { name: "Confirmar conferência" }).click();
  await page.getByRole("link", { name: "Montar carga (romaneio)" }).click();
  await page.getByLabel("Transportadora").fill("Transportes Teste");
  await page.getByLabel("Placa").fill("abc1d23");
  await page.getByLabel("Motorista").fill("Motorista Teste");
  await page.getByLabel("Número do lacre").fill("L-77");
  await page.getByRole("button", { name: "Emitir romaneio e liberar" }).click();
  await expect(page.locator("h1")).toHaveText("Romaneio ROM-0001");
  await expect(page.locator(".documento")).toContainText("ABC1D23");
  await ir(page, "#/gestao/estoques");
  await expect(page.locator("#conteudo table")).toContainText("4 pc");
  await expect(page.locator("#t-alertas")).toBeVisible();

  // Kardex do produto bate com o saldo
  await page.locator("#conteudo table a").first().click();
  await expect(page.locator("h1")).toContainText("FLT-HID");
  await expect(page.locator("#conteudo table").last().locator("tbody tr").first()).toContainText("4");

  // Relatório e planilha
  await ir(page, "#/relatorios/operacionais?r=movimentacoes");
  await expect(page.locator(".documento tbody tr")).toHaveCount(2);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Planilha (CSV)" }).click();
  const csv = readFileSync(await (await download).path(), "utf8");
  expect(csv.startsWith("﻿Nº;Data;Tipo")).toBe(true);
  expect(csv).toContain("Saída");
  await ir(page, "#/relatorios/gerenciais");
  await expect(page.locator("#conteudo")).toContainText("1 de 1 pedidos saíram no prazo");

  // Persistência
  await page.reload();
  await expect(page.locator("#conteudo")).toContainText("1 de 1 pedidos saíram no prazo");
  await ir(page, "#/atividades");
  await expect(page.locator("#conteudo")).toContainText("romaneio.emitir");
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("demonstração: dados identificados, inventário cego e evolução dos indicadores", async ({ page }) => {
  const { erros } = await abrir(page, "#/gestao/estoques");
  await page.getByRole("button", { name: "Carregar demonstração" }).click();
  await expect(page.locator(".faixa-demo")).toContainText("Dados de demonstração (fictícios)");
  await ir(page, "#/");
  await expect(page.locator("#t-gestao").locator("..")).toContainText("Demonstração");
  await ir(page, "#/gestao/armazenagem/inventario");
  await expect(page.locator("#conteudo tbody tr")).toHaveCount(1);
  await page.getByRole("checkbox", { name: /A-02-01-02/ }).check();
  await page.getByRole("button", { name: "Abrir inventário" }).click();
  await expect(page.locator("#conteudo")).toContainText("oculto");
  await page.locator(".entrada-tabela").first().fill("14");
  await page.getByRole("button", { name: "Concluir e ajustar" }).click();
  await expect(toast(page)).toContainText("Acuracidade: 100%");
  await ir(page, "#/relatorios/indicadores");
  await expect(page.locator(".grafico")).toHaveCount(4);
  await expect(page.locator("#conteudo table tbody tr")).toHaveCount(6);
  await ir(page, "#/ferramentas/modelos/ficha-conferencia");
  await page.getByLabel("Preencher com").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Usar" }).click();
  await expect(page.locator(".documento")).toContainText("NF");
  await expect(page.locator(".documento")).toContainText("DEMONSTRAÇÃO");
  await ir(page, "#/gestao/estoques");
  await page.getByRole("button", { name: "Apagar e começar do zero" }).click();
  await page.getByRole("button", { name: "Confirmar: apagar todos os dados de gestão" }).click();
  await expect(page.getByRole("button", { name: "Carregar demonstração" })).toBeVisible();
  expect(erros).toEqual([]);
});

test("checklist registra histórico com itens marcados", async ({ page }) => {
  await abrir(page, "#/ferramentas/checklists/expedicao");
  await page.getByRole("button", { name: "Registrar checklist" }).click();
  await expect(page.locator('[data-campo="referencia"] .erro')).not.toBeEmpty();
  await page.getByLabel("Referência (nota, pedido, placa, turno…)").fill("PED-0001");
  const itens = page.locator('input[name="item"]');
  await itens.nth(0).check();
  await itens.nth(1).check();
  await expect(page.locator("#progresso-check")).toHaveText("2 de 10 itens verificados");
  await page.getByRole("button", { name: "Registrar checklist" }).click();
  await expect(page.locator("#conteudo table")).toContainText("PED-0001");
  await expect(page.locator("#conteudo table")).toContainText("2/10");
});

test("perfis: profissional não aprova divergência e estudante não vê a gestão", async ({ page }) => {
  await abrir(page, "#/gestao/estoques");
  await page.getByRole("button", { name: "Carregar demonstração" }).click();
  await comPerfil(page, "profissional");
  await ir(page, "#/gestao/recebimento");
  await page.locator("#conteudo table a").first().click();
  await page.getByLabel("Contado de OXI-CIL").fill("5");
  await page.getByLabel("Contado de CIM-50").fill("30");
  await page.getByRole("button", { name: "Registrar contagem" }).click();
  await expect(page.locator("#conteudo")).toContainText("um gestor precisa aprovar");
  await expect(page.getByRole("button", { name: /Aprovar e dar entrada/ })).toHaveCount(0);
  await expect(page.locator(".faixa-demo button")).toHaveCount(0);
  await comPerfil(page, "estudante");
  await ir(page, "#/gestao/estoques");
  await expect(page.locator("#conteudo")).toContainText("Indisponível para o seu perfil");
  await expect(page.locator("#menu")).not.toContainText("Estoques");
});
