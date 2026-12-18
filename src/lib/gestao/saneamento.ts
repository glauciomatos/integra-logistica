// Saneamento da Base vinda do navegador ou de um backup: aceita só o formato conhecido, com limites de tamanho.
import { sanearConteudo } from "./ferramentas";
import { BASE_VAZIA, type Base } from "./tipos";

type Obj = Record<string, unknown>;
const ehObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const txt = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max) : undefined);
/** Identificadores entram em atributos e links: só letras, números, hífen e sublinhado. */
const RE_ID = /^[A-Za-z0-9_-]{1,40}$/;
const idv = (v: unknown) => (typeof v === "string" && RE_ID.test(v) ? v : undefined);
const ids = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && RE_ID.test(x)).slice(0, max) : []);
const padrao = (v: unknown, re: RegExp, max: number) => {
  const s = txt(v, max);
  return s && re.test(s) ? s : undefined;
};
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e12 ? v : undefined);
const bool = (v: unknown) => v === true;
const data = (v: unknown) => {
  const s = txt(v, 40);
  return s && !Number.isNaN(Date.parse(s)) ? s : undefined;
};
const um = <T extends string>(v: unknown, ok: readonly T[]) => (ok.includes(v as T) ? (v as T) : undefined);
function lista<T>(v: unknown, f: (o: Obj) => T | undefined, max = 5000): T[] {
  if (!Array.isArray(v)) return [];
  const r: T[] = [];
  for (const x of v.slice(0, max)) {
    if (!ehObj(x)) continue;
    const y = f(x);
    if (y !== undefined) r.push(y);
  }
  return r;
}
const itens = (v: unknown) => lista(v, (o) => (idv(o.produtoId) && num(o.quantidade) !== undefined ? { produtoId: idv(o.produtoId)!, quantidade: num(o.quantidade)! } : undefined), 200);
function exige<T extends Obj>(o: T, campos: (keyof T)[]) {
  return campos.every((c) => o[c] !== undefined) ? o : undefined;
}

