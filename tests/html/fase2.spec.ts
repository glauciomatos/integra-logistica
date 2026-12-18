import { expect, test, type Page } from "@playwright/test";
import { abrir } from "./apoio";

const ir = (page: Page, hash: string) => page.goto(page.url().split("#")[0] + hash);
const toast = (page: Page) => page.locator(".toast");
const conteudo = (page: Page) => page.locator("#conteudo");
async function demo(page: Page) {
  const r = await abrir(page, "#/gestao/estoques");
  await page.getByRole("button", { name: "Carregar demonstração" }).click();
  await expect(page.locator(".faixa-demo")).toBeVisible();
  return r;
}

test("transportes: cadastros validados, confirmação de entrega e indicadores", async ({ page }) => {
  const { erros, externos } = await demo(page);
  await ir(page, "#/gestao/transportes");
  await expect(page.locator("h1")).toHaveText("Transportes");
  await expect(conteudo(page)).toContainText("ENT-0005");
  await expect(conteudo(page).locator(".indicador").first()).toContainText("Em trânsito");

  // Transportadora com CNPJ inválido e veículo com placa inválida
  await ir(page, "#/gestao/transportes/transportadoras");
  await page.getByLabel("Nome", { exact: true }).fill("Frota Própria Teste");
  await page.getByLabel("CNPJ (opcional)").fill("11.222.333/0001-82");
  await page.getByRole("button", { name: "Cadastrar transportadora" }).click();
  await expect(page.locator('[data-campo="cnpj"] .erro')).toContainText("CNPJ inválido");
  await page.getByLabel("CNPJ (opcional)").fill("");
  await page.getByText("Frota própria da empresa").click();
  await page.getByRole("button", { name: "Cadastrar transportadora" }).click();
  await expect(conteudo(page).locator("table")).toContainText("Frota Própria Teste");
  await ir(page, "#/gestao/transportes/veiculos");
  await page.getByLabel("Transportadora").selectOption({ label: "Frota Própria Teste (Rodoviário)" });
  await page.getByLabel("Placa ou identificação").fill("12345");
  await page.getByLabel("Tipo").fill("Van");
  await page.getByLabel("Capacidade de carga").fill("1200");
  await page.getByRole("button", { name: "Cadastrar veículo" }).click();
  await expect(page.locator('[data-campo="identificacao"] .erro')).toContainText("Placa");
  await page.getByLabel("Placa ou identificação").fill("XYZ9A88");
  await page.getByRole("button", { name: "Cadastrar veículo" }).click();
  await expect(conteudo(page).locator("table")).toContainText("XYZ9A88");

  // Confirmar a entrega em trânsito: incompleta sem problema → erro; completa → ok
  await ir(page, "#/gestao/transportes");
  await page.getByRole("link", { name: "ENT-0005" }).click();
  await expect(page.locator("h1")).toHaveText("Entrega ENT-0005");
  await page.getByLabel("Quem recebeu").fill("Almoxarife");
  await page.getByText("Não (gera ocorrência)").click();
  await page.getByRole("button", { name: "Confirmar entrega" }).click();
  await expect(page.locator('[data-campo="problema"] .erro')).not.toBeEmpty();
  await page.getByText("Sim", { exact: true }).click();
  await page.getByRole("button", { name: "Confirmar entrega" }).click();
  await expect(toast(page)).toContainText("Entrega confirmada");
  await expect(conteudo(page).locator(".filtros")).toContainText("No prazo");

  // Custos e indicadores do período, com o OTIF calculado
  await ir(page, "#/gestao/transportes/custos");
  await expect(conteudo(page)).toContainText("OTIF");
  await expect(conteudo(page)).toContainText("Apoio Marítimo Atlântico (fictícia)");
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("nova entrega a partir de um romaneio e bloqueio de peso acima da capacidade", async ({ page }) => {
  const { erros } = await demo(page);
  // Novo pedido → separação → conferência (com peso) → romaneio
  await ir(page, "#/gestao/expedicao/novo");
  await page.getByLabel("Cliente ou destino").fill("Plataforma P-09 (teste)");
  await page.getByLabel("Produto").selectOption({ label: "CIM-50 · Saco de cimento 50 kg" });
  await page.getByLabel("Quantidade").fill("2");
  await page.getByRole("button", { name: "Criar pedido" }).click();
  await page.getByRole("button", { name: "Gerar lista de separação" }).click();
  await page.getByLabel("Conferido de CIM-50").fill("2");
  await page.getByLabel("Volumes").fill("1");
  await page.getByLabel("Peso total (opcional)").fill("7000");
  await page.getByRole("button", { name: "Confirmar conferência" }).click();
  await page.getByRole("link", { name: "Montar carga (romaneio)" }).click();
  await page.getByLabel("Transportadora").fill("Transportes Maré (fictícia)");
  await page.getByLabel("Placa").fill("ABC1D23");
  await page.getByLabel("Motorista").fill("Motorista Teste");
  await page.getByRole("button", { name: "Emitir romaneio e liberar" }).click();
  await expect(page.locator("h1")).toContainText("Romaneio");

  await ir(page, "#/gestao/transportes");
  await expect(conteudo(page)).toContainText("romaneio(s) sem entrega registrada");
  await conteudo(page).locator(".aviso a").first().click();
  await expect(page.getByLabel("Destino")).toHaveValue("Plataforma P-09 (teste)");
  await expect(page.getByLabel("Peso (opcional)")).toHaveValue("7000");
  await page.getByLabel("Transportadora").selectOption({ label: "Transportes Maré (fictícia)" });
  await page.getByLabel("Veículo (opcional)").selectOption({ label: "ABC1D23 · Caminhão toco (Transportes Maré (fictícia))" });
  await page.getByLabel("Frete").fill("850");
  await page.getByRole("button", { name: "Registrar saída da entrega" }).click();
  await expect(page.locator('[data-campo="pesoKg"] .erro')).toContainText("capacidade");
  await page.getByLabel("Veículo (opcional)").selectOption({ label: "Não informar" });
  await page.getByRole("button", { name: "Registrar saída da entrega" }).click();
  await expect(page.locator("h1")).toHaveText("Entrega ENT-0006");
  await expect(conteudo(page)).toContainText("R$ 850");
  expect(erros).toEqual([]);
});

test("distribuição: etapas do pedido e devolução que volta ao estoque", async ({ page }) => {
  const { erros } = await demo(page);
  await ir(page, "#/gestao/distribuicao");
  await expect(conteudo(page)).toContainText("Taxa de devolução");
  await page.getByRole("button", { name: /Em trânsito/ }).click();
  await expect(conteudo(page).locator("tbody tr")).toHaveCount(1);

  await ir(page, "#/gestao/distribuicao/devolucoes");
  await expect(conteudo(page)).toContainText("DEV-0002");
  await page.getByLabel("Pedido").selectOption({ index: 1 });
  await expect(conteudo(page)).toContainText("Devolver agora");
  await page.locator('input[name="q0"]').fill("1");
  await page.getByLabel("Destino do material").selectOption("estoque");
  await page.getByRole("button", { name: "Registrar devolução" }).click();
  await expect(page.locator('[data-campo="enderecoId"] .erro')).not.toBeEmpty();
  await page.getByLabel("Endereço (se voltar ao estoque)").selectOption({ label: "A-01-01-01" });
  await page.getByRole("button", { name: "Registrar devolução" }).click();
  await expect(toast(page)).toContainText("voltou ao estoque");
  await expect(conteudo(page).locator("table").last()).toContainText("DEV-0003");
  await ir(page, "#/gestao/estoques/movimentacoes");
  await expect(conteudo(page).locator("tbody tr").first()).toContainText("DEV-0003");
  expect(erros).toEqual([]);
});

test("planejamento: metas, gargalo previsto e plano de ação 5W2H", async ({ page }) => {
  const { erros } = await demo(page);
  await ir(page, "#/gestao/planejamento");
  await expect(conteudo(page).locator(".indicador")).toHaveCount(7);
  await expect(conteudo(page)).toContainText(/Meta: ≥ 90%/);
  await page.getByLabel("Indicador").selectOption("ocupacao");
  await page.getByLabel("Meta", { exact: true }).fill("150");
  await page.getByRole("button", { name: "Salvar meta" }).click();
  await expect(page.locator('[data-campo="alvo"] .erro')).toContainText("Entre 0 e 100");
  await page.getByLabel("Meta", { exact: true }).fill("85");
  await page.getByRole("button", { name: "Salvar meta" }).click();
  await expect(toast(page)).toContainText("Meta salva");

  await ir(page, "#/gestao/planejamento/capacidade");
  await expect(conteudo(page)).toContainText("Hoje");
  await page.getByLabel("Pedidos expedidos por dia").fill("1");
  await page.getByRole("button", { name: "Salvar capacidade" }).click();
  await expect(conteudo(page).locator(".aviso.critico:not(.erro-form)")).toContainText("Gargalo previsto");

  await ir(page, "#/gestao/planejamento/acoes");
  await page.getByRole("button", { name: "Incluir no plano" }).click();
  await expect(page.locator('[data-campo="oque"] .erro')).not.toBeEmpty();
  await page.getByLabel("O quê (a ação)").fill("Reforçar a equipe de separação na véspera do barco");
  await page.getByLabel("Por quê (o motivo)").fill("Gargalo previsto na expedição");
  await page.getByLabel("Onde").fill("Expedição");
  await page.getByLabel("Quem (responsável)").fill("Supervisor");
  await page.getByLabel("Como (passos)").fill("Remanejar 1 pessoa do recebimento");
  await page.getByRole("button", { name: "Incluir no plano" }).click();
  await expect(toast(page)).toContainText("Ação incluída");
  const linha = conteudo(page).locator("tr", { hasText: "Reforçar a equipe" });
  await linha.getByRole("button", { name: "Iniciar" }).click();
  await expect(conteudo(page).locator("tr", { hasText: "Reforçar a equipe" })).toContainText("Em andamento");
  await conteudo(page).locator("tr", { hasText: "Reforçar a equipe" }).getByRole("button", { name: "Concluir" }).click();
  await expect(conteudo(page).locator("tr", { hasText: "Reforçar a equipe" })).toContainText("Concluída");
  expect(erros).toEqual([]);
});

test("ferramentas de gestão: curva ABC, GUT, Ishikawa, PDCA e SWOT salvos", async ({ page }) => {
  const { erros } = await abrir(page, "#/ferramentas/gestao");
  await expect(conteudo(page).locator(".card-calc")).toHaveCount(6);

  await ir(page, "#/ferramentas/gestao/abc");
  await page.getByLabel(/Itens: um por linha/).fill("Item A; 50\nItem B; 30\nItem C; 10\nItem D; 6\nItem E; 4");
  await page.getByRole("button", { name: "Calcular a curva" }).click();
  await expect(conteudo(page).locator(".indicador").first()).toContainText("2 item(ns)");
  await expect(conteudo(page).locator("tbody tr").nth(2)).toContainText("90%");
  await page.getByLabel("Título da análise").fill("ABC de teste");
  await page.getByRole("button", { name: "Salvar análise" }).click();
  await expect(toast(page)).toContainText("Curva ABC salva");
  await expect(page.locator("h1")).toHaveText("ABC de teste");

  await ir(page, "#/ferramentas/gestao/gut");
  await page.getByLabel("Título da análise").fill("Prioridades da doca");
  const linhas = page.locator("[data-gut]");
  await linhas.nth(0).getByLabel("Problema", { exact: true }).fill("Fila de caminhões");
  await linhas.nth(1).getByLabel("Problema", { exact: true }).fill("Avaria na descarga");
  await linhas.nth(1).getByLabel("G").selectOption("5");
  await linhas.nth(1).getByLabel("U").selectOption("5");
  await page.getByRole("button", { name: "Salvar análise" }).click();
  await expect(toast(page)).toContainText("Matriz GUT salva");
  await expect(conteudo(page).locator("tbody tr").first()).toContainText("Avaria na descarga");
  await expect(conteudo(page).locator("tbody tr").first()).toContainText("75");

  await ir(page, "#/ferramentas/gestao/ishikawa");
  await page.getByLabel("Título da análise").fill("Divergências no recebimento");
  await page.getByLabel("Problema (efeito)").fill("Notas com falta de itens");
  await page.getByLabel("Método", { exact: true }).fill("Conferência sem roteiro\nSem contagem cega");
  await page.getByLabel("Medida", { exact: true }).fill("Balança sem aferição");
  await page.getByRole("button", { name: "Salvar análise" }).click();
  await expect(conteudo(page).locator(".ishikawa")).toContainText("Sem contagem cega");

  await ir(page, "#/ferramentas/gestao/pdca");
  await page.getByLabel("Título da análise").fill("Reduzir atrasos");
  await page.getByLabel("Problema ou meta de melhoria").fill("OTD abaixo de 95%");
  await page.getByLabel("Fase atual").selectOption("check");
  await page.getByLabel("Verificar (C)", { exact: true }).fill("OTD subiu para 93%");
  await page.getByRole("button", { name: "Salvar análise" }).click();
  await expect(conteudo(page).locator(".pdca-fase.atual")).toContainText("OTD subiu para 93%");

  await ir(page, "#/ferramentas/gestao/swot");
  await page.getByLabel("Título da análise").fill("Terceirizar o transporte");
  await page.getByLabel("Forças", { exact: true }).fill("Equipe treinada");
  await page.getByLabel("Ameaças", { exact: true }).fill("Alta do diesel");
  await page.getByRole("button", { name: "Salvar análise" }).click();
  await expect(conteudo(page).locator(".swot-ameacas")).toContainText("Alta do diesel");

  await ir(page, "#/ferramentas/gestao");
  await expect(conteudo(page).locator("table tbody tr")).toHaveCount(5);
  await conteudo(page).getByRole("link", { name: "Terceirizar o transporte" }).click();
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(toast(page)).toContainText("Análise excluída");
  await expect(conteudo(page).locator("table tbody tr")).toHaveCount(4);
  expect(erros).toEqual([]);
});
