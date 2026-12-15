/* eslint prefer-const: ["error", { destructuring: "all" }] */
import { describe, expect, it } from "vitest";
import {
  BASE_VAZIA,
  abrirInventario,
  acuracidadeInventario,
  alertasReposicao,
  alternarEndereco,
  calcularDivergencias,
  celulaCSV,
  chaveNFeValida,
  cnpjValido,
  concluirInventario,
  concluirRecebimento,
  conferirPedido,
  criarPedidoCompra,
  criarPedidoSaida,
  criarRecebimento,
  disponivel,
  emitirRomaneio,
  gerarDemo,
  giroPorProduto,
  ocupacao,
  paraCSV,
  registrarContagemInventario,
  registrarConferencia,
  registrarMovimento,
  removerProduto,
  resumoDoPeriodo,
  salvarCategoria,
  salvarEndereco,
  salvarFornecedor,
  salvarProduto,
  saldoNoEndereco,
  saldoProduto,
  saldos,
  sanearBase,
  separarPedido,
  serieMensal,
  type Base,
  type Contexto,
  type Resultado,
} from "@/lib/gestao";

let seq = 0;
const ctx = (extra: Partial<Contexto> = {}): Contexto => ({ agora: "2026-12-10T12:00:00.000Z", usuario: "Teste", novoId: () => `id${++seq}`, podeRegistrar: true, podeAprovar: true, ...extra });
function ok(r: Resultado): { base: Base; id?: string } {
  if (!r.ok) throw new Error(r.erro + JSON.stringify(r.campos ?? {}));
  return r;
}

/** Base mínima: 1 categoria, 2 produtos, 3 endereços, 1 fornecedor. */
function inicial() {
  let b = structuredClone(BASE_VAZIA);
  const cat = ok(salvarCategoria(b, ctx(), { nome: "Peças" }));
  b = cat.base;
  const p1 = ok(salvarProduto(b, ctx(), { codigo: "flt-hid", descricao: "Filtro hidráulico", categoriaId: cat.id!, unidade: "pc", estoqueMinimo: 10 }));
  b = p1.base;
  const p2 = ok(salvarProduto(b, ctx(), { codigo: "LUV", descricao: "Luvas", categoriaId: cat.id!, unidade: "cx", estoqueMinimo: 0 }));
  b = p2.base;
  const ends: string[] = [];
  for (const pos of ["01", "02", "03"]) {
    const e = ok(salvarEndereco(b, ctx(), { rua: "a", predio: "01", nivel: "01", posicao: pos }));
    b = e.base;
    ends.push(e.id!);
  }
  const f = ok(salvarFornecedor(b, ctx(), { nome: "Fornecedor Teste" }));
  return { b: f.base, cat: cat.id!, p1: p1.id!, p2: p2.id!, ends, forn: f.id! };
}

describe("cadastros", () => {
  it("normaliza código, impede repetido e valida campos", () => {
    const { b, cat } = inicial();
    expect(b.produtos[0]!.codigo).toBe("FLT-HID");
    const r = salvarProduto(b, ctx(), { codigo: "FLT-HID", descricao: "x", categoriaId: "nada", unidade: "", estoqueMinimo: -1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos!).sort()).toEqual(["categoriaId", "codigo", "descricao", "estoqueMinimo", "unidade"]);
    const perigoso = salvarProduto(b, ctx(), { codigo: "DSL", descricao: "Diesel", categoriaId: cat, unidade: "tb", estoqueMinimo: 0, onu: "12", classe: "3" });
    expect(perigoso.ok).toBe(false);
  });
  it("endereço no formato rua-prédio-nível-posição, sem repetição", () => {
    const { b } = inicial();
    expect(b.enderecos.map((e) => e.codigo)).toEqual(["A-01-01-01", "A-01-01-02", "A-01-01-03"]);
    expect(salvarEndereco(b, ctx(), { rua: "A", predio: "01", nivel: "01", posicao: "01" }).ok).toBe(false);
  });
  it("CNPJ e chave de NF-e pelos dígitos verificadores", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    const base43 = "3526120000000000000000550010000153021000000";
    // calcula o DV para montar uma chave válida
    let peso = 2,
      soma = 0;
    for (let i = 42; i >= 0; i--) {
      soma += Number(base43[i]) * peso;
      peso = peso === 9 ? 2 : peso + 1;
    }
    const dv = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    expect(chaveNFeValida(base43 + dv)).toBe(true);
    expect(chaveNFeValida(base43 + ((dv + 1) % 10))).toBe(false);
    expect(chaveNFeValida("123")).toBe(false);
  });
  it("perfil sem permissão não registra", () => {
    const { b } = inicial();
    expect(salvarCategoria(b, ctx({ podeRegistrar: false }), { nome: "X" })).toMatchObject({ ok: false });
  });
});

