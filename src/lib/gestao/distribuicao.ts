// Distribuição (fase 2): acompanha o pedido do cliente de ponta a ponta (expedição → transporte → entrega)
// e registra devoluções. Pedidos e expedição são os mesmos da etapa 5: aqui não há cadastro paralelo.
import { SEM_PERMISSAO, arred, auditar, enderecoPorId, falha, itensValidos, limpo, nomeProduto, proximoNumero, registrarMovimento, registrarOcorrencia } from "./regras";
import { noPeriodo, type Periodo, type Tabela } from "./relatorios";
import { entregasDoPedido } from "./transportes";
import type { Base, Contexto, DestinoDevolucao, Devolucao, Id, ItemQtd, PedidoSaida, Resultado } from "./tipos";

export type EtapaDistribuicao = "a-expedir" | "aguardando-transporte" | "em-transito" | "entregue" | "nao-entregue" | "cancelado";
export const ETAPAS_DISTRIBUICAO: Record<EtapaDistribuicao, string> = {
  "a-expedir": "Na expedição",
  "aguardando-transporte": "Expedido, sem entrega registrada",
  "em-transito": "Em trânsito",
  entregue: "Entregue",
  "nao-entregue": "Não entregue",
  cancelado: "Cancelado",
};

/** Onde o pedido está agora, olhando a expedição e a entrega mais recente. */
export function etapaDoPedido(base: Base, p: PedidoSaida): EtapaDistribuicao {
  if (p.situacao === "cancelado") return "cancelado";
  if (p.situacao !== "expedido") return "a-expedir";
  const e = entregasDoPedido(base, p.id)[0];
  if (!e) return "aguardando-transporte";
  return e.situacao;
}

export function funilDistribuicao(base: Base, p?: Periodo) {
  const pedidos = base.pedidosSaida.filter((x) => !p || noPeriodo(x.data, p));
  const cont = Object.fromEntries(Object.keys(ETAPAS_DISTRIBUICAO).map((k) => [k, 0])) as Record<EtapaDistribuicao, number>;
  for (const x of pedidos) cont[etapaDoPedido(base, x)]++;
  const comDevolucao = new Set(base.devolucoes.map((d) => d.pedidoId).filter(Boolean)).size;
  return { total: pedidos.length, etapas: cont, comDevolucao };
}

/** Quanto do pedido já voltou em devoluções anteriores. */
export function devolvido(base: Base, pedidoId: Id, produtoId: Id) {
  return arred(base.devolucoes.filter((d) => d.pedidoId === pedidoId).reduce((s, d) => s + (d.itens.find((i) => i.produtoId === produtoId)?.quantidade ?? 0), 0));
}

export const MOTIVOS_DEVOLUCAO: Record<Devolucao["motivo"], string> = { avaria: "Avaria", "erro-de-separacao": "Erro de separação", recusa: "Recusa do cliente", desistencia: "Desistência", outro: "Outro" };
export const DESTINOS_DEVOLUCAO: Record<DestinoDevolucao, string> = { estoque: "Volta ao estoque (em bom estado)", avaria: "Separado como avaria (não volta ao estoque)" };

