/* eslint prefer-const: ["error", { destructuring: "all" }] */
// Fase 2: transportes, distribuição, planejamento operacional e ferramentas de gestão.
import { describe, expect, it } from "vitest";
import {
  BASE_VAZIA,
  acaoAtrasada,
  ajustarCustoEntrega,
  alternarTransportadora,
  avaliarMeta,
  cargaPrevista,
  confirmarEntrega,
  conferirPedido,
  criarPedidoCompra,
  criarPedidoSaida,
  curvaABC,
  emitirRomaneio,
  etapaDoPedido,
  excluirAnalise,
  funilDistribuicao,
  gerarDemo,
  matrizGUT,
  mudarSituacaoAcao,
  registrarDevolucao,
  registrarEntrega,
  registrarMovimento,
  registrarNaoEntrega,
  resumoTransportes,
  salvarAcao,
  salvarAnalise,
  salvarCapacidade,
  salvarCategoria,
  salvarEndereco,
  salvarFornecedor,
  salvarMeta,
  salvarProduto,
  salvarTransportadora,
  salvarVeiculo,
  saldoProduto,
  saldos,
  sanearBase,
  separarPedido,
  taxaDevolucao,
  valorIndicador,
  type Base,
  type Contexto,
  type Resultado,
} from "@/lib/gestao";

let seq = 0;
const AGORA = "2026-12-10T12:00:00.000Z";
const ctx = (extra: Partial<Contexto> = {}): Contexto => ({ agora: AGORA, usuario: "Teste", novoId: () => `id${++seq}`, podeRegistrar: true, podeAprovar: true, ...extra });
function ok(r: Resultado): { base: Base; id?: string } {
  if (!r.ok) throw new Error(r.erro + JSON.stringify(r.campos ?? {}));
  return r;
}
const depois = () => ctx({ agora: "2026-12-10T23:00:00.000Z" });
const PERIODO = { inicio: "2026-12-01", fim: "2026-12-31" };

/** Base com produto em estoque, transportadora, veículo e um pedido expedido em romaneio. */
function montar() {
  let b = structuredClone(BASE_VAZIA);
  const cat = ok(salvarCategoria(b, ctx(), { nome: "Peças" }));
  b = cat.base;
  const p1 = ok(salvarProduto(b, ctx(), { codigo: "FLT", descricao: "Filtro", categoriaId: cat.id!, unidade: "pc", estoqueMinimo: 0, pesoKg: 2 }));
  b = p1.base;
  const e1 = ok(salvarEndereco(b, ctx(), { rua: "A", predio: "01", nivel: "01", posicao: "01" }));
  b = e1.base;
  const e2 = ok(salvarEndereco(b, ctx(), { rua: "A", predio: "01", nivel: "01", posicao: "02" }));
  b = e2.base;
  b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1.id!, quantidade: 100, para: e1.id })).base;
  const t = ok(salvarTransportadora(b, ctx(), { nome: "Rápida", modal: "rodoviario", propria: false }));
  b = t.base;
  const v = ok(salvarVeiculo(b, ctx(), { identificacao: "abc1d23", tipo: "Van", capacidadeKg: 500, transportadoraId: t.id! }));
  b = v.base;
  const expedir = (q: number, peso = q * 2) => {
    const p = ok(criarPedidoSaida(b, ctx(), { cliente: "Cliente Norte", prazo: "2026-12-11T18:00", itens: [{ produtoId: p1.id!, quantidade: q }] }));
    b = p.base;
    b = ok(separarPedido(b, ctx(), p.id!)).base;
    b = ok(conferirPedido(b, ctx(), p.id!, { conferido: [{ produtoId: p1.id!, quantidade: q }], volumes: 1, pesoKg: peso })).base;
    const r = ok(emitirRomaneio(b, ctx(), { pedidoIds: [p.id!], transportadora: "Rápida", placa: "ABC1D23", motorista: "Motorista" }));
    b = r.base;
    return { pedido: p.id!, romaneio: r.id! };
  };
  const exp = expedir(10);
  return { get b() { return b; }, set b(x: Base) { b = x; }, p1: p1.id!, e1: e1.id!, e2: e2.id!, t: t.id!, v: v.id!, exp, expedir };
}
const CUSTO = { frete: 300, pedagio: 20, outros: 0 };

