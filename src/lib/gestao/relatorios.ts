// Relatórios e indicadores calculados com os dados da operação (etapa 6).
// As fórmulas não são repetidas aqui: os indicadores usam as mesmas calculadoras das ferramentas técnicas.
import { porSlug, type Valores } from "@/lib/calculadoras";
import { alertasReposicao, arred, disponivel, noPrazo, nomeProduto, saldoProduto, saldos, enderecoPorId } from "./regras";
import type { Base, Movimento } from "./tipos";

// ---------------------------------------------------------------- período (datas locais AAAA-MM-DD)
export type Periodo = { inicio: string; fim: string };
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;
export function periodoValido(p: Periodo) {
  return RE_DATA.test(p.inicio) && RE_DATA.test(p.fim) && p.inicio <= p.fim;
}
const t0 = (d: string) => new Date(`${d}T00:00:00`).getTime();
const t1 = (d: string) => new Date(`${d}T23:59:59.999`).getTime();
export function noPeriodo(iso: string | undefined, p: Periodo) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= t0(p.inicio) && t <= t1(p.fim);
}
/** Fim do dia anterior ao início, em ISO (para o saldo inicial). */
const antesDe = (d: string) => new Date(t0(d) - 1).toISOString();
const fimDe = (d: string) => new Date(t1(d)).toISOString();
export function diasNoPeriodo(p: Periodo) {
  return Math.round((t0(p.fim) - t0(p.inicio)) / 86_400_000) + 1;
}
export function dataLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Usa a calculadora da plataforma e devolve o valor da linha pedida (ou undefined se não der para calcular). */
export function viaCalculadora(slug: string, valores: Valores, rotulo: string): number | undefined {
  const c = porSlug(slug);
  if (!c) return undefined;
  const r = c.calcular(valores);
  if (!r.ok) return undefined;
  const l = r.linhas.find((x) => x.rotulo === rotulo);
  return typeof l?.valor === "number" ? l.valor : undefined;
}

// ---------------------------------------------------------------- indicadores do período
export type ResumoPeriodo = {
  periodo: Periodo;
  entradas: number;
  saidas: number;
  movimentos: number;
  recebimentosConcluidos: number;
  recebimentosComDivergencia: number;
  pedidosExpedidos: number;
  pedidosNoPrazo: number;
  pedidosComRuptura: number;
  pedidosCriados: number;
  otd?: number;
  acuracidade?: { contados: number; corretos: number; percentual: number };
  ocupacao?: { ocupados: number; total: number; percentual: number };
  ruptura?: { ativos: number; semEstoque: number; percentual: number };
  ocorrenciasAbertas: number;
  ocorrenciasNoPeriodo: number;
  abaixoDoMinimo: number;
};

