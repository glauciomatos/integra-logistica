// Regras de negócio da gestão logística. Funções puras: recebem a Base e devolvem uma nova Base (ou um erro).
// Nada é apagado do histórico: cadastros com movimentação são inativados, nunca excluídos.
import type {
  Base,
  Categoria,
  Contagem,
  Contexto,
  Divergencia,
  Endereco,
  Fornecedor,
  Id,
  ItemQtd,
  LinhaSeparacao,
  Movimento,
  Ocorrencia,
  PedidoSaida,
  Produto,
  Resultado,
  TipoMovimento,
  TipoOcorrencia,
} from "./tipos";

// ---------------------------------------------------------------- utilidades
export const arred = (n: number) => Math.round(n * 1000) / 1000;
export const limpo = (s: unknown, max = 120) => (typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");
export const falha = (erro: string, campos?: Record<string, string>): Resultado => ({ ok: false, erro, campos });
export const SEM_PERMISSAO = "Seu perfil não pode registrar operações.";
export const SEM_APROVACAO = "Esta operação precisa da aprovação de um gestor (permissão de aprovar).";

export function proximoNumero(base: Base, serie: string, prefixo: string) {
  const n = (base.seq[serie] ?? 0) + 1;
  return { seq: { ...base.seq, [serie]: n }, numero: `${prefixo}-${String(n).padStart(4, "0")}`, n };
}
export function auditar(base: Base, ctx: Contexto, acao: string, detalhe: string): Base {
  return { ...base, auditoria: [{ data: ctx.agora, usuario: ctx.usuario, acao, detalhe: detalhe.slice(0, 300) }, ...base.auditoria].slice(0, 2000) };
}
export function quantidadeValida(q: unknown) {
  return typeof q === "number" && Number.isFinite(q) && q > 0 && q < 1e9;
}
export function produtoPorId(base: Base, id: Id) {
  return base.produtos.find((p) => p.id === id);
}
export function enderecoPorId(base: Base, id: Id) {
  return base.enderecos.find((e) => e.id === id);
}
export function nomeProduto(base: Base, id: Id) {
  const p = produtoPorId(base, id);
  return p ? `${p.codigo} · ${p.descricao}` : "Produto removido";
}

// ---------------------------------------------------------------- saldos (sempre derivados do histórico)
const chave = (produtoId: Id, enderecoId: Id) => `${produtoId}|${enderecoId}`;

/** Efeito de cada movimento: lista de (produto, endereço, delta). */
export function efeitos(m: Movimento): { produtoId: Id; enderecoId: Id; delta: number }[] {
  switch (m.tipo) {
    case "entrada":
    case "ajuste-mais":
      return [{ produtoId: m.produtoId, enderecoId: m.para!, delta: m.quantidade }];
    case "saida":
    case "ajuste-menos":
      return [{ produtoId: m.produtoId, enderecoId: m.de!, delta: -m.quantidade }];
    case "transferencia":
      return [
        { produtoId: m.produtoId, enderecoId: m.de!, delta: -m.quantidade },
        { produtoId: m.produtoId, enderecoId: m.para!, delta: m.quantidade },
      ];
  }
}

/** Saldo por produto e endereço, somando os movimentos até a data (inclusive). Sem data: saldo atual. */
export function saldos(base: Base, ate?: string) {
  const s = new Map<string, number>();
  for (const m of base.movimentos) {
    if (ate && m.data > ate) continue;
    for (const e of efeitos(m)) s.set(chave(e.produtoId, e.enderecoId), arred((s.get(chave(e.produtoId, e.enderecoId)) ?? 0) + e.delta));
  }
  return s;
}
export function saldoNoEndereco(base: Base, produtoId: Id, enderecoId: Id, mapa = saldos(base)) {
  return mapa.get(chave(produtoId, enderecoId)) ?? 0;
}
export function saldoProduto(base: Base, produtoId: Id, mapa = saldos(base)) {
  let t = 0;
  for (const [k, v] of mapa) if (k.startsWith(`${produtoId}|`)) t += v;
  return arred(t);
}
/** Itens de cada endereço com saldo positivo. */
export function conteudoEndereco(base: Base, enderecoId: Id, mapa = saldos(base)) {
  const r: { produtoId: Id; quantidade: number }[] = [];
  for (const [k, v] of mapa) {
    const [p, e] = k.split("|");
    if (e === enderecoId && v > 0) r.push({ produtoId: p!, quantidade: v });
  }
  return r;
}
/** Quantidade já separada para pedidos que ainda não saíram (reservada). */
export function reservado(base: Base, produtoId: Id, enderecoId?: Id) {
  let t = 0;
  for (const p of base.pedidosSaida)
    if ((p.situacao === "separado" || p.situacao === "conferido") && p.separacao)
      for (const l of p.separacao) if (l.produtoId === produtoId && (!enderecoId || l.enderecoId === enderecoId)) t += l.quantidade;
  return arred(t);
}
export function disponivel(base: Base, produtoId: Id, enderecoId?: Id, mapa = saldos(base)) {
  const s = enderecoId ? saldoNoEndereco(base, produtoId, enderecoId, mapa) : saldoProduto(base, produtoId, mapa);
  return arred(s - reservado(base, produtoId, enderecoId));
}

export type Alerta = { produto: Produto; saldo: number; minimo: number; nivel: "critico" | "atencao" };
/** Produtos ativos com saldo no estoque mínimo ou abaixo dele. Saldo zero é crítico. */
export function alertasReposicao(base: Base, mapa = saldos(base)): Alerta[] {
  return base.produtos
    .filter((p) => p.ativo && p.estoqueMinimo > 0)
    .map((p) => ({ produto: p, saldo: saldoProduto(base, p.id, mapa), minimo: p.estoqueMinimo }))
    .filter((a) => a.saldo <= a.minimo)
    .map((a) => ({ ...a, nivel: a.saldo <= 0 ? ("critico" as const) : ("atencao" as const) }))
    .sort((a, b) => a.saldo / a.minimo - b.saldo / b.minimo);
}

/** Endereços ativos com algum saldo positivo ÷ endereços ativos. */
export function ocupacao(base: Base, mapa = saldos(base)) {
  const ativos = base.enderecos.filter((e) => e.ativo);
  const ocupados = new Set<string>();
  for (const [k, v] of mapa) if (v > 0) ocupados.add(k.split("|")[1]!);
  const n = ativos.filter((e) => ocupados.has(e.id)).length;
  return { ocupados: n, total: ativos.length, percentual: ativos.length ? arred((n / ativos.length) * 100) : 0 };
}

// ---------------------------------------------------------------- cadastros
export function salvarCategoria(base: Base, ctx: Contexto, dados: { id?: Id; nome: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const nome = limpo(dados.nome, 60);
  if (nome.length < 2) return falha("Informe o nome da categoria.", { nome: "Informe pelo menos 2 letras." });
  if (base.categorias.some((c) => c.id !== dados.id && c.nome.toLowerCase() === nome.toLowerCase())) return falha("Já existe uma categoria com esse nome.", { nome: "Nome repetido." });
  if (dados.id) {
    if (!base.categorias.some((c) => c.id === dados.id)) return falha("Categoria não encontrada.");
    return { ok: true, base: auditar({ ...base, categorias: base.categorias.map((c) => (c.id === dados.id ? { ...c, nome } : c)) }, ctx, "categoria.editar", nome), id: dados.id };
  }
  const c: Categoria = { id: ctx.novoId(), nome, ativo: true };
  return { ok: true, base: auditar({ ...base, categorias: [...base.categorias, c] }, ctx, "categoria.criar", nome), id: c.id };
}

export type DadosProduto = { id?: Id; codigo: string; descricao: string; categoriaId: Id; unidade: string; estoqueMinimo: number; pesoKg?: number; onu?: string; classe?: string };
export function salvarProduto(base: Base, ctx: Contexto, d: DadosProduto): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const campos: Record<string, string> = {};
  const codigo = limpo(d.codigo, 30).toUpperCase();
  const descricao = limpo(d.descricao, 120);
  const unidade = limpo(d.unidade, 10);
  if (!/^[A-Z0-9][A-Z0-9._-]{0,29}$/.test(codigo)) campos.codigo = "Use letras, números, ponto, hífen ou sublinhado.";
  else if (base.produtos.some((p) => p.id !== d.id && p.codigo === codigo)) campos.codigo = "Já existe um produto com esse código.";
  if (descricao.length < 3) campos.descricao = "Descreva o produto (pelo menos 3 letras).";
  if (!base.categorias.some((c) => c.id === d.categoriaId && c.ativo)) campos.categoriaId = "Escolha uma categoria ativa.";
  if (!unidade) campos.unidade = "Informe a unidade (un, cx, kg, L...).";
  if (!(typeof d.estoqueMinimo === "number" && Number.isFinite(d.estoqueMinimo) && d.estoqueMinimo >= 0)) campos.estoqueMinimo = "Informe zero ou mais.";
  if (d.pesoKg !== undefined && !(Number.isFinite(d.pesoKg) && d.pesoKg >= 0)) campos.pesoKg = "Peso inválido.";
  const onu = limpo(d.onu, 4);
  const classe = limpo(d.classe, 6);
  if (onu && !/^\d{4}$/.test(onu)) campos.onu = "O número ONU tem 4 dígitos.";
  if (onu && !/^[1-9](\.\d)?$/.test(classe)) campos.classe = "Informe a classe de risco (ex.: 3 ou 2.1).";
  if (!onu && classe) campos.onu = "Informe o número ONU junto com a classe.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const comum = { codigo, descricao, categoriaId: d.categoriaId, unidade, estoqueMinimo: arred(d.estoqueMinimo), pesoKg: d.pesoKg, perigoso: onu ? { onu, classe } : undefined };
  if (d.id) {
    if (!produtoPorId(base, d.id)) return falha("Produto não encontrado.");
    return { ok: true, base: auditar({ ...base, produtos: base.produtos.map((p) => (p.id === d.id ? { ...p, ...comum } : p)) }, ctx, "produto.editar", codigo), id: d.id };
  }
  const p: Produto = { id: ctx.novoId(), ...comum, ativo: true, criadoEm: ctx.agora };
  return { ok: true, base: auditar({ ...base, produtos: [...base.produtos, p] }, ctx, "produto.criar", `${codigo} · ${descricao}`), id: p.id };
}

/** Exclui só cadastro nunca usado; com histórico, apenas inativa (preserva rastreabilidade). */
export function removerProduto(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const p = produtoPorId(base, id);
  if (!p) return falha("Produto não encontrado.");
  const usado =
    base.movimentos.some((m) => m.produtoId === id) ||
    base.pedidosCompra.some((x) => x.itens.some((i) => i.produtoId === id)) ||
    base.recebimentos.some((x) => x.itensNF.some((i) => i.produtoId === id)) ||
    base.pedidosSaida.some((x) => x.itens.some((i) => i.produtoId === id));
  if (usado) {
    if (saldoProduto(base, id) > 0) return falha("O produto tem saldo em estoque. Dê saída ou ajuste o saldo antes de inativar.");
    return { ok: true, base: auditar({ ...base, produtos: base.produtos.map((x) => (x.id === id ? { ...x, ativo: !x.ativo } : x)) }, ctx, p.ativo ? "produto.inativar" : "produto.reativar", p.codigo), aviso: p.ativo ? "Produto inativado. O histórico foi mantido." : "Produto reativado." };
  }
  return { ok: true, base: auditar({ ...base, produtos: base.produtos.filter((x) => x.id !== id) }, ctx, "produto.excluir", p.codigo), aviso: "Produto excluído (não tinha histórico)." };
}

export function salvarEndereco(base: Base, ctx: Contexto, d: { rua: string; predio: string; nivel: string; posicao: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const partes = [d.rua, d.predio, d.nivel, d.posicao].map((x) => limpo(x, 4).toUpperCase());
  const campos: Record<string, string> = {};
  (["rua", "predio", "nivel", "posicao"] as const).forEach((k, i) => {
    if (!/^[A-Z0-9]{1,4}$/.test(partes[i]!)) campos[k] = "Use de 1 a 4 letras ou números.";
  });
  if (Object.keys(campos).length) return falha("Revise o endereço.", campos);
  const codigo = partes.join("-");
  if (base.enderecos.some((e) => e.codigo === codigo)) return falha("Esse endereço já existe.", { posicao: "Endereço repetido." });
  const e: Endereco = { id: ctx.novoId(), codigo, rua: partes[0]!, predio: partes[1]!, nivel: partes[2]!, posicao: partes[3]!, ativo: true };
  const enderecos = [...base.enderecos, e].sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
  return { ok: true, base: auditar({ ...base, enderecos }, ctx, "endereco.criar", codigo), id: e.id };
}
export function alternarEndereco(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const e = enderecoPorId(base, id);
  if (!e) return falha("Endereço não encontrado.");
  if (e.ativo && conteudoEndereco(base, id).length) return falha("O endereço tem produtos. Transfira o saldo antes de inativar.");
  return { ok: true, base: auditar({ ...base, enderecos: base.enderecos.map((x) => (x.id === id ? { ...x, ativo: !x.ativo } : x)) }, ctx, e.ativo ? "endereco.inativar" : "endereco.reativar", e.codigo) };
}

/** Valida CNPJ pelos dígitos verificadores. */
export function cnpjValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    const pesos = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((acc, p, i) => acc + Number(d[i]) * p, 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}
export function salvarFornecedor(base: Base, ctx: Contexto, d: { id?: Id; nome: string; cnpj?: string; contato?: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const nome = limpo(d.nome, 80);
  const cnpj = limpo(d.cnpj, 20);
  const contato = limpo(d.contato, 80);
  const campos: Record<string, string> = {};
  if (nome.length < 2) campos.nome = "Informe o nome do fornecedor.";
  if (cnpj && !cnpjValido(cnpj)) campos.cnpj = "CNPJ inválido (confira os dígitos).";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  if (d.id) {
    if (!base.fornecedores.some((f) => f.id === d.id)) return falha("Fornecedor não encontrado.");
    return { ok: true, base: auditar({ ...base, fornecedores: base.fornecedores.map((f) => (f.id === d.id ? { ...f, nome, cnpj: cnpj || undefined, contato: contato || undefined } : f)) }, ctx, "fornecedor.editar", nome), id: d.id };
  }
  const f: Fornecedor = { id: ctx.novoId(), nome, cnpj: cnpj || undefined, contato: contato || undefined, ativo: true };
  return { ok: true, base: auditar({ ...base, fornecedores: [...base.fornecedores, f] }, ctx, "fornecedor.criar", nome), id: f.id };
}

// ---------------------------------------------------------------- movimentações
export type DadosMovimento = { tipo: TipoMovimento; produtoId: Id; quantidade: number; de?: Id; para?: Id; motivo?: string; origem?: Movimento["origem"] };

/** Valida e registra uma movimentação. Saída nunca deixa saldo negativo no endereço. */
export function registrarMovimento(base: Base, ctx: Contexto, d: DadosMovimento): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const campos: Record<string, string> = {};
  const p = produtoPorId(base, d.produtoId);
  if (!p || !p.ativo) campos.produtoId = "Escolha um produto ativo.";
  if (!quantidadeValida(d.quantidade)) campos.quantidade = "Informe uma quantidade maior que zero.";
  const precisaDe = d.tipo === "saida" || d.tipo === "transferencia" || d.tipo === "ajuste-menos";
  const precisaPara = d.tipo === "entrada" || d.tipo === "transferencia" || d.tipo === "ajuste-mais";
  const de = precisaDe ? enderecoPorId(base, d.de ?? "") : undefined;
  const para = precisaPara ? enderecoPorId(base, d.para ?? "") : undefined;
  if (precisaDe && !de) campos.de = "Escolha o endereço de origem.";
  if (precisaPara && (!para || !para.ativo)) campos.para = "Escolha um endereço de destino ativo.";
  if (d.tipo === "transferencia" && d.de && d.de === d.para) campos.para = "Origem e destino precisam ser diferentes.";
  const motivo = limpo(d.motivo, 200);
  const ajuste = d.tipo === "ajuste-mais" || d.tipo === "ajuste-menos";
  if (ajuste && motivo.length < 5) campos.motivo = "Ajuste exige o motivo (pelo menos 5 letras).";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  if (ajuste && !ctx.podeAprovar && d.origem?.tipo !== "inventario") return falha(SEM_APROVACAO);
  const q = arred(d.quantidade);
  if (precisaDe) {
    const disp = d.origem?.tipo === "expedicao" ? saldoNoEndereco(base, d.produtoId, d.de!) : disponivel(base, d.produtoId, d.de!);
    if (q > disp + 1e-9) return falha(`Saldo insuficiente em ${de!.codigo}: disponível ${disp} ${p!.unidade}.`, { quantidade: `Disponível: ${disp}` });
  }
  const { seq, n } = proximoNumero(base, "mov", "MOV");
  const m: Movimento = {
    id: ctx.novoId(),
    numero: n,
    data: ctx.agora,
    tipo: d.tipo,
    produtoId: d.produtoId,
    quantidade: q,
    de: precisaDe ? d.de : undefined,
    para: precisaPara ? d.para : undefined,
    motivo,
    origem: d.origem ?? { tipo: "manual" },
    usuario: ctx.usuario,
  };
  return { ok: true, base: auditar({ ...base, seq, movimentos: [...base.movimentos, m] }, ctx, `movimento.${d.tipo}`, `${p!.codigo} ${q} ${p!.unidade}`), id: m.id };
}

// ---------------------------------------------------------------- ocorrências
export function registrarOcorrencia(base: Base, ctx: Contexto, d: { tipo: TipoOcorrencia; descricao: string; produtoId?: Id; ref?: Ocorrencia["ref"] }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const descricao = limpo(d.descricao, 300);
  if (descricao.length < 5) return falha("Descreva a ocorrência.", { descricao: "Pelo menos 5 letras." });
  const { seq, numero } = proximoNumero(base, "oco", "OCO");
  const o: Ocorrencia = { id: ctx.novoId(), numero, data: ctx.agora, tipo: d.tipo, descricao, produtoId: d.produtoId, ref: d.ref, situacao: "aberta", usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, seq, ocorrencias: [o, ...base.ocorrencias] }, ctx, "ocorrencia.registrar", `${numero} ${d.tipo}`), id: o.id };
}
export function resolverOcorrencia(base: Base, ctx: Contexto, id: Id, resolucao: string): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const o = base.ocorrencias.find((x) => x.id === id);
  if (!o) return falha("Ocorrência não encontrada.");
  if (o.situacao === "resolvida") return falha("A ocorrência já está resolvida.");
  const r = limpo(resolucao, 300);
  if (r.length < 5) return falha("Descreva a solução.", { resolucao: "Pelo menos 5 letras." });
  return { ok: true, base: auditar({ ...base, ocorrencias: base.ocorrencias.map((x) => (x.id === id ? { ...x, situacao: "resolvida", resolucao: r } : x)) }, ctx, "ocorrencia.resolver", o.numero) };
}

