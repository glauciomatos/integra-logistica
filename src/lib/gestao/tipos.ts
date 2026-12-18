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
export type OrigemMovimento = { tipo: "manual" | "recebimento" | "expedicao" | "inventario" | "devolucao"; id?: Id; documento?: string };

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

export type TipoOcorrencia = "avaria" | "falta" | "sobra" | "divergencia-documental" | "ruptura" | "atraso" | "extravio" | "recusa" | "devolucao" | "outro";
export type RefOcorrencia = "recebimento" | "expedicao" | "estoque" | "inventario" | "entrega" | "devolucao";
export type Ocorrencia = {
  id: Id;
  numero: string;
  data: string;
  tipo: TipoOcorrencia;
  descricao: string;
  produtoId?: Id;
  ref?: { tipo: RefOcorrencia; id: Id };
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

// ---------------------------------------------------------------- Fase 2: transportes, distribuição, planejamento, ferramentas de gestão
export type Modal = "rodoviario" | "maritimo" | "aereo" | "outro";
export type Transportadora = { id: Id; nome: string; cnpj?: string; contato?: string; modal: Modal; propria: boolean; ativo: boolean };
export type Veiculo = { id: Id; identificacao: string; tipo: string; capacidadeKg: number; transportadoraId: Id; ativo: boolean };
export type CustoEntrega = { frete: number; pedagio: number; outros: number };
/** Entrega: do momento em que a carga sai até a confirmação no destino (base do OTD/OTIF de entrega). */
export type Entrega = {
  id: Id;
  numero: string;
  data: string;
  romaneioId?: Id;
  pedidos: Id[];
  destino: string;
  transportadoraId: Id;
  veiculoId?: Id;
  /** Data e hora combinadas com o cliente (hora local, como digitada). */
  prazoEntrega: string;
  pesoKg?: number;
  distanciaKm?: number;
  custo: CustoEntrega;
  situacao: "em-transito" | "entregue" | "nao-entregue";
  entregueEm?: string;
  /** Entregue completo e sem avaria (o "in full" do OTIF). */
  completa?: boolean;
  recebedor?: string;
  observacao?: string;
  usuario: string;
};
export type DestinoDevolucao = "estoque" | "avaria";
export type Devolucao = {
  id: Id;
  numero: string;
  data: string;
  entregaId?: Id;
  pedidoId?: Id;
  cliente: string;
  motivo: "avaria" | "erro-de-separacao" | "recusa" | "desistencia" | "outro";
  itens: ItemQtd[];
  destino: DestinoDevolucao;
  enderecoId?: Id;
  observacao?: string;
  usuario: string;
};
export type IndicadorMeta = "otd-expedicao" | "otd-entrega" | "otif" | "acuracidade" | "ruptura" | "ocupacao" | "custo-por-entrega";
export type Meta = { indicador: IndicadorMeta; alvo: number; tolerancia: number };
/** Quanto a equipe consegue fazer por dia (informado pelo gestor). */
export type Capacidade = { expedicoesDia: number; recebimentosDia: number; entregasDia: number };
export type Acao = {
  id: Id;
  numero: string;
  data: string;
  oque: string;
  porque: string;
  onde: string;
  quem: string;
  quando: string;
  como: string;
  quanto?: number;
  situacao: "a-fazer" | "em-andamento" | "concluida" | "cancelada";
  ocorrenciaId?: Id;
  origem?: string;
  concluidaEm?: string;
  usuario: string;
};
export type TipoAnalise = "abc" | "ishikawa" | "pdca" | "swot" | "gut";
export type Analise = { id: Id; tipo: TipoAnalise; titulo: string; data: string; conteudo: Record<string, unknown>; usuario: string };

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
  transportadoras: Transportadora[];
  veiculos: Veiculo[];
  entregas: Entrega[];
  devolucoes: Devolucao[];
  metas: Meta[];
  capacidade?: Capacidade;
  acoes: Acao[];
  analises: Analise[];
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
  transportadoras: [],
  veiculos: [],
  entregas: [],
  devolucoes: [],
  metas: [],
  acoes: [],
  analises: [],
  auditoria: [],
  seq: {},
  demo: false,
};

/** Quem faz a operação, quando, e com que permissões. Injetado para as regras continuarem puras e testáveis. */
export type Contexto = { agora: string; usuario: string; novoId: () => Id; podeRegistrar: boolean; podeAprovar: boolean };

export type Resultado = { ok: true; base: Base; id?: Id; aviso?: string } | { ok: false; erro: string; campos?: Record<string, string>; /** Base com registros feitos mesmo na falha (ex.: ruptura). */ base?: Base };
