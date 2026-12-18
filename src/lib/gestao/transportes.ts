// Transportes (fase 2): transportadoras, veículos, entregas, custos e ocorrências de entrega.
// A entrega começa onde a expedição termina: o romaneio vira uma entrega, e a confirmação no destino
// alimenta o OTD e o OTIF de entrega (calculados pelas mesmas calculadoras das ferramentas).
import { PLACA, SEM_APROVACAO, SEM_PERMISSAO, arred, auditar, cnpjValido, falha, limpo, proximoNumero, registrarOcorrencia } from "./regras";
import { noPeriodo, viaCalculadora, type Periodo, type Tabela } from "./relatorios";
import type { Base, Contexto, CustoEntrega, Entrega, Id, Modal, Resultado, TipoOcorrencia } from "./tipos";

export const MODAIS: Record<Modal, string> = { rodoviario: "Rodoviário", maritimo: "Marítimo", aereo: "Aéreo", outro: "Outro" };
const RE_DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export const dataHoraValida = (v: unknown): v is string => typeof v === "string" && RE_DATA_HORA.test(v) && !Number.isNaN(Date.parse(v));
const naoNegativo = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e9;

export function transportadoraPorId(base: Base, id?: Id) {
  return id ? base.transportadoras.find((t) => t.id === id) : undefined;
}
export function veiculoPorId(base: Base, id?: Id) {
  return id ? base.veiculos.find((v) => v.id === id) : undefined;
}

// ---------------------------------------------------------------- cadastros
export type DadosTransportadora = { id?: Id; nome: string; cnpj?: string; contato?: string; modal: Modal; propria: boolean };
export function salvarTransportadora(base: Base, ctx: Contexto, d: DadosTransportadora): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const nome = limpo(d.nome, 80);
  const cnpj = limpo(d.cnpj, 18);
  const campos: Record<string, string> = {};
  if (nome.length < 2) campos.nome = "Informe o nome.";
  else if (base.transportadoras.some((t) => t.id !== d.id && t.nome.toLowerCase() === nome.toLowerCase())) campos.nome = "Já existe uma transportadora com esse nome.";
  if (cnpj && !cnpjValido(cnpj)) campos.cnpj = "CNPJ inválido (confira os dígitos).";
  if (!(d.modal in MODAIS)) campos.modal = "Escolha o modal.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const dados = { nome, cnpj: cnpj || undefined, contato: limpo(d.contato, 80) || undefined, modal: d.modal, propria: d.propria === true };
  if (d.id) {
    if (!transportadoraPorId(base, d.id)) return falha("Transportadora não encontrada.");
    return { ok: true, base: auditar({ ...base, transportadoras: base.transportadoras.map((t) => (t.id === d.id ? { ...t, ...dados } : t)) }, ctx, "transportadora.editar", nome), id: d.id };
  }
  const t = { id: ctx.novoId(), ...dados, ativo: true };
  return { ok: true, base: auditar({ ...base, transportadoras: [...base.transportadoras, t] }, ctx, "transportadora.criar", nome), id: t.id };
}
/** Cadastros de transporte nunca são excluídos: entregas antigas continuam apontando para eles. */
export function alternarTransportadora(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const t = transportadoraPorId(base, id);
  if (!t) return falha("Transportadora não encontrada.");
  if (t.ativo && base.entregas.some((e) => e.transportadoraId === id && e.situacao === "em-transito")) return falha("Há entregas em trânsito com esta transportadora. Conclua-as antes de inativar.");
  return { ok: true, base: auditar({ ...base, transportadoras: base.transportadoras.map((x) => (x.id === id ? { ...x, ativo: !x.ativo } : x)) }, ctx, t.ativo ? "transportadora.inativar" : "transportadora.reativar", t.nome) };
}