export function resumoDoPeriodo(base: Base, p: Periodo): ResumoPeriodo {
  const movs = base.movimentos.filter((m) => noPeriodo(m.data, p));
  const soma = (tipo: Movimento["tipo"]) => arred(movs.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.quantidade, 0));
  const recs = base.recebimentos.filter((r) => r.situacao === "concluido" && noPeriodo(r.concluidoEm, p));
  const expedidos = base.pedidosSaida.filter((x) => x.situacao === "expedido" && noPeriodo(x.expedidoEm, p));
  const noPrazoN = expedidos.filter(noPrazo).length;
  const invs = base.inventarios.filter((i) => i.situacao === "concluido" && noPeriodo(i.concluidoEm, p));
  const linhasInv = invs.flatMap((i) => i.linhas.filter((l) => l.contado !== undefined));
  const corretos = linhasInv.filter((l) => l.contado === l.sistema).length;
  const ate = fimDe(p.fim);
  const mapa = saldos(base, ate);
  const ativos = base.enderecos.filter((e) => e.ativo);
  const ocupados = new Set<string>();
  for (const [k, v] of mapa) if (v > 0) ocupados.add(k.split("|")[1]!);
  const nOcup = ativos.filter((e) => ocupados.has(e.id)).length;
  const prodAtivos = base.produtos.filter((x) => x.ativo && x.criadoEm <= ate);
  const semEstoque = prodAtivos.filter((x) => saldoProduto(base, x.id, mapa) <= 0).length;
  return {
    periodo: p,
    entradas: soma("entrada"),
    saidas: soma("saida"),
    movimentos: movs.length,
    recebimentosConcluidos: recs.length,
    recebimentosComDivergencia: recs.filter((r) => (r.divergencias ?? []).length > 0).length,
    pedidosExpedidos: expedidos.length,
    pedidosNoPrazo: noPrazoN,
    pedidosComRuptura: base.pedidosSaida.filter((x) => x.ruptura && noPeriodo(x.data, p)).length,
    pedidosCriados: base.pedidosSaida.filter((x) => noPeriodo(x.data, p)).length,
    otd: expedidos.length ? viaCalculadora("otd", { entregues: expedidos.length, noPrazo: noPrazoN }, "OTD") : undefined,
    acuracidade: linhasInv.length ? { contados: linhasInv.length, corretos, percentual: viaCalculadora("acuracidade-de-estoque", { contados: linhasInv.length, corretos }, "Acuracidade")! } : undefined,
    ocupacao: ativos.length && base.movimentos.some((m) => m.data <= ate) ? { ocupados: nOcup, total: ativos.length, percentual: viaCalculadora("ocupacao-de-armazenagem", { base: "posicoes", capacidade: ativos.length, ocupado: nOcup }, "Ocupação")! } : undefined,
    ruptura: prodAtivos.length ? { ativos: prodAtivos.length, semEstoque, percentual: viaCalculadora("taxa-de-ruptura", { ativos: prodAtivos.length, falta: semEstoque }, "Taxa de ruptura")! } : undefined,
    ocorrenciasAbertas: base.ocorrencias.filter((o) => o.situacao === "aberta").length,
    ocorrenciasNoPeriodo: base.ocorrencias.filter((o) => noPeriodo(o.data, p)).length,
    abaixoDoMinimo: alertasReposicao(base).length,
  };
}

/** Giro e cobertura por produto, com o saldo reconstruído pelo histórico (início e fim do período). */
export function giroPorProduto(base: Base, p: Periodo) {
  const ini = saldos(base, antesDe(p.inicio));
  const fim = saldos(base, fimDe(p.fim));
  const dias = diasNoPeriodo(p);
  return base.produtos
    .filter((x) => x.ativo || base.movimentos.some((m) => m.produtoId === x.id && noPeriodo(m.data, p)))
    .map((x) => {
      const saidas = arred(base.movimentos.filter((m) => m.produtoId === x.id && m.tipo === "saida" && noPeriodo(m.data, p)).reduce((s, m) => s + m.quantidade, 0));
      const inicial = saldoProduto(base, x.id, ini);
      const final = saldoProduto(base, x.id, fim);
      const giro = viaCalculadora("giro-de-estoque", { saidas, inicial, final, dias }, "Giro");
      const demanda = saidas / dias;
      const cobertura = demanda > 0 ? viaCalculadora("cobertura-de-estoque", { estoque: final, demanda }, "Cobertura") : undefined;
      return { produto: x, saidas, inicial, final, giro, cobertura };
    });
}

/** Indicadores mês a mês (últimos n meses até a data de referência). */
export function serieMensal(base: Base, referencia: Date, meses = 6) {
  const r: { mes: string; rotulo: string; resumo: ResumoPeriodo }[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const a = new Date(referencia.getFullYear(), referencia.getMonth() - i, 1);
    const b = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    const p = { inicio: dataLocal(a), fim: dataLocal(b) };
    r.push({ mes: p.inicio.slice(0, 7), rotulo: a.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }), resumo: resumoDoPeriodo(base, p) });
  }
  return r;
}

// ---------------------------------------------------------------- relatórios operacionais (tabelas prontas para tela e planilha)
export type Tabela = { titulo: string; colunas: string[]; linhas: string[][] };
const fmtN = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
const fmtData = (iso?: string) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");
const NOME_MOV: Record<Movimento["tipo"], string> = { entrada: "Entrada", saida: "Saída", transferencia: "Transferência", "ajuste-mais": "Ajuste (+)", "ajuste-menos": "Ajuste (−)" };
const cod = (base: Base, id?: string) => (id ? (enderecoPorId(base, id)?.codigo ?? "") : "");