describe("movimentações e saldo", () => {
  it("saldo é a soma do histórico; saída não deixa negativo", () => {
    let { b, p1, ends } = inicial();
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 30, para: ends[0] })).base;
    b = ok(registrarMovimento(b, ctx(), { tipo: "transferencia", produtoId: p1, quantidade: 12, de: ends[0], para: ends[1] })).base;
    b = ok(registrarMovimento(b, ctx(), { tipo: "saida", produtoId: p1, quantidade: 5, de: ends[1] })).base;
    expect(saldoNoEndereco(b, p1, ends[0]!)).toBe(18);
    expect(saldoNoEndereco(b, p1, ends[1]!)).toBe(7);
    expect(saldoProduto(b, p1)).toBe(25);
    const r = registrarMovimento(b, ctx(), { tipo: "saida", produtoId: p1, quantidade: 8, de: ends[1] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toContain("Saldo insuficiente");
    expect(b.movimentos.map((m) => m.numero)).toEqual([1, 2, 3]);
  });
  it("ajuste exige motivo e aprovação", () => {
    const { b, p1, ends } = inicial();
    expect(registrarMovimento(b, ctx(), { tipo: "ajuste-mais", produtoId: p1, quantidade: 1, para: ends[0], motivo: "" }).ok).toBe(false);
    const sem = registrarMovimento(b, ctx({ podeAprovar: false }), { tipo: "ajuste-mais", produtoId: p1, quantidade: 1, para: ends[0], motivo: "Achado na contagem" });
    expect(sem.ok).toBe(false);
    expect(registrarMovimento(b, ctx(), { tipo: "ajuste-mais", produtoId: p1, quantidade: 1, para: ends[0], motivo: "Achado na contagem" }).ok).toBe(true);
  });
  it("transferência para o mesmo endereço é recusada", () => {
    const { b, p1, ends } = inicial();
    expect(registrarMovimento(b, ctx(), { tipo: "transferencia", produtoId: p1, quantidade: 1, de: ends[0], para: ends[0] }).ok).toBe(false);
  });
  it("produto com histórico é inativado, nunca excluído; sem histórico pode ser excluído", () => {
    let { b, p1, p2, ends } = inicial();
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 2, para: ends[0] })).base;
    expect(removerProduto(b, ctx(), p1).ok).toBe(false); // ainda tem saldo
    b = ok(registrarMovimento(b, ctx(), { tipo: "saida", produtoId: p1, quantidade: 2, de: ends[0] })).base;
    b = ok(removerProduto(b, ctx(), p1)).base;
    expect(b.produtos.find((p) => p.id === p1)?.ativo).toBe(false);
    expect(b.movimentos.length).toBe(2);
    b = ok(removerProduto(b, ctx(), p2)).base;
    expect(b.produtos.some((p) => p.id === p2)).toBe(false);
  });
  it("endereço com produto não pode ser inativado", () => {
    let { b, p1, ends } = inicial();
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 2, para: ends[0] })).base;
    expect(alternarEndereco(b, ctx(), ends[0]!).ok).toBe(false);
    expect(alternarEndereco(b, ctx(), ends[1]!).ok).toBe(true);
  });
  it("alerta de reposição no mínimo e ocupação por endereço", () => {
    let { b, p1, ends } = inicial();
    expect(alertasReposicao(b)[0]).toMatchObject({ saldo: 0, nivel: "critico" });
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 10, para: ends[0] })).base;
    expect(alertasReposicao(b)[0]).toMatchObject({ saldo: 10, nivel: "atencao" });
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 1, para: ends[0] })).base;
    expect(alertasReposicao(b)).toHaveLength(0);
    expect(ocupacao(b)).toEqual({ ocupados: 1, total: 3, percentual: 33.333 });
  });
});