export type DadosVeiculo = { id?: Id; identificacao: string; tipo: string; capacidadeKg: number; transportadoraId: Id };
export function salvarVeiculo(base: Base, ctx: Contexto, d: DadosVeiculo): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const t = transportadoraPorId(base, d.transportadoraId);
  const identificacao = limpo(d.identificacao, 20).toUpperCase();
  const tipo = limpo(d.tipo, 40);
  const campos: Record<string, string> = {};
  if (!t || !t.ativo) campos.transportadoraId = "Escolha uma transportadora ativa.";
  if (t?.modal === "rodoviario" && !PLACA.test(identificacao)) campos.identificacao = "Placa no formato ABC-1234 ou ABC1D23.";
  else if (identificacao.length < 3) campos.identificacao = "Informe a placa ou a identificação.";
  else if (base.veiculos.some((v) => v.id !== d.id && v.identificacao === identificacao)) campos.identificacao = "Já existe um veículo com essa identificação.";
  if (tipo.length < 2) campos.tipo = "Informe o tipo (ex.: caminhão toco, van, barco de apoio).";
  if (!(typeof d.capacidadeKg === "number" && Number.isFinite(d.capacidadeKg) && d.capacidadeKg > 0 && d.capacidadeKg < 1e7)) campos.capacidadeKg = "Capacidade maior que zero.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const dados = { identificacao, tipo, capacidadeKg: arred(d.capacidadeKg), transportadoraId: d.transportadoraId };
  if (d.id) {
    if (!veiculoPorId(base, d.id)) return falha("Veículo não encontrado.");
    return { ok: true, base: auditar({ ...base, veiculos: base.veiculos.map((v) => (v.id === d.id ? { ...v, ...dados } : v)) }, ctx, "veiculo.editar", identificacao), id: d.id };
  }
  const v = { id: ctx.novoId(), ...dados, ativo: true };
  return { ok: true, base: auditar({ ...base, veiculos: [...base.veiculos, v] }, ctx, "veiculo.criar", identificacao), id: v.id };
}
export function alternarVeiculo(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const v = veiculoPorId(base, id);
  if (!v) return falha("Veículo não encontrado.");
  if (v.ativo && base.entregas.some((e) => e.veiculoId === id && e.situacao === "em-transito")) return falha("O veículo está com uma entrega em trânsito.");
  return { ok: true, base: auditar({ ...base, veiculos: base.veiculos.map((x) => (x.id === id ? { ...x, ativo: !x.ativo } : x)) }, ctx, v.ativo ? "veiculo.inativar" : "veiculo.reativar", v.identificacao) };
}

// ---------------------------------------------------------------- entregas
export const custoTotal = (c: CustoEntrega) => arred(c.frete + c.pedagio + c.outros);
/** Entregas de um pedido, da mais recente para a mais antiga. */
export function entregasDoPedido(base: Base, pedidoId: Id) {
  return base.entregas.filter((e) => e.pedidos.includes(pedidoId)).sort((a, b) => b.data.localeCompare(a.data));
}
/** Pesos dos pedidos do romaneio (conferência da expedição). */
export function pesoDoRomaneio(base: Base, romaneioId: Id) {
  const r = base.romaneios.find((x) => x.id === romaneioId);
  if (!r) return undefined;
  const pesos = r.pedidos.map((id) => base.pedidosSaida.find((p) => p.id === id)?.pesoKg);
  return pesos.every((p) => typeof p === "number") ? arred(pesos.reduce((s, p) => s + p!, 0)) : undefined;
}

export type DadosEntrega = {
  romaneioId?: Id;
  destino?: string;
  transportadoraId: Id;
  veiculoId?: Id;
  prazoEntrega: string;
  pesoKg?: number;
  distanciaKm?: number;
  custo: CustoEntrega;
};
export function registrarEntrega(base: Base, ctx: Contexto, d: DadosEntrega): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const campos: Record<string, string> = {};
  const rom = d.romaneioId ? base.romaneios.find((r) => r.id === d.romaneioId) : undefined;
  if (d.romaneioId && !rom) return falha("Romaneio não encontrado.");
  if (rom && base.entregas.some((e) => e.romaneioId === rom.id && e.situacao !== "nao-entregue")) return falha(`O romaneio ${rom.numero} já tem uma entrega registrada.`);
  const pedidos = rom ? rom.pedidos : [];
  const clientes = [...new Set(pedidos.map((id) => base.pedidosSaida.find((p) => p.id === id)?.cliente).filter(Boolean))].join(", ");
  const destino = limpo(d.destino, 120) || limpo(clientes, 120);
  if (destino.length < 2) campos.destino = "Informe o destino.";
  const t = transportadoraPorId(base, d.transportadoraId);
  if (!t || !t.ativo) campos.transportadoraId = "Escolha uma transportadora ativa.";
  const v = veiculoPorId(base, d.veiculoId);
  if (d.veiculoId && (!v || !v.ativo || v.transportadoraId !== d.transportadoraId)) campos.veiculoId = "O veículo precisa ser ativo e da transportadora escolhida.";
  if (!dataHoraValida(d.prazoEntrega)) campos.prazoEntrega = "Informe data e hora combinadas para a entrega.";
  const peso = d.pesoKg ?? (rom ? pesoDoRomaneio(base, rom.id) : undefined);
  if (peso !== undefined && !(Number.isFinite(peso) && peso > 0 && peso < 1e7)) campos.pesoKg = "Peso maior que zero.";
  else if (peso !== undefined && v && peso > v.capacidadeKg) campos.pesoKg = `Peso acima da capacidade do veículo (${v.capacidadeKg} kg).`;
  if (d.distanciaKm !== undefined && !(Number.isFinite(d.distanciaKm) && d.distanciaKm > 0 && d.distanciaKm < 1e6)) campos.distanciaKm = "Distância maior que zero.";
  for (const k of ["frete", "pedagio", "outros"] as const) if (!naoNegativo(d.custo[k])) campos[k] = "Valor zero ou maior.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const { seq, numero } = proximoNumero(base, "ent", "ENT");
  const e: Entrega = {
    id: ctx.novoId(),
    numero,
    data: ctx.agora,
    romaneioId: rom?.id,
    pedidos,
    destino,
    transportadoraId: d.transportadoraId,
    veiculoId: d.veiculoId || undefined,
    prazoEntrega: d.prazoEntrega,
    pesoKg: peso === undefined ? undefined : arred(peso),
    distanciaKm: d.distanciaKm === undefined ? undefined : arred(d.distanciaKm),
    custo: { frete: arred(d.custo.frete), pedagio: arred(d.custo.pedagio), outros: arred(d.custo.outros) },
    situacao: "em-transito",
    usuario: ctx.usuario,
  };
  return { ok: true, base: auditar({ ...base, seq, entregas: [e, ...base.entregas] }, ctx, "entrega.registrar", `${numero} · ${t!.nome}${rom ? ` · ${rom.numero}` : ""}`), id: e.id };
}