// ---------------------------------------------------------------- compras
export function itensValidos(base: Base, itens: ItemQtd[]) {
  if (!itens.length) return "Inclua pelo menos um item.";
  const vistos = new Set<string>();
  for (const i of itens) {
    const p = produtoPorId(base, i.produtoId);
    if (!p || !p.ativo) return "Há item com produto inválido ou inativo.";
    if (!quantidadeValida(i.quantidade)) return `Quantidade inválida para ${p.codigo}.`;
    if (vistos.has(i.produtoId)) return `O produto ${p.codigo} aparece duas vezes.`;
    vistos.add(i.produtoId);
  }
  return null;
}
export function criarPedidoCompra(base: Base, ctx: Contexto, d: { fornecedorId: Id; previsao?: string; itens: ItemQtd[] }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  if (!base.fornecedores.some((f) => f.id === d.fornecedorId && f.ativo)) return falha("Escolha um fornecedor.", { fornecedorId: "Obrigatório." });
  const e = itensValidos(base, d.itens);
  if (e) return falha(e);
  const { seq, numero } = proximoNumero(base, "pc", "PC");
  const pc = { id: ctx.novoId(), numero, fornecedorId: d.fornecedorId, data: ctx.agora, previsao: d.previsao || undefined, itens: d.itens.map((i) => ({ ...i, quantidade: arred(i.quantidade) })), recebido: {}, situacao: "aberto" as const, usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, seq, pedidosCompra: [pc, ...base.pedidosCompra] }, ctx, "compra.criar", numero), id: pc.id };
}
export function cancelarPedidoCompra(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  const pc = base.pedidosCompra.find((x) => x.id === id);
  if (!pc) return falha("Pedido não encontrado.");
  if (pc.situacao !== "aberto") return falha("Só é possível cancelar pedido sem recebimento.");
  if (base.recebimentos.some((r) => r.pedidoId === id && r.situacao !== "concluido")) return falha("Há recebimento em andamento para este pedido.");
  return { ok: true, base: auditar({ ...base, pedidosCompra: base.pedidosCompra.map((x) => (x.id === id ? { ...x, situacao: "cancelado" } : x)) }, ctx, "compra.cancelar", pc.numero) };
}