describe("recebimento (pedido × nota × contagem)", () => {
  function comPedido() {
    const x = inicial();
    const pc = ok(criarPedidoCompra(x.b, ctx(), { fornecedorId: x.forn, itens: [{ produtoId: x.p1, quantidade: 40 }, { produtoId: x.p2, quantidade: 30 }] }));
    return { ...x, b: pc.base, pc: pc.id! };
  }
  it("exemplo do material: nota com 36 filtros para 40 pedidos", () => {
    let { b, p1, p2, ends, forn, pc } = comPedido();
    const r = ok(criarRecebimento(b, ctx(), { fornecedorId: forn, pedidoId: pc, nfNumero: "8841", itensNF: [{ produtoId: p1, quantidade: 36 }, { produtoId: p2, quantidade: 30 }], enderecoId: ends[0]! }));
    b = r.base;
    const div = calcularDivergencias(b, r.id!, [{ produtoId: p1, contado: 36, avariado: 0 }, { produtoId: p2, contado: 30, avariado: 0 }]);
    expect(div).toEqual([{ produtoId: p1, tipo: "nf-x-pedido", esperado: 40, encontrado: 36, quantidade: 4 }]);
    b = ok(registrarConferencia(b, ctx(), r.id!, [{ produtoId: p1, contado: 36, avariado: 0 }, { produtoId: p2, contado: 30, avariado: 0 }])).base;
    expect(concluirRecebimento(b, ctx({ podeAprovar: false }), r.id!).ok).toBe(false);
    b = ok(concluirRecebimento(b, ctx(), r.id!)).base;
    expect(saldoProduto(b, p1)).toBe(36);
    const pedido = b.pedidosCompra.find((x) => x.id === pc)!;
    expect(pedido.situacao).toBe("parcial");
    expect(pedido.recebido[p1]).toBe(36);
    expect(b.ocorrencias[0]!.tipo).toBe("divergencia-documental");
  });
  it("falta, sobra e avaria: só entra o que foi conferido em bom estado", () => {
    let { b, p1, p2, ends, forn } = inicial();
    const r = ok(criarRecebimento(b, ctx(), { fornecedorId: forn, nfNumero: "1", itensNF: [{ produtoId: p1, quantidade: 20 }, { produtoId: p2, quantidade: 50 }], enderecoId: ends[0]! }));
    b = ok(registrarConferencia(r.base, ctx(), r.id!, [{ produtoId: p1, contado: 19, avariado: 1 }, { produtoId: p2, contado: 52, avariado: 0 }])).base;
    const tipos = b.recebimentos[0]!.divergencias!.map((d) => d.tipo).sort();
    expect(tipos).toEqual(["avaria", "falta", "sobra"]);
    b = ok(concluirRecebimento(b, ctx(), r.id!)).base;
    expect(saldoProduto(b, p1)).toBe(18);
    expect(saldoProduto(b, p2)).toBe(52);
    expect(b.ocorrencias).toHaveLength(3);
  });
  it("sem divergência, qualquer perfil que registra conclui; pedido completo vira recebido", () => {
    let { b, p1, p2, ends, forn, pc } = comPedido();
    const r = ok(criarRecebimento(b, ctx(), { fornecedorId: forn, pedidoId: pc, nfNumero: "2", itensNF: [{ produtoId: p1, quantidade: 40 }, { produtoId: p2, quantidade: 30 }], enderecoId: ends[0]! }));
    b = ok(registrarConferencia(r.base, ctx(), r.id!, [{ produtoId: p1, contado: 40, avariado: 0 }, { produtoId: p2, contado: 30, avariado: 0 }])).base;
    b = ok(concluirRecebimento(b, ctx({ podeAprovar: false }), r.id!)).base;
    expect(b.pedidosCompra[0]!.situacao).toBe("recebido");
    expect(concluirRecebimento(b, ctx(), r.id!).ok).toBe(false);
  });
  it("valida nota, chave e pedido de outro fornecedor", () => {
    let { b, p1, ends, pc } = comPedido();
    const f2 = ok(salvarFornecedor(b, ctx(), { nome: "Outro" }));
    b = f2.base;
    const r = criarRecebimento(b, ctx(), { fornecedorId: f2.id!, pedidoId: pc, nfNumero: "abc", nfChave: "123", itensNF: [{ produtoId: p1, quantidade: 1 }], enderecoId: ends[0]! });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.campos!).sort()).toEqual(["nfChave", "nfNumero", "pedidoId"]);
  });
});

