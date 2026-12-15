import { describe, expect, it } from "vitest";
import {
  AVALIACOES,
  CASOS,
  CENARIOS_DOCA,
  EXERCICIOS,
  GLOSSARIO,
  LICOES,
  PROGRESSO_VAZIO,
  TRILHA,
  corrigir,
  desafioCorteCumprido,
  etapaConcluida,
  notaConjunto,
  progressoTrilha,
  registrarResultado,
  respostaCerta,
  simularCorte,
  temposDoca,
  type Progresso,
  type Questao,
} from "@/lib/aprendizagem";
import { indicadorPorSlug } from "@/lib/indicadores";
import { porSlug } from "@/lib/calculadoras";

const todasQuestoes: Questao[] = [...EXERCICIOS.flatMap((e) => e.questoes), ...AVALIACOES.flatMap((a) => a.questoes), ...CASOS.flatMap((c) => c.itens.map((i) => i.questao))];

/** Resposta que acerta tudo, para testar a correção e os gabaritos. */
function respostaCorreta(q: Questao) {
  switch (q.tipo) {
    case "escolha": return q.correta;
    case "numero": return String(q.resposta).replace(".", ",");
    case "classificar": return q.itens.map((i) => i.correta);
    case "multipla": return q.opcoes.flatMap((o, i) => (o.correta ? [i] : []));
  }
}

describe("conteúdo", () => {
  it("lições têm conteúdo, material e ligações válidas", () => {
    expect(LICOES.length).toBe(10);
    expect(new Set(LICOES.map((l) => l.id)).size).toBe(LICOES.length);
    for (const l of LICOES) {
      expect(l.blocos.length, l.id).toBeGreaterThan(0);
      expect(l.pontosChave.length, l.id).toBeGreaterThan(0);
      for (const c of l.calculadoras ?? []) expect(porSlug(c), `${l.id} → ${c}`).toBeDefined();
      for (const i of l.indicadores ?? []) expect(indicadorPorSlug(i), `${l.id} → ${i}`).toBeDefined();
    }
    expect(GLOSSARIO.length).toBeGreaterThan(20);
  });
  it("não cita marcas das ferramentas nem a instituição dos materiais", () => {
    const tudo = JSON.stringify({ LICOES, GLOSSARIO, EXERCICIOS, AVALIACOES, CASOS, TRILHA });
    for (const proibido of [/firjan/i, /senai/i, /chatgpt/i, /gemini/i, /copilot/i, /shopee/i, /amazon/i, /magalu/i, /mercado livre/i, /petrobras/i]) expect(tudo).not.toMatch(proibido);
  });
  it("ids de questões são únicos e as questões são coerentes", () => {
    const ids = todasQuestoes.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of todasQuestoes) {
      expect(q.explicacao.length, q.id).toBeGreaterThan(5);
      if (q.tipo === "escolha") expect(q.correta, q.id).toBeLessThan(q.opcoes.length);
      if (q.tipo === "classificar") for (const it of q.itens) expect(it.correta, q.id).toBeLessThan(q.categorias.length);
      if (q.tipo === "multipla") expect(q.opcoes.some((o) => o.correta), q.id).toBe(true);
    }
  });
  it("estudos de caso somam 100 pontos, como a rubrica do material", () => {
    for (const c of CASOS) expect(c.itens.reduce((s, i) => s + i.pontos, 0), c.id).toBe(100);
  });
});

describe("correção", () => {
  it("a resposta do gabarito sempre tira nota máxima", () => {
    for (const q of todasQuestoes) expect(corrigir(q, respostaCorreta(q)), q.id).toEqual({ nota: 1, correta: true, respondida: true });
  });
  it("sem resposta vale zero e não conta como respondida", () => {
    for (const q of todasQuestoes) {
      const c = corrigir(q, undefined);
      expect(c.nota, q.id).toBe(0);
      expect(c.respondida, q.id).toBe(false);
    }
  });
  it("número aceita formato brasileiro e tolerância", () => {
    const q = CASOS[1]!.itens.find((i) => i.questao.id === "b4b")!.questao;
    expect(corrigir(q, "1,35").correta).toBe(true);
    expect(corrigir(q, "1.35").correta).toBe(true);
    expect(corrigir(q, "0,95").correta).toBe(false);
  });
  it("classificar dá nota parcial e múltipla desconta marcação errada", () => {
    const cl = EXERCICIOS[0]!.questoes.find((q) => q.id === "f5")!;
    expect(corrigir(cl, [0, 1, 0, 0]).nota).toBe(0.5);
    const mu = EXERCICIOS[1]!.questoes.find((q) => q.id === "m10")!;
    expect(corrigir(mu, [0, 1, 2]).nota).toBe(1);
    expect(corrigir(mu, [0, 1, 2, 3]).correta).toBe(false);
    expect(corrigir(mu, [0, 3]).nota).toBe(0);
    expect(corrigir(mu, [3, 4]).nota).toBe(0);
  });
  it("nota do conjunto e texto da resposta certa", () => {
    const qs = AVALIACOES[0]!.questoes;
    const todas = Object.fromEntries(qs.map((q) => [q.id, respostaCorreta(q)]));
    expect(notaConjunto(qs, todas)).toBe(100);
    expect(notaConjunto(qs, {})).toBe(0);
    expect(respostaCerta(qs.find((q) => q.id === "af3")!)).toBe("6 h");
  });
});