describe("transportes: cadastros", () => {
  it("valida transportadora (nome único, CNPJ) e veículo (placa no rodoviário, capacidade)", () => {
    const m = montar();
    expect(salvarTransportadora(m.b, ctx(), { nome: "rápida", modal: "rodoviario", propria: false }).ok).toBe(false);
    expect(salvarTransportadora(m.b, ctx(), { nome: "Outra", cnpj: "11.222.333/0001-82", modal: "rodoviario", propria: false }).ok).toBe(false);
    expect(m.b.veiculos[0]!.identificacao).toBe("ABC1D23");
    const r = salvarVeiculo(m.b, ctx(), { identificacao: "BARCO 1", tipo: "Barco", capacidadeKg: 0, transportadoraId: m.t });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos!).sort()).toEqual(["capacidadeKg", "identificacao"]);
    const mar = ok(salvarTransportadora(m.b, ctx(), { nome: "Marítima", modal: "maritimo", propria: false }));
    expect(salvarVeiculo(mar.base, ctx(), { identificacao: "Barco de apoio 1", tipo: "Barco", capacidadeKg: 1000, transportadoraId: mar.id! }).ok).toBe(true);
  });
  it("não inativa transportadora com entrega em trânsito", () => {
    const m = montar();
    m.b = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, veiculoId: m.v, prazoEntrega: "2026-12-12T10:00", custo: CUSTO })).base;
    expect(alternarTransportadora(m.b, ctx(), m.t).ok).toBe(false);
  });
});