// ---------------------------------------------------------------- recebimento (material M1 e M3)
/** Chave de acesso da NF-e: 44 dígitos, com dígito verificador módulo 11. */
export function chaveNFeValida(v: string) {
  const d = v.replace(/\D/g, "");
  if (d.length !== 44) return false;
  let peso = 2;
  let soma = 0;
  for (let i = 42; i >= 0; i--) {
    soma += Number(d[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const r = soma % 11;
  const dv = r < 2 ? 0 : 11 - r;
  return dv === Number(d[43]);
}

export function criarRecebimento(base: Base, ctx: Contexto, d: { fornecedorId: Id; pedidoId?: Id; nfNumero: string; nfChave?: string; nfEmissao?: string; itensNF: ItemQtd[]; enderecoId: Id }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const campos: Record<string, string> = {};
  if (!base.fornecedores.some((f) => f.id === d.fornecedorId)) campos.fornecedorId = "Escolha o fornecedor (emitente da nota).";
  const pc = d.pedidoId ? base.pedidosCompra.find((p) => p.id === d.pedidoId) : undefined;
  if (d.pedidoId && (!pc || pc.situacao === "cancelado" || pc.situacao === "recebido")) campos.pedidoId = "Pedido inválido, cancelado ou já recebido.";
  if (pc && pc.fornecedorId !== d.fornecedorId) campos.pedidoId = "O pedido é de outro fornecedor.";
  const nfNumero = limpo(d.nfNumero, 20);
  if (!/^[0-9.]{1,15}$/.test(nfNumero)) campos.nfNumero = "Informe o número da nota (só números).";
  const chave = (d.nfChave ?? "").replace(/\D/g, "");
  if (chave && !chaveNFeValida(chave)) campos.nfChave = "Chave inválida: são 44 números e o último confere os demais.";
  const end = enderecoPorId(base, d.enderecoId);
  if (!end || !end.ativo) campos.enderecoId = "Escolha onde guardar (endereço ativo).";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const e = itensValidos(base, d.itensNF);
  if (e) return falha(e);
  const { seq, numero } = proximoNumero(base, "rec", "REC");
  const r = {
    id: ctx.novoId(),
    numero,
    data: ctx.agora,
    fornecedorId: d.fornecedorId,
    pedidoId: d.pedidoId || undefined,
    nf: { numero: nfNumero, chave: chave || undefined, emissao: d.nfEmissao || undefined },
    itensNF: d.itensNF.map((i) => ({ ...i, quantidade: arred(i.quantidade) })),
    enderecoId: d.enderecoId,
    situacao: "aguardando-conferencia" as const,
    usuario: ctx.usuario,
  };
  return { ok: true, base: auditar({ ...base, seq, recebimentos: [r, ...base.recebimentos] }, ctx, "recebimento.criar", `${numero} NF ${nfNumero}`), id: r.id };
}

/** Compara contagem física × nota fiscal × pedido de compra. */
export function calcularDivergencias(base: Base, recebimentoId: Id, contagem: Contagem[]): Divergencia[] {
  const r = base.recebimentos.find((x) => x.id === recebimentoId)!;
  const pc = r.pedidoId ? base.pedidosCompra.find((p) => p.id === r.pedidoId) : undefined;
  const div: Divergencia[] = [];
  const nf = new Map(r.itensNF.map((i) => [i.produtoId, i.quantidade]));
  const cont = new Map(contagem.map((c) => [c.produtoId, c]));
  for (const [produtoId, esperado] of nf) {
    const c = cont.get(produtoId);
    const contado = c?.contado ?? 0;
    if (contado < esperado) div.push({ produtoId, tipo: "falta", esperado, encontrado: contado, quantidade: arred(esperado - contado) });
    if (contado > esperado) div.push({ produtoId, tipo: "sobra", esperado, encontrado: contado, quantidade: arred(contado - esperado) });
    if (c && c.avariado > 0) div.push({ produtoId, tipo: "avaria", esperado: contado, encontrado: arred(contado - c.avariado), quantidade: c.avariado });
  }
  for (const c of contagem)
    if (!nf.has(c.produtoId) && c.contado > 0) div.push({ produtoId: c.produtoId, tipo: "fora-da-nf", esperado: 0, encontrado: c.contado, quantidade: c.contado });
  if (pc)
    for (const [produtoId, qNF] of nf) {
      const item = pc.itens.find((i) => i.produtoId === produtoId);
      const pendente = item ? arred(item.quantidade - (pc.recebido[produtoId] ?? 0)) : 0;
      if (qNF !== pendente) div.push({ produtoId, tipo: "nf-x-pedido", esperado: pendente, encontrado: qNF, quantidade: arred(Math.abs(qNF - pendente)) });
    }
  return div;
}

/** Conferência cega: quem conta não vê a quantidade da nota. */
export function registrarConferencia(base: Base, ctx: Contexto, recebimentoId: Id, contagem: Contagem[]): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const r = base.recebimentos.find((x) => x.id === recebimentoId);
  if (!r) return falha("Recebimento não encontrado.");
  if (r.situacao === "concluido") return falha("Recebimento já concluído.");
  for (const c of contagem) {
    if (!produtoPorId(base, c.produtoId)) return falha("Produto inválido na contagem.");
    if (!(Number.isFinite(c.contado) && c.contado >= 0 && Number.isFinite(c.avariado) && c.avariado >= 0)) return falha("Quantidades da contagem precisam ser zero ou mais.");
    if (c.avariado > c.contado) return falha(`Avariados não podem passar do contado (${nomeProduto(base, c.produtoId)}).`);
  }
  const limpaContagem = contagem.map((c) => ({ produtoId: c.produtoId, contado: arred(c.contado), avariado: arred(c.avariado) }));
  const divergencias = calcularDivergencias(base, recebimentoId, limpaContagem);
  const recebimentos = base.recebimentos.map((x) => (x.id === recebimentoId ? { ...x, contagem: limpaContagem, divergencias, situacao: "conferido" as const, conferidoPor: ctx.usuario } : x));
  return { ok: true, base: auditar({ ...base, recebimentos }, ctx, "recebimento.conferir", `${r.numero}: ${divergencias.length} divergência(s)`) };
}

const NOME_DIV: Record<Divergencia["tipo"], string> = { falta: "Falta", sobra: "Sobra", avaria: "Avaria", "fora-da-nf": "Item fora da nota", "nf-x-pedido": "Nota diferente do pedido" };
const OCO_DIV: Record<Divergencia["tipo"], TipoOcorrencia> = { falta: "falta", sobra: "sobra", avaria: "avaria", "fora-da-nf": "divergencia-documental", "nf-x-pedido": "divergencia-documental" };

/** Conclui o recebimento: entra no estoque o que foi contado em bom estado; divergências viram ocorrências. */
export function concluirRecebimento(base: Base, ctx: Contexto, recebimentoId: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const r = base.recebimentos.find((x) => x.id === recebimentoId);
  if (!r) return falha("Recebimento não encontrado.");
  if (r.situacao !== "conferido" || !r.contagem) return falha("Faça a conferência antes de concluir.");
  const temDiv = (r.divergencias ?? []).length > 0;
  if (temDiv && !ctx.podeAprovar) return falha(`Há divergências. ${SEM_APROVACAO}`);
  let b = base;
  for (const c of r.contagem) {
    const bom = arred(c.contado - c.avariado);
    if (bom <= 0) continue;
    const res = registrarMovimento(b, ctx, { tipo: "entrada", produtoId: c.produtoId, quantidade: bom, para: r.enderecoId, motivo: `Recebimento ${r.numero} · NF ${r.nf.numero}`, origem: { tipo: "recebimento", id: r.id, documento: `NF ${r.nf.numero}` } });
    if (!res.ok) return res;
    b = res.base;
  }
  for (const d of r.divergencias ?? []) {
    const res = registrarOcorrencia(b, ctx, { tipo: OCO_DIV[d.tipo], descricao: `${NOME_DIV[d.tipo]} no ${r.numero} (NF ${r.nf.numero}): ${nomeProduto(b, d.produtoId)}. Esperado ${d.esperado}, encontrado ${d.encontrado}.`, produtoId: d.produtoId, ref: { tipo: "recebimento", id: r.id } });
    if (!res.ok) return res;
    b = res.base;
  }
  let pedidosCompra = b.pedidosCompra;
  if (r.pedidoId) {
    pedidosCompra = pedidosCompra.map((pc) => {
      if (pc.id !== r.pedidoId) return pc;
      const recebido = { ...pc.recebido };
      for (const c of r.contagem!) if (pc.itens.some((i) => i.produtoId === c.produtoId)) recebido[c.produtoId] = arred((recebido[c.produtoId] ?? 0) + c.contado - c.avariado);
      const completo = pc.itens.every((i) => (recebido[i.produtoId] ?? 0) >= i.quantidade);
      return { ...pc, recebido, situacao: completo ? "recebido" : "parcial" };
    });
  }
  const recebimentos = b.recebimentos.map((x) => (x.id === r.id ? { ...x, situacao: "concluido" as const, concluidoEm: ctx.agora, aprovadoPor: temDiv ? ctx.usuario : undefined } : x));
  return { ok: true, base: auditar({ ...b, pedidosCompra, recebimentos }, ctx, "recebimento.concluir", r.numero), aviso: temDiv ? "Recebimento concluído com divergências registradas como ocorrências." : "Recebimento concluído sem divergências." };
}

// ---------------------------------------------------------------- expedição (material M1)
export function criarPedidoSaida(base: Base, ctx: Contexto, d: { cliente: string; prazo: string; itens: ItemQtd[] }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const cliente = limpo(d.cliente, 80);
  const campos: Record<string, string> = {};
  if (cliente.length < 2) campos.cliente = "Informe o cliente ou destino.";
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(d.prazo ?? "") || Number.isNaN(Date.parse(d.prazo))) campos.prazo = "Informe data e hora do prazo de saída.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const e = itensValidos(base, d.itens);
  if (e) return falha(e);
  const { seq, numero } = proximoNumero(base, "ped", "PED");
  const p: PedidoSaida = { id: ctx.novoId(), numero, cliente, data: ctx.agora, prazo: d.prazo, itens: d.itens.map((i) => ({ ...i, quantidade: arred(i.quantidade) })), situacao: "aberto", usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, seq, pedidosSaida: [p, ...base.pedidosSaida] }, ctx, "pedido.criar", `${numero} ${cliente}`), id: p.id };
}

