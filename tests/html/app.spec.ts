import { expect, test } from "@playwright/test";
import { CALCULADORAS } from "../../src/lib/calculadoras";
import { abrir } from "./apoio";

test("dashboard abre sem erros, sem internet e mostra os ambientes", async ({ page, context }) => {
  await context.setOffline(true);
  const { erros, externos } = await abrir(page);
  await expect(page).toHaveTitle(/Dashboard · Integra Logística/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Bom dia|Boa tarde|Boa noite/);
  for (const t of ["Gestão logística", "Ferramentas técnicas", "Aprendizagem"]) await expect(page.locator(".ambientes")).toContainText(t);
  await expect(page.getByRole("region", { name: "Indicadores de resumo" })).toContainText("Calculadoras disponíveis16");
  for (const s of ["Início", "Gestão logística", "Ferramentas", "Aprendizagem", "Relatórios", "Administração"]) await expect(page.locator("#menu")).toContainText(s);
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("lista de calculadoras e filtros", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras");
  await expect(page.locator(".card-calc")).toHaveCount(16);
  await page.getByRole("button", { name: "Dos materiais" }).click();
  await expect(page.locator(".card-calc")).toHaveCount(4);
  await page.getByRole("button", { name: "Transportes" }).click();
  await expect(page.locator(".card-calc")).toHaveCount(2);
});

test("calculadora: exemplo, resultado, fórmula, histórico e atividades", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/giro-de-estoque");
  await expect(page.locator(".formula")).toContainText("Giro = Saídas no período ÷ Estoque médio");
  await expect(page.locator("#resultado")).toContainText("Preencha os 4 campos obrigatórios");
  await page.getByRole("button", { name: "Carregar exemplo" }).click();
  await expect(page.locator('[data-rotulo="Giro"] .v')).toHaveText("6");
  await expect(page.locator('[data-rotulo="Dias por giro"] .v')).toHaveText("60");
  // cálculo automático ao digitar
  await page.getByLabel("Saídas no período (custo ou quantidade)").fill("2.400.000");
  await expect(page.locator('[data-rotulo="Giro"] .v')).toHaveText("12");
  await page.getByRole("button", { name: "Salvar no histórico" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Cálculo salvo" })).toBeVisible();
  await page.goto(page.url().split("#")[0] + "#/atividades");
  await expect(page.locator(".lista li")).toHaveCount(1);
  await expect(page.locator(".lista")).toContainText("Giro: 12 vezes no período");
  await page.locator(".lista a").first().click();
  await expect(page.getByLabel("Saídas no período (custo ou quantidade)")).toHaveValue("2.400.000");
  await page.goto(page.url().split("#")[0] + "#/");
  await expect(page.getByRole("region", { name: "Indicadores de resumo" })).toContainText("Cálculos salvos: 1");
});

test("validação dos campos", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/cobertura-de-estoque");
  await page.getByRole("button", { name: "Calcular", exact: true }).click();
  await expect(page.locator('[data-campo="estoque"] .erro')).toHaveText("Campo obrigatório.");
  await expect(page.getByLabel("Estoque disponível")).toBeFocused();
  await page.getByLabel("Estoque disponível").fill("abc");
  await expect(page.locator('[data-campo="estoque"] .erro')).toHaveText("Digite um número, por exemplo 12,5.");
  await page.getByLabel("Estoque disponível").fill("1500");
  await page.getByLabel("Demanda média").fill("0");
  await expect(page.locator('[data-campo="demanda"] .erro')).toHaveText("Deve ser maior que 0.");
  await page.getByLabel("Demanda média").fill("60");
  await expect(page.locator('[data-rotulo="Cobertura"] .v')).toHaveText("25");
});

test("campos condicionais: lead time variável", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/estoque-de-seguranca");
  await expect(page.getByLabel("Desvio-padrão do lead time")).toHaveCount(0);
  await page.getByLabel("O lead time também varia?").selectOption("sim");
  await expect(page.getByLabel("Desvio-padrão do lead time")).toBeVisible();
  for (const [r, v] of [["Nível de serviço desejado", "95"], ["Desvio-padrão da demanda diária", "20"], ["Lead time médio", "9"], ["Demanda média diária", "100"], ["Desvio-padrão do lead time", "2"]]) await page.getByLabel(r).fill(v);
  await expect(page.locator('[data-rotulo="Estoque de segurança"] .v')).toHaveText("344");
});