describe("transportes: entregas", () => {
  it("a entrega herda pedidos, destino e peso do romaneio; não duplica o romaneio", () => {
    const m = montar();
    const r = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, veiculoId: m.v, prazoEntrega: "2026-12-12T10:00", distanciaKm: 80, custo: CUSTO }));
    const e = r.base.entregas[0]!;
    expect(e).toMatchObject({ numero: "ENT-0001", pedidos: [m.exp.pedido], destino: "Cliente Norte", pesoKg: 20, situacao: "em-transito" });
    expect(registrarEntrega(r.base, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }).ok).toBe(false);
  });
  it("bloqueia peso acima da capacidade e veículo de outra transportadora", () => {
    const m = montar();
    const pesada = m.expedir(10, 900);
    const r = registrarEntrega(m.b, ctx(), { romaneioId: pesada.romaneio, transportadoraId: m.t, veiculoId: m.v, prazoEntrega: "2026-12-12T10:00", custo: CUSTO });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.campos?.pesoKg).toContain("capacidade");
    const outra = ok(salvarTransportadora(m.b, ctx(), { nome: "Outra", modal: "outro", propria: true }));
    const r2 = registrarEntrega(outra.base, ctx(), { destino: "Cliente X", transportadoraId: outra.id!, veiculoId: m.v, prazoEntrega: "2026-12-12T10:00", custo: CUSTO });
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(Object.keys(r2.campos!)).toEqual(["veiculoId"]);
    expect(registrarEntrega(m.b, ctx(), { destino: "X", transportadoraId: m.t, prazoEntrega: "amanhã", custo: { frete: -1, pedagio: 0, outros: 0 } }).ok).toBe(false);
  });
  it("confirmação no prazo e completa não gera ocorrência; atrasada e incompleta gera duas", () => {
    const m = montar();
    const e1 = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-10T18:00", custo: CUSTO }));
    const okConf = ok(confirmarEntrega(e1.base, depois(), e1.id!, { entregueEm: "2026-12-10T13:30", completa: true, recebedor: "Ana" }));
    expect(okConf.base.ocorrencias.length).toBe(e1.base.ocorrencias.length);
    expect(okConf.base.entregas[0]).toMatchObject({ situacao: "entregue", completa: true });
    const ruim = ok(confirmarEntrega(e1.base, ctx({ agora: "2026-12-11T12:00:00.000Z" }), e1.id!, { entregueEm: "2026-12-11T09:00", completa: false, recebedor: "Ana", problema: "avaria", observacao: "Caixa amassada" }));
    const novas = ruim.base.ocorrencias.slice(0, 2).map((o) => o.tipo).sort();
    expect(novas).toEqual(["atraso", "avaria"]);
    expect(ruim.base.ocorrencias[0]!.ref).toEqual({ tipo: "entrega", id: e1.id });
  });
  it("valida a confirmação: futuro, antes da saída, problema obrigatório quando incompleta", () => {
    const m = montar();
    const e = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }));
    expect(confirmarEntrega(e.base, ctx(), e.id!, { entregueEm: "2026-12-20T10:00", completa: true, recebedor: "Ana" }).ok).toBe(false);
    expect(confirmarEntrega(e.base, ctx(), e.id!, { entregueEm: "2026-12-01T10:00", completa: true, recebedor: "Ana" }).ok).toBe(false);
    const r = confirmarEntrega(e.base, depois(), e.id!, { entregueEm: "2026-12-10T13:00", completa: false, recebedor: "Ana" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos!).sort()).toEqual(["observacao", "problema"]);
  });
  it("não entrega encerra a entrega, registra ocorrência e libera o romaneio para nova tentativa", () => {
    const m = montar();
    const e = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }));
    const n = ok(registrarNaoEntrega(e.base, ctx(), e.id!, { motivo: "recusa", descricao: "Cliente fechado" }));
    expect(n.base.entregas[0]!.situacao).toBe("nao-entregue");
    expect(n.base.ocorrencias[0]!.tipo).toBe("recusa");
    expect(confirmarEntrega(n.base, depois(), e.id!, { entregueEm: "2026-12-10T13:00", completa: true, recebedor: "Ana" }).ok).toBe(false);
    expect(registrarEntrega(n.base, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-13T10:00", custo: CUSTO }).ok).toBe(true);
  });
  it("correção de custo exige aprovação e fica auditada", () => {
    const m = montar();
    const e = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }));
    expect(ajustarCustoEntrega(e.base, ctx({ podeAprovar: false }), e.id!, { frete: 1, pedagio: 0, outros: 0 }).ok).toBe(false);
    const r = ok(ajustarCustoEntrega(e.base, ctx(), e.id!, { frete: 350, pedagio: 20, outros: 30 }));
    expect(r.base.auditoria[0]!.detalhe).toBe("ENT-0001: R$ 320 → R$ 400");
  });
  it("OTD e OTIF de entrega pelas calculadoras; não entregue conta como falha; custos por kg e km", () => {
    const m = montar();
    const a = m.exp;
    const bb = m.expedir(5);
    const c = m.expedir(5);
    let b = m.b;
    const ent = (rom: string, km: number) => {
      const r = ok(registrarEntrega(b, ctx(), { romaneioId: rom, transportadoraId: m.t, prazoEntrega: "2026-12-10T14:00", distanciaKm: km, custo: { frete: 100, pedagio: 0, outros: 0 } }));
      b = r.base;
      return r.id!;
    };
    const x = ent(a.romaneio, 50);
    const y = ent(bb.romaneio, 30);
    const z = ent(c.romaneio, 20);
    b = ok(confirmarEntrega(b, depois(), x, { entregueEm: "2026-12-10T13:00", completa: true, recebedor: "Ana" })).base; // perfeita
    b = ok(confirmarEntrega(b, depois(), y, { entregueEm: "2026-12-10T15:00", completa: true, recebedor: "Ana" })).base; // atrasada
    b = ok(registrarNaoEntrega(b, ctx(), z, { motivo: "extravio", descricao: "Carga extraviada" })).base;
    const r = resumoTransportes(b, PERIODO, AGORA);
    expect(r).toMatchObject({ encerradas: 3, entregues: 2, naoEntregues: 1, noPrazo: 1, perfeitas: 1, otd: 33.33, otif: 33.33, custoTotal: 300, custoPorEntrega: 100, custoPorKm: 3, custoPorKg: 7.5 });
    expect(r.porTransportadora[0]).toMatchObject({ entregas: 3, noPrazo: 1, custo: 300 });
    expect(valorIndicador(b, "otif", PERIODO, AGORA)).toBe(33.33);
  });
});