describe("expedição", () => {
  function comEstoque() {
    const x = inicial();
    let b = ok(registrarMovimento(x.b, ctx(), { tipo: "entrada", produtoId: x.p1, quantidade: 5, para: x.ends[1] })).base;
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: x.p1, quantidade: 10, para: x.ends[0] })).base;
    return { ...x, b };
  }
  it("separa por ordem de endereço, reserva, confere e dá saída no romaneio", () => {
    let { b, p1, ends } = comEstoque();
    const p = ok(criarPedidoSaida(b, ctx(), { cliente: "Plataforma", prazo: "2026-12-10T18:00", itens: [{ produtoId: p1, quantidade: 12 }] }));
    b = ok(separarPedido(p.base, ctx(), p.id!)).base;
    expect(b.pedidosSaida[0]!.separacao).toEqual([
      { produtoId: p1, enderecoId: ends[0], quantidade: 10 },
      { produtoId: p1, enderecoId: ends[1], quantidade: 2 },
    ]);
    expect(disponivel(b, p1)).toBe(3);
    expect(saldoProduto(b, p1)).toBe(15);
    expect(conferirPedido(b, ctx(), p.id!, { conferido: [{ produtoId: p1, quantidade: 11 }], volumes: 1 }).ok).toBe(false);
    b = ok(conferirPedido(b, ctx(), p.id!, { conferido: [{ produtoId: p1, quantidade: 12 }], volumes: 2, pesoKg: 30 })).base;
    expect(emitirRomaneio(b, ctx(), { pedidoIds: [p.id!], transportadora: "T", placa: "XX", motorista: "M" }).ok).toBe(false);
    const rom = ok(emitirRomaneio(b, ctx({ agora: "2026-12-10T19:00:00.000Z" }), { pedidoIds: [p.id!], transportadora: "Transp", placa: "abc1d23", motorista: "Motorista", lacre: "L-1" }));
    b = rom.base;
    expect(saldoProduto(b, p1)).toBe(3);
    expect(disponivel(b, p1)).toBe(3);
    expect(b.pedidosSaida[0]!.situacao).toBe("expedido");
    expect(b.romaneios[0]!.placa).toBe("ABC1D23");
  });
  it("falta de saldo registra ruptura uma vez e não separa", () => {
    let { b, p1 } = comEstoque();
    const p = ok(criarPedidoSaida(b, ctx(), { cliente: "Cliente", prazo: "2026-12-11T18:00", itens: [{ produtoId: p1, quantidade: 99 }] }));
    const r1 = separarPedido(p.base, ctx(), p.id!);
    expect(r1.ok).toBe(false);
    if (r1.ok || !r1.base) throw new Error("esperava base com ruptura");
    b = r1.base;
    expect(b.pedidosSaida[0]!.ruptura).toBe(true);
    expect(b.ocorrencias.filter((o) => o.tipo === "ruptura")).toHaveLength(1);
    const r2 = separarPedido(b, ctx(), p.id!);
    if (r2.ok || !r2.base) throw new Error("esperava falha");
    expect(r2.base.ocorrencias.filter((o) => o.tipo === "ruptura")).toHaveLength(1);
  });
  it("pedido exige prazo com data e hora", () => {
    const { b, p1 } = comEstoque();
    expect(criarPedidoSaida(b, ctx(), { cliente: "Cliente", prazo: "amanhã", itens: [{ produtoId: p1, quantidade: 1 }] }).ok).toBe(false);
  });
});

describe("inventário e acuracidade", () => {
  it("diferença vira ajuste aprovado e a acuracidade é itens corretos ÷ contados", () => {
    let { b, p1, p2, ends } = inicial();
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p1, quantidade: 10, para: ends[0] })).base;
    b = ok(registrarMovimento(b, ctx(), { tipo: "entrada", produtoId: p2, quantidade: 4, para: ends[0] })).base;
    const inv = ok(abrirInventario(b, ctx(), [ends[0]!]));
    b = inv.base;
    expect(abrirInventario(b, ctx(), [ends[1]!]).ok).toBe(false);
    expect(concluirInventario(b, ctx(), inv.id!).ok).toBe(false); // falta contar
    b = ok(registrarContagemInventario(b, ctx(), inv.id!, [{ produtoId: p1, enderecoId: ends[0]!, contado: 9 }, { produtoId: p2, enderecoId: ends[0]!, contado: 4 }])).base;
    expect(acuracidadeInventario(b.inventarios[0]!.linhas)).toEqual({ contados: 2, corretos: 1, percentual: 50 });
    expect(concluirInventario(b, ctx({ podeAprovar: false }), inv.id!).ok).toBe(false);
    b = ok(concluirInventario(b, ctx(), inv.id!)).base;
    expect(saldoProduto(b, p1)).toBe(9);
    expect(b.movimentos.at(-1)).toMatchObject({ tipo: "ajuste-menos", quantidade: 1 });
  });
});