/** Sugere de onde tirar cada item, em ordem de endereço. Devolve as faltas quando o saldo não basta. */
export function sugerirSeparacao(base: Base, pedidoId: Id) {
  const p = base.pedidosSaida.find((x) => x.id === pedidoId)!;
  const mapa = saldos(base);
  const linhas: LinhaSeparacao[] = [];
  const faltas: { produtoId: Id; falta: number }[] = [];
  for (const item of p.itens) {
    let resta = item.quantidade;
    for (const e of base.enderecos) {
      if (resta <= 0) break;
      const disp = disponivel(base, item.produtoId, e.id, mapa);
      if (disp <= 0) continue;
      const q = arred(Math.min(disp, resta));
      linhas.push({ produtoId: item.produtoId, enderecoId: e.id, quantidade: q });
      resta = arred(resta - q);
    }
    if (resta > 0) faltas.push({ produtoId: item.produtoId, falta: resta });
  }
  return { linhas, faltas };
}

export function separarPedido(base: Base, ctx: Contexto, pedidoId: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const p = base.pedidosSaida.find((x) => x.id === pedidoId);
  if (!p) return falha("Pedido não encontrado.");
  if (p.situacao !== "aberto") return falha("Só pedidos abertos podem ser separados.");
  const { linhas, faltas } = sugerirSeparacao(base, pedidoId);
  if (faltas.length) {
    let b: Base = { ...base, pedidosSaida: base.pedidosSaida.map((x) => (x.id === pedidoId ? { ...x, ruptura: true } : x)) };
    if (!p.ruptura) {
      const res = registrarOcorrencia(b, ctx, { tipo: "ruptura", descricao: `Ruptura no ${p.numero}: falta ${faltas.map((f) => `${f.falta} de ${nomeProduto(base, f.produtoId)}`).join("; ")}.`, ref: { tipo: "expedicao", id: p.id } });
      if (res.ok) b = res.base;
    }
    return { ok: false, erro: `Saldo insuficiente: falta ${faltas.map((f) => `${f.falta} de ${nomeProduto(base, f.produtoId)}`).join("; ")}. A ruptura foi registrada.`, base: b };
  }
  const pedidosSaida = base.pedidosSaida.map((x) => (x.id === pedidoId ? { ...x, separacao: linhas, situacao: "separado" as const } : x));
  return { ok: true, base: auditar({ ...base, pedidosSaida }, ctx, "pedido.separar", p.numero) };
}