export function tabelaMovimentos(base: Base, p: Periodo, filtro?: { tipo?: string; produtoId?: string }): Tabela {
  const linhas = base.movimentos
    .filter((m) => noPeriodo(m.data, p) && (!filtro?.tipo || m.tipo === filtro.tipo) && (!filtro?.produtoId || m.produtoId === filtro.produtoId))
    .sort((a, b) => b.numero - a.numero)
    .map((m) => [String(m.numero), fmtData(m.data), NOME_MOV[m.tipo], nomeProduto(base, m.produtoId), fmtN(m.quantidade), cod(base, m.de), cod(base, m.para), m.origem.documento ?? "", m.motivo, m.usuario]);
  return { titulo: "Movimentações de estoque", colunas: ["Nº", "Data", "Tipo", "Produto", "Quantidade", "De", "Para", "Documento", "Motivo", "Usuário"], linhas };
}
export function tabelaPosicao(base: Base): Tabela {
  const mapa = saldos(base);
  const linhas: string[][] = [];
  for (const [k, v] of mapa) {
    if (v === 0) continue;
    const [pid, eid] = k.split("|");
    const pr = base.produtos.find((x) => x.id === pid);
    linhas.push([cod(base, eid), pr?.codigo ?? "", pr?.descricao ?? "", fmtN(v), pr?.unidade ?? "", fmtN(arred(v - (disponivel(base, pid!, eid, mapa)))) ]);
  }
  linhas.sort((a, b) => a[0]!.localeCompare(b[0]!, "pt-BR", { numeric: true }));
  return { titulo: "Posição de estoque por endereço", colunas: ["Endereço", "Código", "Produto", "Saldo", "Unidade", "Reservado"], linhas };
}
export function tabelaRecebimentos(base: Base, p: Periodo): Tabela {
  const linhas = base.recebimentos
    .filter((r) => noPeriodo(r.data, p))
    .map((r) => [r.numero, fmtData(r.data), base.fornecedores.find((f) => f.id === r.fornecedorId)?.nome ?? "", r.nf.numero, base.pedidosCompra.find((x) => x.id === r.pedidoId)?.numero ?? "", { "aguardando-conferencia": "Aguardando conferência", conferido: "Conferido", concluido: "Concluído" }[r.situacao], String((r.divergencias ?? []).length), fmtData(r.concluidoEm)]);
  return { titulo: "Recebimentos", colunas: ["Nº", "Chegada", "Fornecedor", "NF", "Pedido", "Situação", "Divergências", "Concluído em"], linhas };
}
export function tabelaExpedicoes(base: Base, p: Periodo): Tabela {
  const linhas = base.pedidosSaida
    .filter((x) => noPeriodo(x.data, p) || noPeriodo(x.expedidoEm, p))
    .map((x) => [x.numero, fmtData(x.data), x.cliente, x.prazo.replace("T", " ").slice(0, 16), { aberto: "Aberto", separado: "Separado", conferido: "Conferido", expedido: "Expedido", cancelado: "Cancelado" }[x.situacao], base.romaneios.find((r) => r.id === x.romaneioId)?.numero ?? "", fmtData(x.expedidoEm), x.situacao === "expedido" ? (noPrazo(x) ? "Sim" : "Não") : "", x.ruptura ? "Sim" : ""]);
  return { titulo: "Pedidos e expedições", colunas: ["Pedido", "Criado em", "Cliente", "Prazo", "Situação", "Romaneio", "Expedido em", "No prazo", "Ruptura"], linhas };
}
export function tabelaOcorrencias(base: Base, p: Periodo): Tabela {
  const linhas = base.ocorrencias
    .filter((o) => noPeriodo(o.data, p))
    .map((o) => [o.numero, fmtData(o.data), o.tipo, o.descricao, o.situacao === "aberta" ? "Aberta" : "Resolvida", o.resolucao ?? "", o.usuario]);
  return { titulo: "Ocorrências", colunas: ["Nº", "Data", "Tipo", "Descrição", "Situação", "Solução", "Registrada por"], linhas };
}

// ---------------------------------------------------------------- exportação para planilha (CSV no padrão brasileiro)
/** Célula segura: aspas escapadas e proteção contra fórmula maliciosa (=, +, -, @ no início). */
export function celulaCSV(v: string) {
  let s = v.replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"']/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function paraCSV(t: Tabela) {
  return "﻿" + [t.colunas, ...t.linhas].map((l) => l.map(celulaCSV).join(";")).join("\r\n") + "\r\n";
}