/** Prazo é hora local (como digitada); entregueEm é ISO. */
export function entregaNoPrazo(e: Entrega) {
  return !!e.entregueEm && new Date(e.entregueEm).getTime() <= new Date(e.prazoEntrega).getTime();
}
export function entregaAtrasada(e: Entrega, agora: string) {
  return e.situacao === "em-transito" && new Date(agora).getTime() > new Date(e.prazoEntrega).getTime();
}

export const PROBLEMAS_ENTREGA: Partial<Record<TipoOcorrencia, string>> = { falta: "Faltou item", avaria: "Chegou avariado", "divergencia-documental": "Documento divergente", outro: "Outro problema" };
export type DadosConfirmacao = { entregueEm: string; completa: boolean; recebedor: string; problema?: TipoOcorrencia; observacao?: string };
/** Confirma a entrega. Incompleta ou com avaria gera ocorrência; fora do prazo também. */
export function confirmarEntrega(base: Base, ctx: Contexto, id: Id, d: DadosConfirmacao): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const e = base.entregas.find((x) => x.id === id);
  if (!e) return falha("Entrega não encontrada.");
  if (e.situacao !== "em-transito") return falha("A entrega já foi encerrada.");
  const campos: Record<string, string> = {};
  const recebedor = limpo(d.recebedor, 80);
  const observacao = limpo(d.observacao, 300);
  let quando = 0;
  if (!dataHoraValida(d.entregueEm)) campos.entregueEm = "Informe data e hora da entrega.";
  else {
    quando = new Date(d.entregueEm).getTime();
    if (quando > new Date(ctx.agora).getTime() + 5 * 60_000) campos.entregueEm = "A entrega não pode estar no futuro.";
    else if (quando < new Date(e.data).getTime() - 60_000) campos.entregueEm = "A entrega não pode ser antes da saída.";
  }
  if (recebedor.length < 2) campos.recebedor = "Informe quem recebeu.";
  if (!d.completa) {
    if (!d.problema || !(d.problema in PROBLEMAS_ENTREGA)) campos.problema = "Escolha o problema.";
    if (observacao.length < 5) campos.observacao = "Descreva o que aconteceu.";
  }
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const entregueEm = new Date(quando).toISOString();
  const atualizada: Entrega = { ...e, situacao: "entregue", entregueEm, completa: d.completa === true, recebedor, observacao: observacao || undefined };
  let b: Base = { ...base, entregas: base.entregas.map((x) => (x.id === id ? atualizada : x)) };
  const avisos: string[] = [];
  if (!d.completa) {
    const r = registrarOcorrencia(b, ctx, { tipo: d.problema!, descricao: `${e.numero} (${e.destino}): ${PROBLEMAS_ENTREGA[d.problema!]!.toLowerCase()}. ${observacao}`, ref: { tipo: "entrega", id: e.id } });
    if (r.ok) b = r.base;
    avisos.push("entrega incompleta registrada como ocorrência");
  }
  if (!entregaNoPrazo(atualizada)) {
    const r = registrarOcorrencia(b, ctx, { tipo: "atraso", descricao: `${e.numero} entregue depois do prazo combinado (${e.prazoEntrega.replace("T", " ")}).`, ref: { tipo: "entrega", id: e.id } });
    if (r.ok) b = r.base;
    avisos.push("atraso registrado como ocorrência");
  }
  return { ok: true, base: auditar(b, ctx, "entrega.confirmar", `${e.numero}${d.completa ? "" : " (incompleta)"}`), aviso: avisos.length ? `Entrega confirmada: ${avisos.join(" e ")}.` : "Entrega confirmada no prazo e completa." };
}

