import { describe, expect, it } from "vitest";
import { CALCULADORAS, conferir, executar, formatarDuracao, formatarHora, lerHora, lerNumero, normalInversa, porSlug, validarEntrada } from "@/lib/calculadoras";

describe("números", () => {
  it("lê números no padrão brasileiro e internacional", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("0,85")).toBe(0.85);
    expect(lerNumero("0.85")).toBe(0.85);
    expect(lerNumero("1.200")).toBe(1200);
    expect(lerNumero("1.200.000")).toBe(1200000);
    expect(lerNumero(" 42 ")).toBe(42);
    expect(lerNumero("")).toBeUndefined();
    expect(lerNumero("abc")).toBeNull();
    expect(lerNumero("1,2,3")).toBeNull();
  });
  it("lê e formata horas e durações", () => {
    expect(lerHora("08:30")).toBe(510);
    expect(lerHora("24:00")).toBeNull();
    expect(lerHora("8h")).toBeNull();
    expect(formatarHora(684)).toBe("11:24");
    expect(formatarHora(1500)).toBe("01:00 (+1 dia)");
    expect(formatarDuracao(260)).toBe("4 h 20 min");
    expect(formatarDuracao(204)).toBe("3 h 24 min");
    expect(formatarDuracao(68 / 60, true)).toBe("1 min 8 s");
  });
  it("inversa da normal confere com a tabela", () => {
    expect(normalInversa(0.9)).toBeCloseTo(1.2816, 4);
    expect(normalInversa(0.95)).toBeCloseTo(1.6449, 4);
    expect(normalInversa(0.99)).toBeCloseTo(2.3263, 4);
    expect(normalInversa(0.5)).toBeCloseTo(0, 9);
    expect(normalInversa(0.01)).toBeCloseTo(-2.3263, 4);
    expect(() => normalInversa(1)).toThrow();
  });
});

describe("catálogo", () => {
  it("tem as 16 calculadoras com slugs únicos e conteúdo completo", () => {
    expect(CALCULADORAS).toHaveLength(16);
    expect(new Set(CALCULADORAS.map((c) => c.slug)).size).toBe(16);
    for (const c of CALCULADORAS) {
      expect(c.formula.length, c.slug).toBeGreaterThan(0);
      expect(c.premissas.length, c.slug).toBeGreaterThan(0);
      expect(c.explicacao.length, c.slug).toBeGreaterThan(40);
      expect(c.verificacao.length, c.slug).toBeGreaterThan(0);
      if (c.fonte.tipo === "complementar") expect(c.fonte.referencias.length).toBeGreaterThan(0);
      else expect(c.fonte.materiais.length).toBeGreaterThan(0);
    }
  });
  it("o exemplo de cada calculadora é válido", () => {
    for (const c of CALCULADORAS) expect(executar(c, c.exemplo.entrada).ok, c.slug).toBe(true);
  });
});

describe("casos de verificação (mesmos do botão Conferir os cálculos)", () => {
  for (const c of CALCULADORAS) {
    for (const r of conferir(c)) {
      it(`${c.titulo}: ${r.caso}`, () => {
        for (const d of r.detalhes) expect(d.obtido, d.rotulo).toEqual(typeof d.esperado === "number" ? expect.closeTo(d.esperado, 2) : d.esperado);
        expect(r.ok).toBe(true);
      });
    }
  }
});

describe("validação", () => {
  const giro = porSlug("giro-de-estoque")!;
  it("exige campos obrigatórios e números válidos", () => {
    const r = validarEntrada(giro, { saidas: "", inicial: "abc", final: "-1", dias: "0" });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erros.saidas).toMatch(/obrigatório/);
      expect(r.erros.inicial).toMatch(/número/);
      expect(r.erros.final).toMatch(/mínimo 0/);
      expect(r.erros.dias).toMatch(/maior que 0/);
    }
  });
  it("estoque médio zero não divide por zero", () => {
    const r = executar(giro, { saidas: "10", inicial: "0", final: "0", dias: "30" });
    expect(r.ok).toBe(false);
  });
  it("campos condicionais só valem quando visíveis", () => {
    const es = porSlug("estoque-de-seguranca")!;
    expect(executar(es, { nivel: "95", desvio: "20", leadtime: "9", variavel: "nao" }).ok).toBe(true);
    expect(executar(es, { nivel: "95", desvio: "20", leadtime: "9", variavel: "sim" }).ok).toBe(false);
  });
  it("regras de negócio cruzadas", () => {
    expect(executar(porSlug("acuracidade-de-estoque")!, { contados: "10", corretos: "11" }).ok).toBe(false);
    expect(executar(porSlug("ocupacao-de-armazenagem")!, { base: "posicoes", capacidade: "10", ocupado: "11" }).ok).toBe(false);
    expect(executar(porSlug("separacao-e-corte")!, { pedidos: "10", ritmo: "5", inicio: "16:00", corte: "08:00" }).ok).toBe(false);
    expect(executar(porSlug("nivel-de-servico")!, { pedidos: "10", completos: "9", unidadesPedidas: "100" }).ok).toBe(false);
    expect(executar(porSlug("acuracidade-de-estoque")!, { contados: "10,5", corretos: "5" }).ok).toBe(false);
  });
  it("conferência por peso detecta peso correto e diferença que não fecha", () => {
    const c = porSlug("conferencia-por-peso")!;
    const ok = executar(c, { quantidade: "12", pesoUnitario: "0,45", tara: "0,4", lido: "5,8" });
    expect(ok.ok && ok.tom).toBe("ok");
    const semTara = executar(c, { quantidade: "12", pesoUnitario: "0,45", tara: "0", lido: "4,45" });
    expect(semTara.ok && semTara.interpretacao[0]).toMatch(/não fecha/);
  });
  it("carga por posição: erro comum sem tambor e palete daria 680 kg", () => {
    const r = executar(porSlug("carga-por-posicao")!, { litros: "200", densidade: "0,85", embalagem: "0", porPalete: "4", palete: "0", limite: "700" });
    expect(r.ok && r.linhas.find((l) => l.rotulo === "Peso do palete montado")?.valor).toBe(680);
  });
});