export function sanearBase(v: unknown): Base {
  if (!ehObj(v)) return structuredClone(BASE_VAZIA);
  const b: Base = {
    categorias: lista(v.categorias, (o) => exige({ id: idv(o.id), nome: txt(o.nome, 60), ativo: o.ativo !== false }, ["id", "nome"]) as Base["categorias"][number] | undefined),
    produtos: lista(v.produtos, (o) => {
      const perigoso = ehObj(o.perigoso) && txt(o.perigoso.onu, 4) ? { onu: txt(o.perigoso.onu, 4)!, classe: txt(o.perigoso.classe, 6) ?? "" } : undefined;
      return exige({ id: idv(o.id), codigo: padrao(o.codigo, /^[A-Z0-9][A-Z0-9._-]{0,29}$/, 30), descricao: txt(o.descricao, 120), categoriaId: idv(o.categoriaId), unidade: txt(o.unidade, 10), estoqueMinimo: num(o.estoqueMinimo) ?? 0, pesoKg: num(o.pesoKg), perigoso, ativo: o.ativo !== false, criadoEm: data(o.criadoEm) ?? new Date(0).toISOString() }, ["id", "codigo", "descricao", "categoriaId", "unidade"]) as Base["produtos"][number] | undefined;
    }),
    enderecos: lista(v.enderecos, (o) => exige({ id: idv(o.id), codigo: padrao(o.codigo, /^[A-Z0-9]{1,4}(-[A-Z0-9]{1,4}){3}$/, 20), rua: padrao(o.rua, /^[A-Z0-9]{1,4}$/, 4), predio: padrao(o.predio, /^[A-Z0-9]{1,4}$/, 4), nivel: padrao(o.nivel, /^[A-Z0-9]{1,4}$/, 4), posicao: padrao(o.posicao, /^[A-Z0-9]{1,4}$/, 4), ativo: o.ativo !== false }, ["id", "codigo", "rua", "predio", "nivel", "posicao"]) as Base["enderecos"][number] | undefined),
    movimentos: lista(
      v.movimentos,
      (o) => {
        const tipo = um(o.tipo, ["entrada", "saida", "transferencia", "ajuste-mais", "ajuste-menos"] as const);
        const q = num(o.quantidade);
        if (!tipo || q === undefined || q <= 0) return undefined;
        const de = txt(o.de, 40);
        const para = txt(o.para, 40);
        if ((tipo === "saida" || tipo === "ajuste-menos" || tipo === "transferencia") && !de) return undefined;
        if ((tipo === "entrada" || tipo === "ajuste-mais" || tipo === "transferencia") && !para) return undefined;
        const origem = ehObj(o.origem) ? { tipo: um(o.origem.tipo, ["manual", "recebimento", "expedicao", "inventario", "devolucao"] as const) ?? "manual", id: idv(o.origem.id), documento: txt(o.origem.documento, 40) } : { tipo: "manual" as const };
        return exige({ id: idv(o.id), numero: num(o.numero) ?? 0, data: data(o.data), tipo, produtoId: idv(o.produtoId), quantidade: q, de, para, motivo: txt(o.motivo, 200) ?? "", origem, usuario: txt(o.usuario, 60) ?? "" }, ["id", "data", "produtoId"]) as Base["movimentos"][number] | undefined;
      },
      100_000,
    ),
    fornecedores: lista(v.fornecedores, (o) => exige({ id: idv(o.id), nome: txt(o.nome, 80), cnpj: txt(o.cnpj, 20), contato: txt(o.contato, 80), ativo: o.ativo !== false }, ["id", "nome"]) as Base["fornecedores"][number] | undefined),
    pedidosCompra: lista(v.pedidosCompra, (o) => {
      const recebido: Record<string, number> = {};
      if (ehObj(o.recebido)) for (const [k, x] of Object.entries(o.recebido).slice(0, 200)) if (num(x) !== undefined && RE_ID.test(k)) recebido[k] = num(x)!;
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), fornecedorId: idv(o.fornecedorId), data: data(o.data), previsao: padrao(o.previsao, /^\d{4}-\d{2}-\d{2}$/, 10), itens: itens(o.itens), recebido, situacao: um(o.situacao, ["aberto", "parcial", "recebido", "cancelado"] as const), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "fornecedorId", "data", "situacao"]) as Base["pedidosCompra"][number] | undefined;
    }),
    recebimentos: lista(v.recebimentos, (o) => {
      const nf = ehObj(o.nf) ? { numero: txt(o.nf.numero, 20) ?? "", chave: padrao(o.nf.chave, /^\d{44}$/, 44), emissao: txt(o.nf.emissao, 10) } : undefined;
      const contagem = Array.isArray(o.contagem) ? lista(o.contagem, (c) => (idv(c.produtoId) && num(c.contado) !== undefined ? { produtoId: idv(c.produtoId)!, contado: num(c.contado)!, avariado: num(c.avariado) ?? 0 } : undefined), 200) : undefined;
      const divergencias = Array.isArray(o.divergencias)
        ? lista(o.divergencias, (d) => {
            const tipo = um(d.tipo, ["falta", "sobra", "avaria", "fora-da-nf", "nf-x-pedido"] as const);
            return tipo && idv(d.produtoId) ? { produtoId: idv(d.produtoId)!, tipo, esperado: num(d.esperado) ?? 0, encontrado: num(d.encontrado) ?? 0, quantidade: num(d.quantidade) ?? 0 } : undefined;
          }, 400)
        : undefined;
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), fornecedorId: idv(o.fornecedorId), pedidoId: idv(o.pedidoId), nf, itensNF: itens(o.itensNF), enderecoId: idv(o.enderecoId), contagem, divergencias, situacao: um(o.situacao, ["aguardando-conferencia", "conferido", "concluido"] as const), conferidoPor: txt(o.conferidoPor, 60), concluidoEm: data(o.concluidoEm), aprovadoPor: txt(o.aprovadoPor, 60), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "fornecedorId", "nf", "enderecoId", "situacao"]) as Base["recebimentos"][number] | undefined;
    }),
    pedidosSaida: lista(v.pedidosSaida, (o) => {
      const separacao = Array.isArray(o.separacao) ? lista(o.separacao, (l) => (idv(l.produtoId) && idv(l.enderecoId) && num(l.quantidade) !== undefined ? { produtoId: idv(l.produtoId)!, enderecoId: idv(l.enderecoId)!, quantidade: num(l.quantidade)! } : undefined), 400) : undefined;
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), cliente: txt(o.cliente, 80), data: data(o.data), prazo: padrao(o.prazo, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 16), itens: itens(o.itens), separacao, volumes: num(o.volumes), pesoKg: num(o.pesoKg), situacao: um(o.situacao, ["aberto", "separado", "conferido", "expedido", "cancelado"] as const), ruptura: bool(o.ruptura) || undefined, romaneioId: idv(o.romaneioId), expedidoEm: data(o.expedidoEm), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "cliente", "data", "prazo", "situacao"]) as Base["pedidosSaida"][number] | undefined;
    }),
    romaneios: lista(v.romaneios, (o) => exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), transportadora: txt(o.transportadora, 80), placa: padrao(o.placa, /^[A-Z0-9-]{1,8}$/, 8), motorista: txt(o.motorista, 80), lacre: txt(o.lacre, 30), pedidos: ids(o.pedidos, 200), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "transportadora", "placa", "motorista"]) as Base["romaneios"][number] | undefined),
    ocorrencias: lista(v.ocorrencias, (o) => {
      const ref = ehObj(o.ref) && idv(o.ref.id) ? { tipo: um(o.ref.tipo, ["recebimento", "expedicao", "estoque", "inventario", "entrega", "devolucao"] as const) ?? "estoque", id: idv(o.ref.id)! } : undefined;
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), tipo: um(o.tipo, ["avaria", "falta", "sobra", "divergencia-documental", "ruptura", "atraso", "extravio", "recusa", "devolucao", "outro"] as const), descricao: txt(o.descricao, 300), produtoId: idv(o.produtoId), ref, situacao: um(o.situacao, ["aberta", "resolvida"] as const), resolucao: txt(o.resolucao, 300), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "tipo", "descricao", "situacao"]) as Base["ocorrencias"][number] | undefined;
    }),
    inventarios: lista(v.inventarios, (o) => {
      const linhas = lista(o.linhas, (l) => (idv(l.produtoId) && idv(l.enderecoId) && num(l.sistema) !== undefined ? { produtoId: idv(l.produtoId)!, enderecoId: idv(l.enderecoId)!, sistema: num(l.sistema)!, contado: num(l.contado) } : undefined), 2000);
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), enderecoIds: ids(o.enderecoIds, 500), linhas, situacao: um(o.situacao, ["aberto", "concluido"] as const), concluidoEm: data(o.concluidoEm), aprovadoPor: txt(o.aprovadoPor, 60), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "situacao"]) as Base["inventarios"][number] | undefined;
    }),
    checklists: lista(v.checklists, (o) => exige({ id: idv(o.id), modelo: txt(o.modelo, 40), data: data(o.data), referencia: txt(o.referencia, 60), marcados: Array.isArray(o.marcados) ? o.marcados.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < 100) : [], observacao: txt(o.observacao, 300) ?? "", usuario: txt(o.usuario, 60) ?? "" }, ["id", "modelo", "data", "referencia"]) as Base["checklists"][number] | undefined, 500),
    transportadoras: lista(v.transportadoras, (o) => exige({ id: idv(o.id), nome: txt(o.nome, 80), cnpj: txt(o.cnpj, 18), contato: txt(o.contato, 80), modal: um(o.modal, ["rodoviario", "maritimo", "aereo", "outro"] as const) ?? "outro", propria: bool(o.propria), ativo: o.ativo !== false }, ["id", "nome"]) as Base["transportadoras"][number] | undefined, 500),
    veiculos: lista(v.veiculos, (o) => exige({ id: idv(o.id), identificacao: txt(o.identificacao, 20), tipo: txt(o.tipo, 40), capacidadeKg: num(o.capacidadeKg), transportadoraId: idv(o.transportadoraId), ativo: o.ativo !== false }, ["id", "identificacao", "tipo", "capacidadeKg", "transportadoraId"]) as Base["veiculos"][number] | undefined, 1000),
    entregas: lista(v.entregas, (o) => {
      const c = ehObj(o.custo) ? o.custo : {};
      const custo = { frete: num(c.frete) ?? 0, pedagio: num(c.pedagio) ?? 0, outros: num(c.outros) ?? 0 };
      return exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), romaneioId: idv(o.romaneioId), pedidos: ids(o.pedidos, 200), destino: txt(o.destino, 120), transportadoraId: idv(o.transportadoraId), veiculoId: idv(o.veiculoId), prazoEntrega: padrao(o.prazoEntrega, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 16), pesoKg: num(o.pesoKg), distanciaKm: num(o.distanciaKm), custo, situacao: um(o.situacao, ["em-transito", "entregue", "nao-entregue"] as const), entregueEm: data(o.entregueEm), completa: o.completa === undefined ? undefined : bool(o.completa), recebedor: txt(o.recebedor, 80), observacao: txt(o.observacao, 300), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "destino", "transportadoraId", "prazoEntrega", "situacao"]) as Base["entregas"][number] | undefined;
    }),
    devolucoes: lista(v.devolucoes, (o) => exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), entregaId: idv(o.entregaId), pedidoId: idv(o.pedidoId), cliente: txt(o.cliente, 80) ?? "", motivo: um(o.motivo, ["avaria", "erro-de-separacao", "recusa", "desistencia", "outro"] as const), itens: itens(o.itens), destino: um(o.destino, ["estoque", "avaria"] as const), enderecoId: idv(o.enderecoId), observacao: txt(o.observacao, 300), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "motivo", "destino"]) as Base["devolucoes"][number] | undefined),
    metas: lista(v.metas, (o) => exige({ indicador: um(o.indicador, ["otd-expedicao", "otd-entrega", "otif", "acuracidade", "ruptura", "ocupacao", "custo-por-entrega"] as const), alvo: num(o.alvo), tolerancia: num(o.tolerancia) ?? 0 }, ["indicador", "alvo"]) as Base["metas"][number] | undefined, 20),
    capacidade: ehObj(v.capacidade) ? { expedicoesDia: Math.max(0, Math.floor(num(v.capacidade.expedicoesDia) ?? 0)), recebimentosDia: Math.max(0, Math.floor(num(v.capacidade.recebimentosDia) ?? 0)), entregasDia: Math.max(0, Math.floor(num(v.capacidade.entregasDia) ?? 0)) } : undefined,
    acoes: lista(v.acoes, (o) => exige({ id: idv(o.id), numero: txt(o.numero, 20), data: data(o.data), oque: txt(o.oque, 160), porque: txt(o.porque, 200) ?? "", onde: txt(o.onde, 80) ?? "", quem: txt(o.quem, 80), quando: padrao(o.quando, /^\d{4}-\d{2}-\d{2}$/, 10), como: txt(o.como, 300) ?? "", quanto: num(o.quanto), situacao: um(o.situacao, ["a-fazer", "em-andamento", "concluida", "cancelada"] as const), ocorrenciaId: idv(o.ocorrenciaId), origem: txt(o.origem, 80), concluidaEm: data(o.concluidaEm), usuario: txt(o.usuario, 60) ?? "" }, ["id", "numero", "data", "oque", "quem", "quando", "situacao"]) as Base["acoes"][number] | undefined, 2000),
    analises: lista(v.analises, (o) => {
      const tipo = um(o.tipo, ["abc", "gut", "ishikawa", "pdca", "swot"] as const);
      const conteudo = tipo ? sanearConteudo(tipo, o.conteudo) : undefined;
      return exige({ id: idv(o.id), tipo, titulo: txt(o.titulo, 80), data: data(o.data), conteudo, usuario: txt(o.usuario, 60) ?? "" }, ["id", "tipo", "titulo", "data", "conteudo"]) as Base["analises"][number] | undefined;
    }, 300),
    auditoria: lista(v.auditoria, (o) => exige({ data: data(o.data), usuario: txt(o.usuario, 60) ?? "", acao: txt(o.acao, 60), detalhe: txt(o.detalhe, 300) ?? "" }, ["data", "acao"]) as Base["auditoria"][number] | undefined, 2000),
    seq: {},
    demo: bool(v.demo),
  };
  if (ehObj(v.seq)) for (const [k, x] of Object.entries(v.seq).slice(0, 20)) if (/^[a-z]{1,5}$/.test(k) && num(x) !== undefined && num(x)! >= 0) b.seq[k] = Math.floor(num(x)!);
  return b;
}
