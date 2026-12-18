// Planejamento operacional (fase 2): metas dos indicadores, carga × capacidade dos próximos dias
// (onde vai faltar gente ou doca) e plano de ação 5W2H ligado às ocorrências.
import { SEM_APROVACAO, SEM_PERMISSAO, arred, auditar, falha, limpo, proximoNumero } from "./regras";
import { dataLocal, resumoDoPeriodo, type Periodo } from "./relatorios";
import { resumoTransportes } from "./transportes";
import type { Acao, Base, Capacidade, Contexto, Id, IndicadorMeta, Meta, Resultado } from "./tipos";

// ---------------------------------------------------------------- metas
type InfoMeta = { titulo: string; unidade: "%" | "R$"; sentido: "maior" | "menor"; indicador: string; explica: string };
export const INDICADORES_META: Record<IndicadorMeta, InfoMeta> = {
  "otd-expedicao": { titulo: "OTD de expedição", unidade: "%", sentido: "maior", indicador: "otd", explica: "Pedidos que saíram até o prazo de corte ÷ pedidos expedidos." },
  "otd-entrega": { titulo: "OTD de entrega", unidade: "%", sentido: "maior", indicador: "otd", explica: "Entregas no prazo combinado ÷ entregas encerradas." },
  otif: { titulo: "OTIF", unidade: "%", sentido: "maior", indicador: "otif", explica: "Entregas no prazo E completas ÷ entregas encerradas." },
  acuracidade: { titulo: "Acuracidade de estoque", unidade: "%", sentido: "maior", indicador: "acuracidade", explica: "Itens contados sem diferença ÷ itens contados nos inventários." },
  ruptura: { titulo: "Taxa de ruptura", unidade: "%", sentido: "menor", indicador: "taxa-de-ruptura", explica: "Produtos ativos sem estoque ÷ produtos ativos (fim do período)." },
  ocupacao: { titulo: "Ocupação de armazenagem", unidade: "%", sentido: "menor", indicador: "ocupacao-de-armazenagem", explica: "Endereços ocupados ÷ endereços ativos (fim do período)." },
  "custo-por-entrega": { titulo: "Custo por entrega", unidade: "R$", sentido: "menor", indicador: "custo-logistico", explica: "Custo de transporte das entregas que saíram ÷ número de entregas." },
};

/** Valor do indicador no período, com os dados da operação. undefined quando não há dados. */
export function valorIndicador(base: Base, ind: IndicadorMeta, p: Periodo, agora: string): number | undefined {
  if (ind === "otd-entrega" || ind === "otif" || ind === "custo-por-entrega") {
    const t = resumoTransportes(base, p, agora);
    return ind === "otd-entrega" ? t.otd : ind === "otif" ? t.otif : t.custoPorEntrega;
  }
  const r = resumoDoPeriodo(base, p);
  switch (ind) {
    case "otd-expedicao":
      return r.otd;
    case "acuracidade":
      return r.acuracidade?.percentual;
    case "ruptura":
      return r.ruptura?.percentual;
    case "ocupacao":
      return r.ocupacao?.percentual;
  }
}

export type SituacaoMeta = "ok" | "atencao" | "critico" | "sem-dados";
/** Dentro da meta: ok. Fora, mas dentro da tolerância: atenção. Além da tolerância: crítico. */
export function avaliarMeta(m: Meta, valor: number | undefined): SituacaoMeta {
  if (valor === undefined) return "sem-dados";
  const maior = INDICADORES_META[m.indicador].sentido === "maior";
  const folga = maior ? valor - m.alvo : m.alvo - valor;
  if (folga >= -1e-9) return "ok";
  return -folga <= m.tolerancia + 1e-9 ? "atencao" : "critico";
}