describe("distribuição", () => {
  it("acompanha a etapa do pedido de ponta a ponta", () => {
    const m = montar();
    const ped = m.b.pedidosSaida.find((p) => p.id === m.exp.pedido)!;
    expect(etapaDoPedido(m.b, ped)).toBe("aguardando-transporte");
    const e = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }));
    expect(etapaDoPedido(e.base, ped)).toBe("em-transito");
    const c = ok(confirmarEntrega(e.base, depois(), e.id!, { entregueEm: "2026-12-10T13:00", completa: true, recebedor: "Ana" }));
    expect(etapaDoPedido(c.base, ped)).toBe("entregue");
    expect(funilDistribuicao(c.base).etapas.entregue).toBe(1);
  });
  it("devolução em bom estado volta ao estoque com movimento rastreável; avaria não entra", () => {
    const m = montar();
    const antes = saldoProduto(m.b, m.p1);
    const r = ok(registrarDevolucao(m.b, ctx(), { pedidoId: m.exp.pedido, motivo: "desistencia", itens: [{ produtoId: m.p1, quantidade: 3 }], destino: "estoque", enderecoId: m.e2 }));
    expect(saldoProduto(r.base, m.p1)).toBe(antes + 3);
    const mov = r.base.movimentos.at(-1)!;
    expect(mov).toMatchObject({ tipo: "entrada", quantidade: 3, para: m.e2, origem: { tipo: "devolucao", documento: "DEV-0001" } });
    expect(r.base.ocorrencias[0]).toMatchObject({ tipo: "devolucao", ref: { tipo: "devolucao", id: r.id } });
    const av = ok(registrarDevolucao(r.base, ctx(), { pedidoId: m.exp.pedido, motivo: "avaria", itens: [{ produtoId: m.p1, quantidade: 2 }], destino: "avaria" }));
    expect(saldoProduto(av.base, m.p1)).toBe(antes + 3);
    // enviado 10, já voltaram 5: não pode voltar 6
    const demais = registrarDevolucao(av.base, ctx(), { pedidoId: m.exp.pedido, motivo: "outro", itens: [{ produtoId: m.p1, quantidade: 6 }], destino: "avaria" });
    expect(demais.ok).toBe(false);
    if (!demais.ok) expect(demais.erro).toContain("ainda pode voltar: 5");
  });
  it("devolução exige pedido expedido e endereço quando volta ao estoque", () => {
    const m = montar();
    const aberto = ok(criarPedidoSaida(m.b, ctx(), { cliente: "Cliente Sul", prazo: "2026-12-12T18:00", itens: [{ produtoId: m.p1, quantidade: 1 }] }));
    expect(registrarDevolucao(aberto.base, ctx(), { pedidoId: aberto.id!, motivo: "outro", itens: [{ produtoId: m.p1, quantidade: 1 }], destino: "avaria" }).ok).toBe(false);
    const semEnd = registrarDevolucao(m.b, ctx(), { pedidoId: m.exp.pedido, motivo: "outro", itens: [{ produtoId: m.p1, quantidade: 1 }], destino: "estoque" });
    expect(semEnd.ok).toBe(false);
    if (!semEnd.ok) expect(Object.keys(semEnd.campos!)).toEqual(["enderecoId"]);
  });
  it("taxa de devolução = pedidos com devolução ÷ pedidos entregues", () => {
    const m = montar();
    const e = ok(registrarEntrega(m.b, ctx(), { romaneioId: m.exp.romaneio, transportadoraId: m.t, prazoEntrega: "2026-12-12T10:00", custo: CUSTO }));
    let b = ok(confirmarEntrega(e.base, depois(), e.id!, { entregueEm: "2026-12-10T13:00", completa: true, recebedor: "Ana" })).base;
    b = ok(registrarDevolucao(b, ctx(), { pedidoId: m.exp.pedido, motivo: "avaria", itens: [{ produtoId: m.p1, quantidade: 1 }], destino: "avaria" })).base;
    expect(taxaDevolucao(b, PERIODO)).toEqual({ entregues: 1, devolvidos: 1, percentual: 100 });
  });
});

