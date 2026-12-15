import { expect, test, type Locator, type Page } from "@playwright/test";
import { AVALIACOES, CASOS, EXERCICIOS, GLOSSARIO, LICOES, SIMULACOES, TRILHA, type Questao } from "../../src/lib/aprendizagem";
import { abrir } from "./apoio";

/** Responde a questão certo (padrão) ou errado, dentro do fieldset dela. */
async function responder(raiz: Locator, q: Questao, certo = true) {
  const f = raiz.locator(`[data-q="${q.id}"]`);
  switch (q.tipo) {
    case "escolha": {
      const i = certo ? q.correta : (q.correta + 1) % q.opcoes.length;
      await f.locator(`input[value="${i}"]`).check();
      break;
    }
    case "multipla":
      for (const [i, o] of q.opcoes.entries()) if (o.correta === certo) await f.locator(`input[value="${i}"]`).check();
      break;
    case "numero":
      await f.locator("input").fill(certo ? String(q.resposta).replace(".", ",") : String(q.resposta + 1000));
      break;
    case "classificar":
      for (const [i, it] of q.itens.entries()) await f.locator(`select[name="${q.id}-${i}"]`).selectOption({ value: String(certo ? it.correta : (it.correta + 1) % q.categorias.length) });
      break;
  }
}
const ir = (page: Page, hash: string) => page.goto(page.url().split("#")[0] + hash);