export const MOTIVOS_NAO_ENTREGA: Partial<Record<TipoOcorrencia, string>> = { recusa: "Recusada pelo cliente", extravio: "Extravio", outro: "Outro motivo" };
/** Entrega que não chegou (recusa, extravio...). Os pedidos continuam expedidos; o retorno é registrado como devolução. */
export function registrarNaoEntrega(base: Base, ctx: Contexto, id: Id, d: { motivo: TipoOcorrencia; descricao: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const e = base.entregas.find((x) => x.id === id);
  if (!e) return falha("Entrega não encontrada.");
  if (e.situacao !== "em-transito") return falha("A entrega já foi encerrada.");
  const descricao = limpo(d.descricao, 300);
  if (!(d.motivo in MOTIVOS_NAO_ENTREGA)) return falha("Escolha o motivo.", { motivo: "Obrigatório." });
  if (descricao.length < 5) return falha("Descreva o que aconteceu.", { descricao: "Pelo menos 5 letras." });
  let b: Base = { ...base, entregas: base.entregas.map((x) => (x.id === id ? { ...x, situacao: "nao-entregue" as const, observacao: descricao } : x)) };
  const r = registrarOcorrencia(b, ctx, { tipo: d.motivo, descricao: `${e.numero} (${e.destino}) não entregue: ${MOTIVOS_NAO_ENTREGA[d.motivo]!.toLowerCase()}. ${descricao}`, ref: { tipo: "entrega", id: e.id } });
  if (r.ok) b = r.base;
  return { ok: true, base: auditar(b, ctx, "entrega.nao-entregue", e.numero), aviso: "Não entrega registrada como ocorrência. Se a carga voltar, registre a devolução em Distribuição." };
}

/** Corrige os custos depois da saída (ex.: pedágio ou diária que só aparece na volta). Exige aprovação. */
export function ajustarCustoEntrega(base: Base, ctx: Contexto, id: Id, custo: CustoEntrega): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  const e = base.entregas.find((x) => x.id === id);
  if (!e) return falha("Entrega não encontrada.");
  const campos: Record<string, string> = {};
  for (const k of ["frete", "pedagio", "outros"] as const) if (!naoNegativo(custo[k])) campos[k] = "Valor zero ou maior.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const novo = { frete: arred(custo.frete), pedagio: arred(custo.pedagio), outros: arred(custo.outros) };
  return { ok: true, base: auditar({ ...base, entregas: base.entregas.map((x) => (x.id === id ? { ...x, custo: novo } : x)) }, ctx, "entrega.custo", `${e.numero}: R$ ${custoTotal(e.custo)} → R$ ${custoTotal(novo)}`) };
}