export function salvarMeta(base: Base, ctx: Contexto, d: { indicador: IndicadorMeta; alvo: number; tolerancia: number }): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  const info = INDICADORES_META[d.indicador];
  if (!info) return falha("Escolha o indicador.", { indicador: "Obrigatório." });
  const campos: Record<string, string> = {};
  const max = info.unidade === "%" ? 100 : 1e9;
  if (!(Number.isFinite(d.alvo) && d.alvo >= 0 && d.alvo <= max)) campos.alvo = info.unidade === "%" ? "Entre 0 e 100." : "Zero ou mais.";
  if (!(Number.isFinite(d.tolerancia) && d.tolerancia >= 0 && d.tolerancia <= max)) campos.tolerancia = "Zero ou mais.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const meta: Meta = { indicador: d.indicador, alvo: arred(d.alvo), tolerancia: arred(d.tolerancia) };
  const metas = [...base.metas.filter((m) => m.indicador !== d.indicador), meta];
  return { ok: true, base: auditar({ ...base, metas }, ctx, "meta.definir", `${info.titulo}: ${meta.alvo} ${info.unidade}`) };
}
export function removerMeta(base: Base, ctx: Contexto, indicador: IndicadorMeta): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  if (!base.metas.some((m) => m.indicador === indicador)) return falha("Meta não encontrada.");
  return { ok: true, base: auditar({ ...base, metas: base.metas.filter((m) => m.indicador !== indicador) }, ctx, "meta.remover", INDICADORES_META[indicador]?.titulo ?? indicador) };
}

// ---------------------------------------------------------------- carga × capacidade
export function salvarCapacidade(base: Base, ctx: Contexto, c: Capacidade): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  const campos: Record<string, string> = {};
  for (const k of ["expedicoesDia", "recebimentosDia", "entregasDia"] as const) if (!(Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 10_000)) campos[k] = "Número inteiro, zero ou mais.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  return { ok: true, base: auditar({ ...base, capacidade: { ...c } }, ctx, "capacidade.definir", `exp ${c.expedicoesDia}/dia · rec ${c.recebimentosDia}/dia · ent ${c.entregasDia}/dia`) };
}

export type Recurso = "expedicoes" | "recebimentos" | "entregas";
export type DiaCarga = { data: string; carga: Record<Recurso, number>; atrasados: Record<Recurso, number>; utilizacao: Partial<Record<Recurso, number>>; gargalos: Recurso[] };
const CAP: Record<Recurso, keyof Capacidade> = { expedicoes: "expedicoesDia", recebimentos: "recebimentosDia", entregas: "entregasDia" };

/**
 * Carga prevista por dia: pedidos a expedir (pelo prazo de saída), pedidos de compra a receber (pela previsão)
 * e entregas em trânsito (pelo prazo combinado). O que já venceu entra no primeiro dia, como atrasado.
 * Gargalo = carga maior que a capacidade informada para o dia.
 */
export function cargaPrevista(base: Base, hoje: string, dias = 7): DiaCarga[] {
  const datas = Array.from({ length: dias }, (_, i) => {
    const [a, m, d] = hoje.split("-").map(Number);
    return dataLocal(new Date(a!, m! - 1, d! + i));
  });
  const fontes: Record<Recurso, string[]> = {
    expedicoes: base.pedidosSaida.filter((p) => p.situacao === "aberto" || p.situacao === "separado" || p.situacao === "conferido").map((p) => p.prazo.slice(0, 10)),
    recebimentos: base.pedidosCompra.filter((p) => (p.situacao === "aberto" || p.situacao === "parcial") && p.previsao).map((p) => p.previsao!),
    entregas: base.entregas.filter((e) => e.situacao === "em-transito").map((e) => e.prazoEntrega.slice(0, 10)),
  };
  return datas.map((data, i) => {
    const carga = { expedicoes: 0, recebimentos: 0, entregas: 0 };
    const atrasados = { expedicoes: 0, recebimentos: 0, entregas: 0 };
    for (const r of Object.keys(fontes) as Recurso[])
      for (const d of fontes[r]) {
        if (d === data) carga[r]++;
        else if (i === 0 && d < data) {
          carga[r]++;
          atrasados[r]++;
        }
      }
    const utilizacao: Partial<Record<Recurso, number>> = {};
    const gargalos: Recurso[] = [];
    for (const r of Object.keys(carga) as Recurso[]) {
      const cap = base.capacidade?.[CAP[r]] ?? 0;
      if (cap > 0) {
        utilizacao[r] = arred((carga[r] / cap) * 100);
        if (carga[r] > cap) gargalos.push(r);
      }
    }
    return { data, carga, atrasados, utilizacao, gargalos };
  });
}