/** Conferência da expedição: o conferido precisa bater com o pedido, item a item. */
export function conferirPedido(base: Base, ctx: Contexto, pedidoId: Id, d: { conferido: ItemQtd[]; volumes: number; pesoKg?: number }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const p = base.pedidosSaida.find((x) => x.id === pedidoId);
  if (!p) return falha("Pedido não encontrado.");
  if (p.situacao !== "separado") return falha("Confira só pedidos separados.");
  const erradas = p.itens.filter((i) => arred(d.conferido.find((c) => c.produtoId === i.produtoId)?.quantidade ?? -1) !== i.quantidade);
  if (erradas.length) return falha(`Conferência não bate: ${erradas.map((i) => nomeProduto(base, i.produtoId)).join(", ")}. Reconfira antes de liberar.`);
  if (!(Number.isInteger(d.volumes) && d.volumes > 0)) return falha("Informe o número de volumes.", { volumes: "Inteiro maior que zero." });
  if (d.pesoKg !== undefined && !(Number.isFinite(d.pesoKg) && d.pesoKg > 0)) return falha("Peso inválido.", { pesoKg: "Maior que zero." });
  const pedidosSaida = base.pedidosSaida.map((x) => (x.id === pedidoId ? { ...x, volumes: d.volumes, pesoKg: d.pesoKg, situacao: "conferido" as const } : x));
  return { ok: true, base: auditar({ ...base, pedidosSaida }, ctx, "pedido.conferir", p.numero) };
}