export type DadosDevolucao = { pedidoId: Id; entregaId?: Id; motivo: Devolucao["motivo"]; itens: ItemQtd[]; destino: DestinoDevolucao; enderecoId?: Id; observacao?: string };
/** Devolução de um pedido expedido. Em bom estado, volta ao estoque com movimento de entrada rastreável. */
export function registrarDevolucao(base: Base, ctx: Contexto, d: DadosDevolucao): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const p = base.pedidosSaida.find((x) => x.id === d.pedidoId);
  if (!p) return falha("Escolha o pedido devolvido.", { pedidoId: "Obrigatório." });
  if (p.situacao !== "expedido") return falha("Só pedidos expedidos podem ter devolução.", { pedidoId: "Pedido ainda não saiu." });
  const entrega = d.entregaId ? base.entregas.find((e) => e.id === d.entregaId && e.pedidos.includes(p.id)) : entregasDoPedido(base, p.id)[0];
  if (d.entregaId && !entrega) return falha("A entrega não corresponde ao pedido.");
  const campos: Record<string, string> = {};
  if (!(d.motivo in MOTIVOS_DEVOLUCAO)) campos.motivo = "Escolha o motivo.";
  if (!(d.destino in DESTINOS_DEVOLUCAO)) campos.destino = "Escolha o destino.";
  const end = d.destino === "estoque" ? enderecoPorId(base, d.enderecoId ?? "") : undefined;
  if (d.destino === "estoque" && (!end || !end.ativo)) campos.enderecoId = "Escolha o endereço onde o material será guardado.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const e = itensValidos(base, d.itens);
  if (e) return falha(e);
  for (const i of d.itens) {
    const enviado = p.itens.find((x) => x.produtoId === i.produtoId)?.quantidade ?? 0;
    const pode = arred(enviado - devolvido(base, p.id, i.produtoId));
    if (enviado === 0) return falha(`${nomeProduto(base, i.produtoId)} não faz parte do pedido ${p.numero}.`);
    if (i.quantidade > pode + 1e-9) return falha(`Devolução de ${nomeProduto(base, i.produtoId)} maior que o enviado (ainda pode voltar: ${pode}).`);
  }
  const { seq, numero } = proximoNumero(base, "dev", "DEV");
  const dev: Devolucao = {
    id: ctx.novoId(),
    numero,
    data: ctx.agora,
    entregaId: entrega?.id,
    pedidoId: p.id,
    cliente: p.cliente,
    motivo: d.motivo,
    itens: d.itens.map((i) => ({ produtoId: i.produtoId, quantidade: arred(i.quantidade) })),
    destino: d.destino,
    enderecoId: end?.id,
    observacao: limpo(d.observacao, 300) || undefined,
    usuario: ctx.usuario,
  };
  let b: Base = { ...base, seq, devolucoes: [dev, ...base.devolucoes] };
  if (d.destino === "estoque")
    for (const i of dev.itens) {
      const r = registrarMovimento(b, ctx, { tipo: "entrada", produtoId: i.produtoId, quantidade: i.quantidade, para: end!.id, motivo: `Devolução ${numero} · ${p.numero}`, origem: { tipo: "devolucao", id: dev.id, documento: numero } });
      if (!r.ok) return r;
      b = r.base;
    }
  const r = registrarOcorrencia(b, ctx, {
    tipo: "devolucao",
    descricao: `${numero}: ${MOTIVOS_DEVOLUCAO[d.motivo].toLowerCase()} no ${p.numero} (${p.cliente}): ${dev.itens.map((i) => `${i.quantidade} de ${nomeProduto(b, i.produtoId)}`).join("; ")}. ${d.destino === "estoque" ? `Voltou ao estoque em ${end!.codigo}.` : "Separado como avaria."}`,
    ref: { tipo: "devolucao", id: dev.id },
  });
  if (r.ok) b = r.base;
  return { ok: true, base: auditar(b, ctx, "devolucao.registrar", `${numero} · ${p.numero}`), id: dev.id, aviso: d.destino === "estoque" ? "Devolução registrada: o material voltou ao estoque." : "Devolução registrada como avaria (sem entrada no estoque)." };
}

/** Pedidos com devolução ÷ pedidos entregues no período. */
export function taxaDevolucao(base: Base, p: Periodo) {
  const entregues = new Set(base.entregas.filter((e) => e.situacao === "entregue" && noPeriodo(e.entregueEm, p)).flatMap((e) => e.pedidos));
  const devolvidos = new Set(base.devolucoes.filter((d) => noPeriodo(d.data, p) && d.pedidoId).map((d) => d.pedidoId!));
  return { entregues: entregues.size, devolvidos: devolvidos.size, percentual: entregues.size ? arred((devolvidos.size / entregues.size) * 100) : undefined };
}

export function tabelaDevolucoes(base: Base, p: Periodo): Tabela {
  const linhas = base.devolucoes
    .filter((d) => noPeriodo(d.data, p))
    .map((d) => [d.numero, new Date(d.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }), base.pedidosSaida.find((x) => x.id === d.pedidoId)?.numero ?? "", d.cliente, MOTIVOS_DEVOLUCAO[d.motivo], d.itens.map((i) => `${String(i.quantidade).replace(".", ",")} × ${nomeProduto(base, i.produtoId)}`).join(" | "), d.destino === "estoque" ? `Estoque (${enderecoPorId(base, d.enderecoId ?? "")?.codigo ?? ""})` : "Avaria", d.observacao ?? "", d.usuario]);
  return { titulo: "Devoluções", colunas: ["Nº", "Data", "Pedido", "Cliente", "Motivo", "Itens", "Destino", "Observação", "Registrada por"], linhas };
}