test("conferir os cálculos: todas as calculadoras conferem na tela", async ({ page }) => {
  await abrir(page);
  for (const c of CALCULADORAS) {
    await page.goto(page.url().split("#")[0] + `#/ferramentas/calculadoras/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.titulo);
    await page.locator("#secao-conferir summary").click();
    await page.getByRole("button", { name: "Conferir agora" }).click();
    await expect(page.locator("#conferencia"), c.slug).toContainText("Todos os casos conferem.");
    // exemplo carregado sempre produz resultado
    await page.getByRole("button", { name: "Carregar exemplo" }).click();
    await expect(page.locator("#resultado .linha-res.destaque"), c.slug).toBeVisible();
  }
});

test("favoritos e tema persistem após recarregar", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/frete");
  await page.getByRole("button", { name: "Favoritar" }).click();
  await expect(page.getByRole("button", { name: "Favorita" })).toHaveAttribute("aria-pressed", "true");
  await page.goto(page.url().split("#")[0] + "#/configuracoes");
  await page.getByRole("button", { name: "Roxo escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "roxo-escuro");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "roxo-escuro");
  await page.goto(page.url().split("#")[0] + "#/");
  await expect(page.getByRole("region", { name: "Ferramentas favoritas" })).toContainText("Frete");
});

test("perfil de demonstração muda o menu e bloqueia módulos fora do perfil", async ({ page }) => {
  await abrir(page, "#/configuracoes");
  await page.getByLabel("Seu nome").fill("");
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.locator("#erro-nome")).toHaveText("Informe um nome com pelo menos 2 letras.");
  await page.getByLabel("Seu nome").fill("Maria Silva <b>x</b>");
  await page.getByLabel("Perfil", { exact: true }).selectOption("estudante");
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.locator(".usuario")).toContainText("Maria Silva <b>x</b>"); // texto escapado, não HTML
  await expect(page.locator(".usuario .avatar")).toHaveText("MS");
  await expect(page.locator("#menu")).not.toContainText("Gestão logística");
  await expect(page.locator("#menu")).not.toContainText("Perfis e permissões");
  await expect(page.locator("#menu")).toContainText("Configurações"); // backup e aparência valem para todos
  await page.goto(page.url().split("#")[0] + "#/gestao/estoques");
  await expect(page.locator("#conteudo")).toContainText("não usa este módulo");
});

test("todos os módulos do menu funcionam no HTML (nenhum 'em breve')", async ({ page }) => {
  await abrir(page);
  await expect(page.locator("#menu")).not.toContainText("Fase 2");
  await expect(page.locator("#menu")).not.toContainText("Etapa");
  for (const hash of ["#/gestao/transportes", "#/gestao/distribuicao", "#/gestao/planejamento", "#/ferramentas/gestao"]) {
    await page.goto(page.url().split("#")[0] + hash);
    await expect(page.locator("#conteudo")).not.toContainText("ainda não foi construído");
  }
});

test("busca no cabeçalho", async ({ page }) => {
  await abrir(page);
  await page.getByRole("searchbox", { name: "Buscar" }).fill("lote economico");
  await expect(page.locator("#busca-resultados")).toContainText("Lote econômico de compra");
  await page.getByRole("searchbox", { name: "Buscar" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lote econômico de compra");
});

test("notificações: contador e marcar como lidas", async ({ page }) => {
  await abrir(page);
  await expect(page.locator(".contador")).toHaveText("5");
  await page.getByRole("button", { name: /Notificações/ }).click();
  await expect(page.locator("#painel-notificacoes")).toContainText("Calculadoras disponíveis");
  await expect(page.locator("#painel-notificacoes")).toContainText("Fase 2 disponível");
  await page.locator("#painel-notificacoes").getByRole("button", { name: "Marcar como lidas" }).click();
  await expect(page.locator(".contador")).toHaveCount(0);
});

test("backup: exportar, apagar e importar", async ({ page }) => {
  await abrir(page, "#/ferramentas/calculadoras/lead-time");
  await page.getByRole("button", { name: "Favoritar" }).click();
  await page.goto(page.url().split("#")[0] + "#/configuracoes");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar dados" }).click()]);
  const caminho = await download.path();
  await page.getByRole("button", { name: "Apagar dados" }).click();
  await page.getByRole("button", { name: "Confirmar: apagar tudo" }).click();
  await page.goto(page.url().split("#")[0] + "#/");
  await expect(page.getByRole("region", { name: "Ferramentas favoritas" })).not.toContainText("Lead time");
  await page.goto(page.url().split("#")[0] + "#/configuracoes");
  await page.locator("#importar").setInputFiles({ name: "ruim.json", mimeType: "application/json", buffer: Buffer.from('{"x":1}') });
  await expect(page.locator("#msg-backup")).toContainText("Arquivo inválido");
  await page.locator("#importar").setInputFiles(caminho!);
  await page.goto(page.url().split("#")[0] + "#/");
  await expect(page.getByRole("region", { name: "Ferramentas favoritas" })).toContainText("Lead time");
});

test("versão pública não oferece o perfil Administrador e converte o antigo para Gestor", async ({ page }) => {
  await abrir(page, "#/configuracoes");
  const opcoes = await page.getByLabel("Perfil", { exact: true }).locator("option").allTextContents();
  expect(opcoes).toEqual(["Gestor", "Profissional de logística", "Estudante"]);
  await expect(page.locator(".usuario")).toContainText("Gestor");
  await expect(page.locator("#menu")).not.toContainText("Usuários");
  await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem("integra-logistica:v1") ?? "{}");
    localStorage.setItem("integra-logistica:v1", JSON.stringify({ ...e, versao: 1, perfil: { nome: "Antigo Admin", papel: "administrador" } }));
  });
  await page.reload();
  await expect(page.locator(".usuario")).toContainText("Gestor");
  await expect(page.locator(".usuario")).not.toContainText("Administrador");
});