export function cancelarPedidoSaida(base: Base, ctx: Contexto, pedidoId: Id): Resultado {
  if (!ctx.podeAprovar) return falha(SEM_APROVACAO);
  const p = base.pedidosSaida.find((x) => x.id === pedidoId);
  if (!p) return falha("Pedido não encontrado.");
  if (p.situacao === "expedido" || p.situacao === "cancelado") return falha("Pedido já expedido ou cancelado.");
  return { ok: true, base: auditar({ ...base, pedidosSaida: base.pedidosSaida.map((x) => (x.id === pedidoId ? { ...x, situacao: "cancelado" } : x)) }, ctx, "pedido.cancelar", p.numero) };
}

export const PLACA = /^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/;
/** Romaneio: fecha a carga, dá saída no estoque e registra se saiu dentro do prazo. */
export function emitirRomaneio(base: Base, ctx: Contexto, d: { pedidoIds: Id[]; transportadora: string; placa: string; motorista: string; lacre?: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const campos: Record<string, string> = {};
  const transportadora = limpo(d.transportadora, 80);
  const motorista = limpo(d.motorista, 80);
  const placa = limpo(d.placa, 8).toUpperCase();
  if (transportadora.length < 2) campos.transportadora = "Informe a transportadora.";
  if (motorista.length < 2) campos.motorista = "Informe o motorista.";
  if (!PLACA.test(placa)) campos.placa = "Placa no formato ABC-1234 ou ABC1D23.";
  if (Object.keys(campos).length) return falha("Revise os campos destacados.", campos);
  const pedidos = [...new Set(d.pedidoIds)].map((id) => base.pedidosSaida.find((p) => p.id === id));
  if (!pedidos.length) return falha("Escolha pelo menos um pedido conferido.");
  if (pedidos.some((p) => !p || p.situacao !== "conferido")) return falha("Todos os pedidos precisam estar conferidos.");
  const { seq, numero } = proximoNumero(base, "rom", "ROM");
  let b: Base = { ...base, seq };
  const romId = ctx.novoId();
  for (const p of pedidos as PedidoSaida[])
    for (const l of p.separacao ?? []) {
      const res = registrarMovimento(b, ctx, { tipo: "saida", produtoId: l.produtoId, quantidade: l.quantidade, de: l.enderecoId, motivo: `Expedição ${p.numero} · ${numero}`, origem: { tipo: "expedicao", id: p.id, documento: numero } });
      if (!res.ok) return res;
      b = res.base;
    }
  const ids = new Set(pedidos.map((p) => p!.id));
  b = {
    ...b,
    pedidosSaida: b.pedidosSaida.map((p) => (ids.has(p.id) ? { ...p, situacao: "expedido" as const, romaneioId: romId, expedidoEm: ctx.agora } : p)),
    romaneios: [{ id: romId, numero, data: ctx.agora, transportadora, placa, motorista, lacre: limpo(d.lacre, 30) || undefined, pedidos: [...ids], usuario: ctx.usuario }, ...b.romaneios],
  };
  const atrasados = (pedidos as PedidoSaida[]).filter((p) => !noPrazo({ ...p, expedidoEm: ctx.agora }));
  for (const p of atrasados) {
    const res = registrarOcorrencia(b, ctx, { tipo: "atraso", descricao: `${p.numero} saiu depois do prazo (${p.prazo.replace("T", " ").slice(0, 16)}).`, ref: { tipo: "expedicao", id: p.id } });
    if (res.ok) b = res.base;
  }
  return { ok: true, base: auditar(b, ctx, "romaneio.emitir", `${numero} · ${ids.size} pedido(s)`), id: romId, aviso: atrasados.length ? `${atrasados.length} pedido(s) saiu(ram) depois do prazo: ocorrência registrada.` : undefined };
}
/** Prazo é hora local (sem fuso), como digitado; expedidoEm é ISO. */
export function noPrazo(p: PedidoSaida) {
  if (!p.expedidoEm) return false;
  return new Date(p.expedidoEm).getTime() <= new Date(p.prazo).getTime();
}

// ---------------------------------------------------------------- inventário
export function abrirInventario(base: Base, ctx: Contexto, enderecoIds: Id[]): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const ends = [...new Set(enderecoIds)].map((id) => enderecoPorId(base, id)).filter((e): e is Endereco => !!e && e.ativo);
  if (!ends.length) return falha("Escolha pelo menos um endereço.");
  if (base.inventarios.some((i) => i.situacao === "aberto")) return falha("Já existe um inventário aberto. Conclua-o antes.");
  const mapa = saldos(base);
  const linhas = ends.flatMap((e) => conteudoEndereco(base, e.id, mapa).map((c) => ({ produtoId: c.produtoId, enderecoId: e.id, sistema: c.quantidade })));
  const { seq, numero } = proximoNumero(base, "inv", "INV");
  const inv = { id: ctx.novoId(), numero, data: ctx.agora, enderecoIds: ends.map((e) => e.id), linhas, situacao: "aberto" as const, usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, seq, inventarios: [inv, ...base.inventarios] }, ctx, "inventario.abrir", `${numero} · ${ends.length} endereço(s)`), id: inv.id };
}
export function registrarContagemInventario(base: Base, ctx: Contexto, inventarioId: Id, contagens: { produtoId: Id; enderecoId: Id; contado: number }[]): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const inv = base.inventarios.find((i) => i.id === inventarioId);
  if (!inv || inv.situacao !== "aberto") return falha("Inventário não está aberto.");
  for (const c of contagens) if (!(Number.isFinite(c.contado) && c.contado >= 0)) return falha("Contagens precisam ser zero ou mais.");
  const linhas = inv.linhas.map((l) => {
    const c = contagens.find((x) => x.produtoId === l.produtoId && x.enderecoId === l.enderecoId);
    return c ? { ...l, contado: arred(c.contado) } : l;
  });
  return { ok: true, base: { ...base, inventarios: base.inventarios.map((i) => (i.id === inventarioId ? { ...i, linhas } : i)) } };
}
export function acuracidadeInventario(linhas: { sistema: number; contado?: number }[]) {
  const contadas = linhas.filter((l) => l.contado !== undefined);
  const corretas = contadas.filter((l) => l.contado === l.sistema).length;
  return { contados: contadas.length, corretos: corretas, percentual: contadas.length ? arred((corretas / contadas.length) * 100) : 0 };
}
/** Conclui: diferenças viram ajustes (exige aprovação quando há diferença). */
export function concluirInventario(base: Base, ctx: Contexto, inventarioId: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const inv = base.inventarios.find((i) => i.id === inventarioId);
  if (!inv || inv.situacao !== "aberto") return falha("Inventário não está aberto.");
  if (inv.linhas.some((l) => l.contado === undefined)) return falha("Conte todos os itens antes de concluir.");
  const dif = inv.linhas.filter((l) => l.contado !== l.sistema);
  if (dif.length && !ctx.podeAprovar) return falha(`Há diferenças. ${SEM_APROVACAO}`);
  let b = base;
  for (const l of dif) {
    // Ajusta pela diferença entre o contado e o saldo atual do endereço (pode ter mudado durante a contagem).
    const atual = saldoNoEndereco(b, l.produtoId, l.enderecoId);
    const delta = arred(l.contado! - atual);
    if (delta === 0) continue;
    const res = registrarMovimento(b, ctx, {
      tipo: delta > 0 ? "ajuste-mais" : "ajuste-menos",
      produtoId: l.produtoId,
      quantidade: Math.abs(delta),
      de: delta < 0 ? l.enderecoId : undefined,
      para: delta > 0 ? l.enderecoId : undefined,
      motivo: `Inventário ${inv.numero}: sistema ${l.sistema}, contado ${l.contado}`,
      origem: { tipo: "inventario", id: inv.id, documento: inv.numero },
    });
    if (!res.ok) return res;
    b = res.base;
  }
  const inventarios = b.inventarios.map((i) => (i.id === inventarioId ? { ...i, situacao: "concluido" as const, concluidoEm: ctx.agora, aprovadoPor: dif.length ? ctx.usuario : undefined } : i));
  const a = acuracidadeInventario(inv.linhas);
  return { ok: true, base: auditar({ ...b, inventarios }, ctx, "inventario.concluir", `${inv.numero}: acuracidade ${a.percentual}%`), aviso: `Inventário concluído. Acuracidade: ${String(a.percentual).replace(".", ",")}%.` };
}

// ---------------------------------------------------------------- checklists
export function registrarChecklist(base: Base, ctx: Contexto, d: { modelo: string; total: number; marcados: number[]; referencia: string; observacao: string }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const referencia = limpo(d.referencia, 60);
  if (referencia.length < 2) return falha("Informe a referência (nota, pedido, placa...).", { referencia: "Obrigatório." });
  const marcados = [...new Set(d.marcados.filter((i) => Number.isInteger(i) && i >= 0 && i < d.total))].sort((a, b) => a - b);
  const exec = { id: ctx.novoId(), modelo: limpo(d.modelo, 40), data: ctx.agora, referencia, marcados, observacao: limpo(d.observacao, 300), usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, checklists: [exec, ...base.checklists].slice(0, 500) }, ctx, "checklist.registrar", `${exec.modelo} · ${referencia}`), id: exec.id };
}
