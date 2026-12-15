import { describe, expect, it } from "vitest";
import { CALC_INDICADORES, CALCULADORAS, conferir, executar, porSlug } from "@/lib/calculadoras";
import { INDICADORES, indicadorDoCalculo, indicadorPorSlug } from "@/lib/indicadores";

describe("biblioteca de indicadores", () => {
  it("tem os 10 indicadores pedidos, com todos os campos da ficha", () => {
    expect(INDICADORES.map((i) => i.slug).sort()).toEqual(
      ["acuracidade-de-estoque", "cobertura-de-estoque", "custo-logistico", "giro-de-estoque", "nivel-de-servico", "ocupacao-de-armazenagem", "otd", "otif", "produtividade-de-separacao", "taxa-de-ruptura"].sort(),
    );
    for (const i of INDICADORES) {
      for (const campo of [i.definicao, i.objetivo, i.formula, i.frequencia, i.exemplo]) expect(campo.length, i.slug).toBeGreaterThan(10);
      expect(i.unidade.length, i.slug).toBeGreaterThan(0);
      expect(i.dados.length, i.slug).toBeGreaterThan(0);
      expect(i.interpretacao.length, i.slug).toBeGreaterThan(0);
      expect(i.acoes.length, i.slug).toBeGreaterThan(0);
      expect(i.referencias.length, i.slug).toBeGreaterThan(0);
    }
  });
  it("cada indicador aponta para um cálculo existente e relacionados válidos", () => {
    for (const i of INDICADORES) {
      expect(porSlug(i.calculo), i.slug).toBeDefined();
      for (const r of i.relacionados) expect(indicadorPorSlug(r), `${i.slug} → ${r}`).toBeDefined();
    }
    expect(indicadorDoCalculo("otif")?.slug).toBe("otif");
  });
  it("os cálculos próprios dos indicadores não entram na lista de 16 calculadoras", () => {
    expect(CALCULADORAS).toHaveLength(16);
    expect(CALC_INDICADORES.map((c) => c.slug)).toEqual(["otif", "otd", "taxa-de-ruptura", "custo-logistico"]);
  });
});

describe("cálculos dos indicadores", () => {
  for (const c of CALC_INDICADORES) {
    for (const r of conferir(c)) it(`${c.titulo}: ${r.caso}`, () => expect(r.detalhes.filter((d) => !d.ok)).toEqual([]));
    it(`${c.titulo}: exemplo válido`, () => expect(executar(c, c.exemplo.entrada).ok).toBe(true));
  }
  it("OTIF não aceita mais pedidos perfeitos que no prazo", () => {
    const r = executar(porSlug("otif")!, { entregues: "100", perfeitos: "90", noPrazo: "80" });
    expect(r.ok).toBe(false);
  });
  it("OTIF aponta a maior causa de falha", () => {
    const r = executar(porSlug("otif")!, { entregues: "100", perfeitos: "80", noPrazo: "95", completos: "82" });
    expect(r.ok && r.interpretacao.join(" ")).toMatch(/falta de itens/);
  });
  it("ruptura acima do limite é crítica e custo exige algum valor", () => {
    const r = executar(porSlug("taxa-de-ruptura")!, { ativos: "100", falta: "5", meta: "3" });
    expect(r.ok && r.tom).toBe("critico");
    expect(executar(porSlug("custo-logistico")!, { transporte: "0", armazenagem: "0", estoque: "0", administrativo: "0", receita: "10" }).ok).toBe(false);
  });
  it("as fichas mostram os mesmos números dos cálculos", () => {
    const otif = executar(porSlug("otif")!, { entregues: "800", perfeitos: "728" });
    expect(otif.ok && otif.linhas[0]!.valor).toBe(91);
    expect(indicadorPorSlug("otif")!.exemplo).toContain("91%");
  });
});