describe("demonstração, relatórios e saneamento", () => {
  const agora = new Date(2026, 11, 15, 16, 0);
  let n = 0;
  const demo = gerarDemo(agora, () => `d${++n}`);
  it("dados de demonstração são marcados e coerentes com o histórico", () => {
    expect(demo.demo).toBe(true);
    expect(demo.produtos).toHaveLength(8);
    expect(demo.enderecos).toHaveLength(16);
    for (const v of saldos(demo).values()) expect(v).toBeGreaterThanOrEqual(0);
    expect(demo.pedidosSaida.filter((p) => p.situacao === "expedido")).toHaveLength(5);
    expect(demo.ocorrencias.some((o) => o.tipo === "atraso")).toBe(true);
    expect(demo.ocorrencias.some((o) => o.tipo === "ruptura")).toBe(true);
    expect(demo.recebimentos.find((r) => r.situacao === "aguardando-conferencia")).toBeTruthy();
  });
  it("resumo do período usa as calculadoras: OTD 80% (4 de 5 no prazo)", () => {
    const r = resumoDoPeriodo(demo, { inicio: "2026-10-01", fim: "2026-12-15" });
    expect(r.pedidosExpedidos).toBe(5);
    expect(r.pedidosNoPrazo).toBe(4);
    expect(r.otd).toBe(80);
    expect(r.acuracidade!.percentual).toBeLessThan(100);
    expect(r.ocupacao!.total).toBe(16);
    expect(r.recebimentosComDivergencia).toBe(2);
  });
  it("giro por produto reconstrói estoque inicial e final", () => {
    const g = giroPorProduto(demo, { inicio: "2026-10-01", fim: "2026-12-15" });
    const diesel = g.find((x) => x.produto.codigo === "DSL-200")!;
    expect(diesel).toMatchObject({ inicial: 0, saidas: 5, final: 3 });
    expect(diesel.giro).toBeCloseTo(5 / 1.5, 2);
  });
  it("série mensal tem um ponto por mês", () => {
    const s = serieMensal(demo, agora, 6);
    expect(s).toHaveLength(6);
    expect(s.at(-1)!.mes).toBe("2026-12");
  });
  it("CSV com ponto e vírgula, BOM e proteção contra fórmula", () => {
    expect(celulaCSV("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    expect(celulaCSV('a;"b"')).toBe('"a;""b"""');
    const csv = paraCSV({ titulo: "t", colunas: ["A", "B"], linhas: [["1", "2,5"]] });
    expect(csv.startsWith("﻿A;B\r\n1;2,5")).toBe(true);
  });
  it("saneamento mantém base válida e descarta lixo", () => {
    const copia = sanearBase(JSON.parse(JSON.stringify(demo)));
    expect(saldos(copia)).toEqual(saldos(demo));
    expect(copia.movimentos).toHaveLength(demo.movimentos.length);
    const lixo = sanearBase({ produtos: [{ id: 1 }], movimentos: [{ tipo: "saida", quantidade: 5, id: "x", data: "2026-01-01", produtoId: "p" }], seq: { "<script>": 2 } });
    expect(lixo.produtos).toEqual([]);
    expect(lixo.movimentos).toEqual([]);
    expect(lixo.seq).toEqual({});
    expect(sanearBase("x").produtos).toEqual([]);
  });
});

describe("segurança do saneamento", () => {
  it("descarta identificadores e códigos que poderiam virar HTML", () => {
    const b = sanearBase({
      categorias: [{ id: 'x" onmouseover="alert(1)', nome: "Ruim" }, { id: "ok-1", nome: "Boa" }],
      enderecos: [{ id: "e1", codigo: "<img src=x>", rua: "A", predio: "01", nivel: "01", posicao: "01" }],
      produtos: [{ id: "p1", codigo: "<b>", descricao: "x", categoriaId: "ok-1", unidade: "un" }],
      pedidosSaida: [{ id: "s1", numero: "PED-1", cliente: "C", data: "2026-01-01T00:00:00Z", prazo: "javascript:1", situacao: "aberto", itens: [] }],
    });
    expect(b.categorias.map((c) => c.id)).toEqual(["ok-1"]);
    expect(b.enderecos).toEqual([]);
    expect(b.produtos).toEqual([]);
    expect(b.pedidosSaida).toEqual([]);
  });
});