// ---------------------------------------------------------------- indicadores de transporte
export type ResumoTransportes = {
  saidas: number;
  emTransito: number;
  atrasadasEmTransito: number;
  encerradas: number;
  entregues: number;
  naoEntregues: number;
  noPrazo: number;
  completas: number;
  perfeitas: number;
  otd?: number;
  otif?: number;
  custoTotal: number;
  custoPorEntrega?: number;
  custoPorKg?: number;
  custoPorKm?: number;
  porTransportadora: { id: Id; nome: string; entregas: number; noPrazo: number; otd?: number; custo: number; custoMedio?: number }[];
};
/** Entregas encerradas no período (OTD/OTIF) e custos das entregas que saíram no período. */
export function resumoTransportes(base: Base, p: Periodo, agora: string): ResumoTransportes {
  const saidas = base.entregas.filter((e) => noPeriodo(e.data, p));
  const entregues = base.entregas.filter((e) => e.situacao === "entregue" && noPeriodo(e.entregueEm, p));
  const naoEntregues = base.entregas.filter((e) => e.situacao === "nao-entregue" && noPeriodo(e.data, p));
  // Não entregue conta como entrega que falhou: entra no denominador do OTD/OTIF.
  const encerradas = entregues.length + naoEntregues.length;
  const noPrazo = entregues.filter(entregaNoPrazo).length;
  const completas = entregues.filter((e) => e.completa).length;
  const perfeitas = entregues.filter((e) => e.completa && entregaNoPrazo(e)).length;
  const custo = arred(saidas.reduce((s, e) => s + custoTotal(e.custo), 0));
  const comPeso = saidas.filter((e) => e.pesoKg);
  const comKm = saidas.filter((e) => e.distanciaKm);
  const somaPeso = comPeso.reduce((s, e) => s + e.pesoKg!, 0);
  const somaKm = comKm.reduce((s, e) => s + e.distanciaKm!, 0);
  const porTransportadora = base.transportadoras
    .map((t) => {
      const enc = base.entregas.filter((e) => e.transportadoraId === t.id && ((e.situacao === "entregue" && noPeriodo(e.entregueEm, p)) || (e.situacao === "nao-entregue" && noPeriodo(e.data, p))));
      const np = enc.filter(entregaNoPrazo).length;
      const sai = saidas.filter((e) => e.transportadoraId === t.id);
      const c = arred(sai.reduce((s, e) => s + custoTotal(e.custo), 0));
      return { id: t.id, nome: t.nome, entregas: enc.length, noPrazo: np, otd: enc.length ? viaCalculadora("otd", { entregues: enc.length, noPrazo: np }, "OTD") : undefined, custo: c, custoMedio: sai.length ? arred(c / sai.length) : undefined };
    })
    .filter((x) => x.entregas || x.custo);
  return {
    saidas: saidas.length,
    emTransito: base.entregas.filter((e) => e.situacao === "em-transito").length,
    atrasadasEmTransito: base.entregas.filter((e) => entregaAtrasada(e, agora)).length,
    encerradas,
    entregues: entregues.length,
    naoEntregues: naoEntregues.length,
    noPrazo,
    completas,
    perfeitas,
    otd: encerradas ? viaCalculadora("otd", { entregues: encerradas, noPrazo }, "OTD") : undefined,
    otif: encerradas ? viaCalculadora("otif", { entregues: encerradas, perfeitos: perfeitas }, "OTIF") : undefined,
    custoTotal: custo,
    custoPorEntrega: saidas.length ? arred(custo / saidas.length) : undefined,
    custoPorKg: somaPeso > 0 ? arred(comPeso.reduce((s, e) => s + custoTotal(e.custo), 0) / somaPeso) : undefined,
    custoPorKm: somaKm > 0 ? arred(comKm.reduce((s, e) => s + custoTotal(e.custo), 0) / somaKm) : undefined,
    porTransportadora,
  };
}

// ---------------------------------------------------------------- relatório (tela e planilha)
const fmtN = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
const fmtData = (iso?: string) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");
export function situacaoEntregaTexto(e: Entrega, agora: string) {
  if (e.situacao === "em-transito") return entregaAtrasada(e, agora) ? "Em trânsito (atrasada)" : "Em trânsito";
  if (e.situacao === "nao-entregue") return "Não entregue";
  return `${entregaNoPrazo(e) ? "No prazo" : "Com atraso"}${e.completa ? "" : " · incompleta"}`;
}
export function tabelaEntregas(base: Base, p: Periodo, agora: string): Tabela {
  const linhas = base.entregas
    .filter((e) => noPeriodo(e.data, p) || noPeriodo(e.entregueEm, p))
    .map((e) => [e.numero, fmtData(e.data), e.destino, transportadoraPorId(base, e.transportadoraId)?.nome ?? "", veiculoPorId(base, e.veiculoId)?.identificacao ?? "", base.romaneios.find((r) => r.id === e.romaneioId)?.numero ?? "", e.prazoEntrega.replace("T", " "), fmtData(e.entregueEm), situacaoEntregaTexto(e, agora), fmtN(e.pesoKg), fmtN(e.distanciaKm), fmtN(e.custo.frete), fmtN(e.custo.pedagio), fmtN(e.custo.outros), fmtN(custoTotal(e.custo))]);
  return { titulo: "Entregas e custos de transporte", colunas: ["Nº", "Saída", "Destino", "Transportadora", "Veículo", "Romaneio", "Prazo", "Entregue em", "Situação", "Peso (kg)", "Distância (km)", "Frete (R$)", "Pedágio (R$)", "Outros (R$)", "Custo total (R$)"], linhas };
}
