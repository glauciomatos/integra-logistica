// Tipos da gestão logística (etapa 5). Regras puras, sem banco: o app HTML guarda a Base no navegador;
// a versão com servidor usará as mesmas regras sobre o PostgreSQL.

export type Id = string;

export type Categoria = { id: Id; nome: string; ativo: boolean };

export type Produto = {
  id: Id;
  codigo: string;
  descricao: string;
  categoriaId: Id;
  unidade: string;
  estoqueMinimo: number;
  pesoKg?: number;
  /** Número ONU e classe de risco, quando o produto é perigoso (material M2). */
  perigoso?: { onu: string; classe: string };
  ativo: boolean;
  criadoEm: string;
};

/** Endereço no formato rua-prédio-nível-posição (ex.: A-01-02-03). */
export type Endereco = { id: Id; codigo: string; rua: string; predio: string; nivel: string; posicao: string; ativo: boolean };

export type TipoMovimento = "entrada" | "saida" | "transferencia" | "ajuste-mais" | "ajuste-menos";
export type OrigemMovimento = { tipo: "manual" | "recebimento" | "expedicao" | "inventario"; id?: Id; documento?: string };

/** Movimentação de estoque: registro imutável. O saldo é sempre a soma do histórico. */
export type Movimento = {
  id: Id;
  numero: number;
  data: string;
  tipo: TipoMovimento;
  produtoId: Id;
  quantidade: number;
  de?: Id;
  para?: Id;
  motivo: string;
  origem: OrigemMovimento;
  usuario: string;
};

export type Fornecedor = { id: Id; nome: string; cnpj?: string; contato?: string; ativo: boolean };

export type ItemQtd = { produtoId: Id; quantidade: number };

export type PedidoCompra = {
  id: Id;
  numero: string;
  fornecedorId: Id;
  data: string;
  previsao?: string;
  itens: ItemQtd[];
  recebido: Record<Id, number>;
  situacao: "aberto" | "parcial" | "recebido" | "cancelado";
  usuario: string;
};

export type TipoDivergencia = "falta" | "sobra" | "avaria" | "fora-da-nf" | "nf-x-pedido";
export type Divergencia = { produtoId: Id; tipo: TipoDivergencia; esperado: number; encontrado: number; quantidade: number };

export type Contagem = { produtoId: Id; contado: number; avariado: number };

export type Recebimento = {
  id: Id;
  numero: string;
  data: string;
  fornecedorId: Id;
  pedidoId?: Id;
  nf: { numero: string; chave?: string; emissao?: string };
  itensNF: ItemQtd[];
  enderecoId: Id;
  contagem?: Contagem[];
  divergencias?: Divergencia[];
  situacao: "aguardando-conferencia" | "conferido" | "concluido";
  conferidoPor?: string;
  concluidoEm?: string;
  aprovadoPor?: string;
  usuario: string;
};

export type LinhaSeparacao = { produtoId: Id; enderecoId: Id; quantidade: number };

export type PedidoSaida = {
  id: Id;
  numero: string;
  cliente: string;
  data: string;
  /** Data e hora limite para sair (corte do caminhão ou janela do barco). */
  prazo: string;
  itens: ItemQtd[];
  separacao?: LinhaSeparacao[];
  volumes?: number;
  pesoKg?: number;
  situacao: "aberto" | "separado" | "conferido" | "expedido" | "cancelado";
  /** Houve falta de saldo ao tentar separar (base da taxa de ruptura). */
  ruptura?: boolean;
  romaneioId?: Id;
  expedidoEm?: string;
  usuario: string;
};

export type Romaneio = {
  id: Id;
  numero: string;
  data: string;
  transportadora: string;
  placa: string;
  motorista: string;
  lacre?: string;
  pedidos: Id[];
  usuario: string;
};

export type TipoOcorrencia = "avaria" | "falta" | "sobra" | "divergencia-documental" | "ruptura" | "atraso" | "outro";
export type Ocorrencia = {
  id: Id;
  numero: string;
  data: string;
  tipo: TipoOcorrencia;
  descricao: string;
  produtoId?: Id;
  ref?: { tipo: "recebimento" | "expedicao" | "estoque" | "inventario"; id: Id };
  situacao: "aberta" | "resolvida";
  resolucao?: string;
  usuario: string;
};

export type LinhaInventario = { produtoId: Id; enderecoId: Id; sistema: number; contado?: number };
export type Inventario = {
  id: Id;
  numero: string;
  data: string;
  enderecoIds: Id[];
  linhas: LinhaInventario[];
  situacao: "aberto" | "concluido";
  concluidoEm?: string;
  aprovadoPor?: string;
  usuario: string;
};

export type Auditoria = { data: string; usuario: string; acao: string; detalhe: string };

export type ChecklistExecucao = { id: Id; modelo: string; data: string; referencia: string; marcados: number[]; observacao: string; usuario: string };

export type Base = {
  categorias: Categoria[];
  produtos: Produto[];
  enderecos: Endereco[];
  movimentos: Movimento[];
  fornecedores: Fornecedor[];
  pedidosCompra: PedidoCompra[];
  recebimentos: Recebimento[];
  pedidosSaida: PedidoSaida[];
  romaneios: Romaneio[];
  ocorrencias: Ocorrencia[];
  inventarios: Inventario[];
  checklists: ChecklistExecucao[];
  auditoria: Auditoria[];
  seq: Record<string, number>;
  /** true quando a base foi criada com dados de demonstração (fictícios). */
  demo: boolean;
};

export const BASE_VAZIA: Base = {
  categorias: [],
  produtos: [],
  enderecos: [],
  movimentos: [],
  fornecedores: [],
  pedidosCompra: [],
  recebimentos: [],
  pedidosSaida: [],
  romaneios: [],
  ocorrencias: [],
  inventarios: [],
  checklists: [],
  auditoria: [],
  seq: {},
  demo: false,
};

/** Quem faz a operação, quando, e com que permissões. Injetado para as regras continuarem puras e testáveis. */
export type Contexto = { agora: string; usuario: string; novoId: () => Id; podeRegistrar: boolean; podeAprovar: boolean };

export type Resultado = { ok: true; base: Base; id?: Id; aviso?: string } | { ok: false; erro: string; campos?: Record<string, string>; /** Base com registros feitos mesmo na falha (ex.: ruptura). */ base?: Base };