describe("trilha e progresso", () => {
  it("todas as etapas da trilha existem", () => {
    for (const m of TRILHA.modulos) for (const e of m.etapas) expect(etapaConcluida(e, PROGRESSO_VAZIO), `${e.tipo}:${e.id}`).toBe(false);
    expect(progressoTrilha(PROGRESSO_VAZIO).percentual).toBe(0);
    expect(progressoTrilha(PROGRESSO_VAZIO).proxima).toEqual({ tipo: "licao", id: "duas-portas" });
  });
  it("concluir tudo fecha a trilha; nota abaixo de 70 não conclui", () => {
    const p: Progresso = {
      lidas: LICOES.map((l) => l.id),
      acertos: EXERCICIOS.flatMap((e) => e.questoes.map((q) => q.id)),
      avaliacoes: Object.fromEntries(AVALIACOES.map((a) => [a.id, { melhor: 70, tentativas: 1, ultima: "" }])),
      casos: Object.fromEntries(CASOS.map((c) => [c.id, { melhor: 85, tentativas: 1, ultima: "" }])),
      simulacoes: ["sim-corte", "sim-doca"],
    };
    expect(progressoTrilha(p).concluida).toBe(true);
    p.casos["caso-offshore"] = { melhor: 69.5, tentativas: 2, ultima: "" };
    expect(progressoTrilha(p).concluida).toBe(false);
  });
  it("exercícios concluem com 70% de acertos", () => {
    const conj = EXERCICIOS[0]!;
    const n = Math.ceil(conj.questoes.length * 0.7);
    const p = { ...PROGRESSO_VAZIO, acertos: conj.questoes.slice(0, n).map((q) => q.id) };
    expect(etapaConcluida({ tipo: "exercicios", id: conj.id }, p)).toBe(true);
    const p2 = { ...PROGRESSO_VAZIO, acertos: conj.questoes.slice(0, n - 1).map((q) => q.id) };
    expect(etapaConcluida({ tipo: "exercicios", id: conj.id }, p2)).toBe(false);
  });
  it("registrar resultado guarda a melhor nota", () => {
    const r1 = registrarResultado(undefined, 60, "a");
    const r2 = registrarResultado(r1, 50, "b");
    expect(r2).toEqual({ melhor: 60, tentativas: 2, ultima: "b" });
  });
});

describe("simulações", () => {
  it("corte: números da aula de introdução", () => {
    const sem = simularCorte({ pedidos: 1200, pessoas: 6, ritmoPessoa: 25, inicio: "08:00", pausa: 0, corte: "16:00" })!;
    expect(sem.ritmoEquipe).toBe(150);
    expect(sem.folga).toBe(0);
    const com = simularCorte({ pedidos: 1200, pessoas: 6, ritmoPessoa: 25, inicio: "08:00", pausa: 60, corte: "16:00" })!;
    expect(com.fim).toBe(17 * 60);
    expect(com.folga).toBe(-60);
    expect(desafioCorteCumprido({ pedidos: 1200, pessoas: 6, ritmoPessoa: 25, inicio: "08:00", pausa: 60, corte: "16:00" })).toBe(false);
    expect(desafioCorteCumprido({ pedidos: 1200, pessoas: 8, ritmoPessoa: 25, inicio: "08:00", pausa: 60, corte: "16:00" })).toBe(true); // 200/h → 6 h → 15h, 60 min de folga
    expect(desafioCorteCumprido({ pedidos: 1200, pessoas: 8, ritmoPessoa: 25, inicio: "08:00", pausa: 0, corte: "16:00" })).toBe(false);
    expect(simularCorte({ pedidos: 1200, pessoas: 0, ritmoPessoa: 25, inicio: "08:00", pausa: 0, corte: "16:00" })).toBeNull();
  });
  it("doca: tempos da aula 8 e cenários coerentes", () => {
    expect(temposDoca(600, 30, 4)).toEqual({ manual: 300, auto: 40, diferenca: 260 });
    for (const c of CENARIOS_DOCA) if (c.perigosa) expect(c.correta).toBe("manual");
  });
});