describe("planejamento operacional", () => {
  it("avalia metas com sentido e tolerância", () => {
    expect(avaliarMeta({ indicador: "otd-expedicao", alvo: 95, tolerancia: 5 }, 96)).toBe("ok");
    expect(avaliarMeta({ indicador: "otd-expedicao", alvo: 95, tolerancia: 5 }, 90)).toBe("atencao");
    expect(avaliarMeta({ indicador: "otd-expedicao", alvo: 95, tolerancia: 5 }, 89.9)).toBe("critico");
    expect(avaliarMeta({ indicador: "ruptura", alvo: 5, tolerancia: 2 }, 6.5)).toBe("atencao");
    expect(avaliarMeta({ indicador: "ruptura", alvo: 5, tolerancia: 2 }, 8)).toBe("critico");
    expect(avaliarMeta({ indicador: "ruptura", alvo: 5, tolerancia: 2 }, undefined)).toBe("sem-dados");
  });
  it("só quem aprova define metas e capacidade; valores validados", () => {
    const b = structuredClone(BASE_VAZIA);
    expect(salvarMeta(b, ctx({ podeAprovar: false }), { indicador: "otif", alvo: 90, tolerancia: 5 }).ok).toBe(false);
    expect(salvarMeta(b, ctx(), { indicador: "otif", alvo: 120, tolerancia: 5 }).ok).toBe(false);
    const r = ok(salvarMeta(b, ctx(), { indicador: "otif", alvo: 90, tolerancia: 5 }));
    const r2 = ok(salvarMeta(r.base, ctx(), { indicador: "otif", alvo: 92, tolerancia: 3 }));
    expect(r2.base.metas).toEqual([{ indicador: "otif", alvo: 92, tolerancia: 3 }]);
    expect(salvarCapacidade(b, ctx(), { expedicoesDia: 1.5, recebimentosDia: 1, entregasDia: 1 }).ok).toBe(false);
  });
  it("carga × capacidade: atrasados entram em hoje e gargalo é carga acima da capacidade", () => {
    const m = montar();
    let b = m.b;
    b = ok(criarPedidoSaida(b, ctx(), { cliente: "Cliente A", prazo: "2026-12-09T18:00", itens: [{ produtoId: m.p1, quantidade: 1 }] })).base; // atrasado
    b = ok(criarPedidoSaida(b, ctx(), { cliente: "Cliente B", prazo: "2026-12-10T18:00", itens: [{ produtoId: m.p1, quantidade: 1 }] })).base;
    b = ok(criarPedidoSaida(b, ctx(), { cliente: "Cliente C", prazo: "2026-12-12T18:00", itens: [{ produtoId: m.p1, quantidade: 1 }] })).base;
    const f = ok(salvarFornecedor(b, ctx(), { nome: "Fornecedor" }));
    b = ok(criarPedidoCompra(f.base, ctx(), { fornecedorId: f.id!, previsao: "2026-12-11", itens: [{ produtoId: m.p1, quantidade: 5 }] })).base;
    b = ok(salvarCapacidade(b, ctx(), { expedicoesDia: 1, recebimentosDia: 0, entregasDia: 2 })).base;
    const d = cargaPrevista(b, "2026-12-10", 3);
    expect(d.map((x) => x.data)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(d[0]).toMatchObject({ carga: { expedicoes: 2, recebimentos: 0 }, atrasados: { expedicoes: 1 }, gargalos: ["expedicoes"] });
    expect(d[0]!.utilizacao).toEqual({ expedicoes: 200, entregas: 0 });
    expect(d[1]!.carga.recebimentos).toBe(1);
    expect(d[2]!.gargalos).toEqual([]);
  });
  it("plano de ação 5W2H: validação, fluxo de situação e atraso", () => {
    const b = structuredClone(BASE_VAZIA);
    const r = salvarAcao(b, ctx(), { oque: "", porque: "", onde: "", quem: "", quando: "x", como: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos!).sort()).toEqual(["como", "onde", "oque", "porque", "quando", "quem"]);
    const a = ok(salvarAcao(b, ctx(), { oque: "Treinar conferentes", porque: "Divergências repetidas", onde: "Doca 1", quem: "Líder", quando: "2026-12-05", como: "Treino de 1 hora" }));
    expect(acaoAtrasada(a.base.acoes[0]!, "2026-12-10")).toBe(true);
    expect(mudarSituacaoAcao(a.base, ctx({ podeAprovar: false }), a.id!, "cancelada").ok).toBe(false);
    const c = ok(mudarSituacaoAcao(a.base, ctx(), a.id!, "concluida"));
    expect(c.base.acoes[0]).toMatchObject({ situacao: "concluida", concluidaEm: AGORA });
    expect(acaoAtrasada(c.base.acoes[0]!, "2026-12-10")).toBe(false);
    expect(mudarSituacaoAcao(c.base, ctx(), a.id!, "em-andamento").ok).toBe(false);
  });
});

describe("ferramentas de gestão", () => {
  it("curva ABC: ordena, acumula e classifica pelo acumulado anterior", () => {
    const r = curvaABC([{ nome: "C", valor: 10 }, { nome: "A", valor: 50 }, { nome: "E", valor: 4 }, { nome: "B", valor: 30 }, { nome: "D", valor: 6 }]);
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas.map((l) => [l.nome, l.acumulado, l.classe])).toEqual([["A", 50, "A"], ["B", 80, "A"], ["C", 90, "B"], ["D", 96, "B"], ["E", 100, "C"]]);
    expect(r.classes.A).toEqual({ itens: 2, pctItens: 40, pctValor: 80 });
    const um = curvaABC([{ nome: "Grande", valor: 90 }, { nome: "Pequeno", valor: 10 }]);
    expect(um.ok && um.linhas[0]!.classe).toBe("A");
    expect(curvaABC([{ nome: "X", valor: 0 }]).ok).toBe(false);
    expect(curvaABC([{ nome: "X", valor: 1 }], { a: 90, b: 80 }).ok).toBe(false);
    expect(curvaABC([{ nome: "X", valor: -1 }]).ok).toBe(false);
  });
  it("matriz GUT: prioridade = G × U × T, notas inteiras de 1 a 5", () => {
    const r = matrizGUT([{ problema: "Atraso", g: 3, u: 3, t: 3 }, { problema: "Avaria", g: 5, u: 4, t: 3 }]);
    expect(r.ok && r.linhas.map((l) => [l.problema, l.prioridade, l.posicao])).toEqual([["Avaria", 60, 1], ["Atraso", 27, 2]]);
    expect(matrizGUT([{ problema: "Atraso", g: 6, u: 1, t: 1 }]).ok).toBe(false);
  });
  it("salva análises com conteúdo saneado, exige título e permite excluir", () => {
    const b = structuredClone(BASE_VAZIA);
    expect(salvarAnalise(b, ctx(), { tipo: "swot", titulo: "x", conteudo: { forcas: ["A"] } }).ok).toBe(false);
    expect(salvarAnalise(b, ctx(), { tipo: "swot", titulo: "Vazia", conteudo: {} }).ok).toBe(false);
    const r = ok(salvarAnalise(b, ctx(), { tipo: "ishikawa", titulo: "Atrasos", conteudo: { problema: "Atrasos na saída", causas: { metodo: ["Sem corte", "", "Fila"], invasor: ["x"] }, extra: "<script>" } }));
    const c = r.base.analises[0]!.conteudo as { causas: Record<string, string[]> };
    expect(c.causas.metodo).toEqual(["Sem corte", "Fila"]);
    expect(Object.keys(c.causas)).not.toContain("invasor");
    expect(Object.keys(r.base.analises[0]!.conteudo)).not.toContain("extra");
    expect(salvarAnalise(b, ctx(), { tipo: "gut", titulo: "GUT", conteudo: { itens: [{ problema: "Atraso", g: 9, u: 1, t: 1 }] } }).ok).toBe(false);
    const x = ok(excluirAnalise(r.base, ctx(), r.id!));
    expect(x.base.analises).toEqual([]);
    expect(x.base.auditoria[0]!.acao).toBe("analise.excluir");
  });
});