test("biblioteca: filtro por área, glossário e lição marcada como lida", async ({ page }) => {
  const { erros, externos } = await abrir(page, "#/aprendizagem/biblioteca");
  await expect(page.locator(".card-calc")).toHaveCount(LICOES.length);
  await page.getByRole("button", { name: "Materiais e produtos perigosos" }).click();
  await expect(page.locator(".card-calc")).toHaveCount(LICOES.filter((l) => l.area === "materiais").length);
  await expect(page.locator("#lista-glossario li")).toHaveCount(GLOSSARIO.length);
  await page.getByLabel("Procurar termo").fill("danfe");
  await expect(page.locator("#lista-glossario li:not(.oculto)")).not.toHaveCount(0);
  await page.getByLabel("Procurar termo").fill("zzzz");
  await expect(page.locator("#glossario-vazio")).toBeVisible();

  const l = LICOES[0]!;
  await ir(page, `#/aprendizagem/biblioteca/${l.id}`);
  await expect(page.locator("h1")).toHaveText(l.titulo);
  await expect(page.locator("#conteudo")).toContainText("Pontos-chave");
  await page.getByRole("button", { name: "Marcar como lida" }).click();
  await expect(page.locator("#selo-lida")).toContainText("Lida");
  await page.reload();
  await expect(page.getByRole("button", { name: "Desmarcar leitura" })).toBeVisible();
  await ir(page, "#/");
  await expect(page.locator("#conteudo")).toContainText(`1 de ${LICOES.length} lições lidas`);
  await expect(page.getByRole("link", { name: /Continuar:/ })).toBeVisible();
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("exercícios: erro mostra a resposta certa, acerto conta e fica salvo", async ({ page }) => {
  const c = EXERCICIOS[0]!;
  const q = c.questoes[0]!;
  const { erros } = await abrir(page, `#/aprendizagem/exercicios/${c.id}`);
  const form = page.locator(`form[data-q="${q.id}"]`);
  await form.getByRole("button", { name: "Verificar" }).click();
  await expect(page.locator(`#fb-${q.id}`)).toContainText("Responda antes de verificar.");
  await responder(form, q, false);
  await form.getByRole("button", { name: "Verificar" }).click();
  await expect(page.locator(`#fb-${q.id}`)).toContainText("Ainda não.");
  await expect(page.locator(`#fb-${q.id}`)).toContainText("Resposta certa:");
  await responder(form, q, true);
  await form.getByRole("button", { name: "Verificar" }).click();
  await expect(page.locator(`#fb-${q.id}`)).toContainText("Certo!");
  await expect(page.locator("#contador-ex")).toContainText(`1 de ${c.questoes.length} acertadas`);
  await page.reload();
  await expect(page.locator("#contador-ex")).toContainText(`1 de ${c.questoes.length} acertadas`);
  await expect(page.locator(`form[data-q="${q.id}"]`)).toContainText("Você já acertou esta");
  expect(erros).toEqual([]);
});

test("exercícios: todos os tipos de questão aceitam a resposta certa", async ({ page }) => {
  await abrir(page);
  for (const c of EXERCICIOS) {
    await ir(page, `#/aprendizagem/exercicios/${c.id}`);
    for (const q of c.questoes) {
      const form = page.locator(`form[data-q="${q.id}"]`);
      await responder(form, q);
      await form.getByRole("button", { name: "Verificar" }).click();
      await expect(page.locator(`#fb-${q.id}`), q.id).toContainText("Certo!");
    }
    await expect(page.locator("#contador-ex")).toContainText(`${c.questoes.length} de ${c.questoes.length} acertadas`);
  }
});

test("avaliação: exige todas as respostas, dá a nota e guarda a melhor", async ({ page }) => {
  const a = AVALIACOES[0]!;
  const { erros } = await abrir(page, `#/aprendizagem/avaliacoes/${a.id}`);
  const form = page.locator("#form-avaliacao");
  await page.getByRole("button", { name: "Entregar avaliação" }).click();
  await expect(page.locator("#resultado-av")).toContainText(`Faltam ${a.questoes.length}`);
  // Tudo errado primeiro: nota baixa
  for (const q of a.questoes) await responder(form, q, false);
  await page.getByRole("button", { name: "Entregar avaliação" }).click();
  await expect(page.locator("#resultado-av")).toContainText("Ainda não chegou ao mínimo");
  await page.getByRole("button", { name: "Limpar respostas" }).click();
  for (const q of a.questoes) await responder(form, q, true);
  await page.getByRole("button", { name: "Entregar avaliação" }).click();
  await expect(page.locator("#resultado-av")).toContainText("Aprovado");
  await expect(page.locator("#resultado-av .nota-final b")).toHaveText("100");
  await ir(page, "#/aprendizagem/avaliacoes");
  await expect(page.locator("#conteudo")).toContainText("Aprovado · 100");
  await expect(page.locator("#conteudo")).toContainText("2 tentativa(s)");
  expect(erros).toEqual([]);
});

test("estudos de caso: pontuação por seção soma 100 com tudo certo", async ({ page }) => {
  await abrir(page);
  for (const c of CASOS) {
    await ir(page, `#/aprendizagem/estudos-de-caso/${c.id}`);
    const form = page.locator("#form-caso");
    for (const it of c.itens) await responder(form, it.questao);
    await page.getByRole("button", { name: "Entregar estudo de caso" }).click();
    await expect(page.locator("#resultado-caso .nota-final b"), c.id).toHaveText("100");
    await expect(page.locator("#resultado-caso tbody tr")).toHaveCount(new Set(c.itens.map((i) => i.secao)).size);
  }
  await ir(page, "#/aprendizagem/trilhas/recebimento-expedicao");
  await expect(page.locator("#mod-caso").locator("..")).toContainText("2/2");
});

test("laboratório: simulação do corte calcula a folga e registra o desafio", async ({ page }) => {
  const { erros } = await abrir(page, "#/aprendizagem/laboratorio/sim-corte");
  // 6 pessoas × 30/h = 180/h; 1200 pedidos = 6 h 40 min + 60 min de almoço → 15:40; corte 15:00
  await expect(page.locator("#res-corte .linha-res.destaque .v")).toHaveText("−40 min");
  await expect(page.locator("#res-corte")).toHaveClass(/tom-critico/);
  await page.getByLabel("Pessoas na separação").fill("8");
  // 240/h → 5 h + 60 min → 14:00 → folga 1 h
  await expect(page.locator("#res-corte .linha-res.destaque .v")).toHaveText("1 h");
  await expect(page.locator("#desafio-corte")).toContainText("Desafio cumprido");
  await page.getByLabel("Início da separação").fill("8h");
  await expect(page.locator("#res-corte")).toContainText("HH:MM");
  await ir(page, "#/aprendizagem/laboratorio");
  await expect(page.locator(".card-calc").first()).toContainText("Desafio cumprido");
  expect(erros).toEqual([]);
});

test("laboratório: doca manual × automático e comparação de tempos", async ({ page }) => {
  const { erros } = await abrir(page, "#/aprendizagem/laboratorio/sim-doca");
  await expect(page.locator("#res-doca .linha-res.destaque .v")).toHaveText("4 h 20 min");
  await page.locator("#cen-cilindros").getByRole("button", { name: "Automático" }).click();
  await expect(page.locator("#cen-cilindros")).toContainText("Melhor: manual.");
  await page.locator("#cen-cilindros").getByRole("button", { name: "Manual" }).click();
  await page.locator("#cen-caixas").getByRole("button", { name: "Automático" }).click();
  await page.locator("#cen-mista").getByRole("button", { name: "Manual" }).click();
  await expect(page.locator("#doca-status")).toContainText("Desafio cumprido");
  await page.getByLabel("Volumes da carga").fill("12");
  await expect(page.locator("#res-doca")).toContainText("6 min");
  expect(erros).toEqual([]);
});

test("trilha: progresso completo chega a 100% e dados inválidos são descartados", async ({ page }) => {
  await abrir(page);
  const completo = {
    lidas: [...LICOES.map((l) => l.id), "inventada"],
    acertos: EXERCICIOS.flatMap((e) => e.questoes.map((q) => q.id)),
    avaliacoes: { ...Object.fromEntries(AVALIACOES.map((a) => [a.id, { melhor: 90, tentativas: 1, ultima: "" }])), falsa: { melhor: 100 } },
    casos: Object.fromEntries(CASOS.map((c) => [c.id, { melhor: 80, tentativas: 2, ultima: "" }])),
    simulacoes: SIMULACOES.map((s) => s.id),
  };
  await page.evaluate((ap) => localStorage.setItem("integra-logistica:v1", JSON.stringify({ aprendizagem: ap })), completo);
  await ir(page, `#/aprendizagem/trilhas/${TRILHA.id}`);
  await page.reload();
  await expect(page.locator("#conteudo .anel span").first()).toHaveText("100%");
  await expect(page.locator("#conteudo")).toContainText("Parabéns");
  await ir(page, "#/");
  await expect(page.locator("#conteudo")).toContainText("Trilha concluída");
  // Lixo no armazenamento não quebra o app
  await page.evaluate(() => localStorage.setItem("integra-logistica:v1", JSON.stringify({ aprendizagem: { lidas: "x", avaliacoes: { "av-fundamentos": { melhor: 999 } } } })));
  await page.reload();
  await expect(page.locator("#conteudo")).toContainText(`0 de ${LICOES.length} lições lidas`);
});