// ---------------------------------------------------------------- plano de ação (5W2H)
const RE_DIA = /^\d{4}-\d{2}-\d{2}$/;
export const SITUACOES_ACAO: Record<Acao["situacao"], string> = { "a-fazer": "A fazer", "em-andamento": "Em andamento", concluida: "Concluída", cancelada: "Cancelada" };
export type DadosAcao = { oque: string; porque: string; onde: string; quem: string; quando: string; como: string; quanto?: number; ocorrenciaId?: Id; origem?: string };
export function salvarAcao(base: Base, ctx: Contexto, d: DadosAcao): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const v = { oque: limpo(d.oque, 160), porque: limpo(d.porque, 200), onde: limpo(d.onde, 80), quem: limpo(d.quem, 80), como: limpo(d.como, 300), quando: limpo(d.quando, 10) };
  const campos: Record<string, string> = {};
  if (v.oque.length < 5) campos.oque = "Descreva a ação (o quê).";
  if (v.porque.length < 5) campos.porque = "Explique o motivo (por quê).";
  if (v.onde.length < 2) campos.onde = "Informe onde.";
  if (v.quem.length < 2) campos.quem = "Informe o responsável.";
  if (!RE_DIA.test(v.quando) || Number.isNaN(Date.parse(v.quando))) campos.quando = "Informe o prazo.";
  if (v.como.length < 5) campos.como = "Explique como será feito.";
  if (d.quanto !== undefined && !(Number.isFinite(d.quanto) && d.quanto >= 0 && d.quanto < 1e9)) campos.quanto = "Valor zero ou maior.";
  if (d.ocorrenciaId && !base.ocorrencias.some((o) => o.id === d.ocorrenciaId)) campos.ocorrenciaId = "Ocorrência não encontrada.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const { seq, numero } = proximoNumero(base, "aca", "ACA");
  const a: Acao = { id: ctx.novoId(), numero, data: ctx.agora, ...v, quanto: d.quanto === undefined ? undefined : arred(d.quanto), situacao: "a-fazer", ocorrenciaId: d.ocorrenciaId || undefined, origem: limpo(d.origem, 80) || undefined, usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, seq, acoes: [a, ...base.acoes] }, ctx, "acao.criar", `${numero} · ${v.oque}`), id: a.id };
}
export function mudarSituacaoAcao(base: Base, ctx: Contexto, id: Id, situacao: Acao["situacao"]): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const a = base.acoes.find((x) => x.id === id);
  if (!a) return falha("Ação não encontrada.");
  if (!(situacao in SITUACOES_ACAO)) return falha("Situação inválida.");
  if (a.situacao === "concluida" || a.situacao === "cancelada") return falha("A ação já foi encerrada.");
  if (situacao === "cancelada" && !ctx.podeAprovar) return falha(SEM_APROVACAO);
  const acoes = base.acoes.map((x) => (x.id === id ? { ...x, situacao, concluidaEm: situacao === "concluida" ? ctx.agora : undefined } : x));
  return { ok: true, base: auditar({ ...base, acoes }, ctx, "acao.situacao", `${a.numero}: ${SITUACOES_ACAO[situacao]}`) };
}
export function acaoAtrasada(a: Acao, hoje: string) {
  return (a.situacao === "a-fazer" || a.situacao === "em-andamento") && a.quando < hoje;
}