describe("demonstração e saneamento da fase 2", () => {
  it("a demonstração cria entregas, devoluções, metas, ações e análises coerentes", () => {
    let i = 0;
    const b = gerarDemo(new Date(2026, 11, 18, 15), () => `d${++i}`);
    expect(b.entregas.length).toBe(5);
    expect(b.entregas.filter((e) => e.situacao === "em-transito").length).toBe(1);
    expect(b.devolucoes.map((d) => d.destino).sort()).toEqual(["avaria", "estoque"]);
    expect(b.metas.length).toBe(6);
    expect(b.acoes.length).toBe(2);
    expect(b.analises.map((a) => a.tipo).sort()).toEqual(["abc", "ishikawa"]);
    for (const v of saldos(b).values()) expect(v).toBeGreaterThanOrEqual(0);
  });
  it("backup da fase 2 volta igual; ids maliciosos são descartados", () => {
    let i = 0;
    const b = gerarDemo(new Date(2026, 11, 18, 15), () => `d${++i}`);
    const volta = sanearBase(JSON.parse(JSON.stringify(b)));
    expect(volta.entregas).toEqual(b.entregas);
    expect(volta.devolucoes).toEqual(b.devolucoes);
    expect(volta.acoes).toEqual(b.acoes);
    expect(volta.analises).toEqual(b.analises);
    expect(volta.capacidade).toEqual(b.capacidade);
    const ruim = JSON.parse(JSON.stringify(b));
    ruim.entregas[0].id = '"><img src=x onerror=alert(1)>';
    ruim.transportadoras[0].modal = "foguete";
    ruim.analises[0].tipo = "desconhecido";
    const s = sanearBase(ruim);
    expect(s.entregas.length).toBe(b.entregas.length - 1);
    expect(s.transportadoras[0]!.modal).toBe("outro");
    expect(s.analises.length).toBe(b.analises.length - 1);
  });
});
