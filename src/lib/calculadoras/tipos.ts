// Tipos das calculadoras. Tudo aqui é puro (sem banco, sem servidor), para rodar no navegador,
// funcionar offline e ser testado com Vitest.

export type CategoriaCalculadora = "estoques" | "armazenagem" | "operacoes" | "transportes" | "recebimento-expedicao";

export const CATEGORIAS: Record<CategoriaCalculadora, { titulo: string; descricao: string }> = {
  estoques: { titulo: "Estoques", descricao: "Giro, cobertura, estoque de segurança, ponto de pedido, lote econômico e acuracidade." },
  armazenagem: { titulo: "Armazenagem", descricao: "Ocupação e carga por posição." },
  "recebimento-expedicao": { titulo: "Recebimento e expedição", descricao: "Tempo de recebimento, conferência por peso e prazo de separação." },
  operacoes: { titulo: "Operações e serviço", descricao: "Produtividade, lead time e nível de serviço." },
  transportes: { titulo: "Transportes", descricao: "Custo de transporte e frete." },
};

export type Campo = {
  id: string;
  rotulo: string;
  unidade?: string;
  ajuda?: string;
  tipo?: "numero" | "hora" | "opcao";
  opcoes?: { valor: string; rotulo: string }[];
  min?: number; // inclusivo
  minExclusivo?: number;
  max?: number;
  inteiro?: boolean;
  opcional?: boolean;
  /** Mostra o campo só quando outro campo tem um valor. */
  mostrarSe?: { campo: string; valor: string };
};

export type ValoresBrutos = Record<string, string>;
export type Valores = Record<string, number | string | undefined>;

export type Tom = "neutro" | "ok" | "atencao" | "critico";

export type LinhaResultado = { rotulo: string; valor: number | string; unidade?: string; casas?: number; destaque?: boolean };

export type ResultadoCalculo =
  | { ok: true; linhas: LinhaResultado[]; interpretacao: string[]; tom: Tom; passos?: string[] }
  | { ok: false; erros: Record<string, string> };

export type Fonte =
  | { tipo: "material"; materiais: string[]; descricao: string }
  | { tipo: "complementar"; referencias: string[] };

export type CasoVerificacao = {
  descricao: string;
  entrada: ValoresBrutos;
  esperado: Record<string, number | string>; // rótulo da linha → valor esperado
  tolerancia?: number;
};

export type Calculadora = {
  slug: string;
  titulo: string;
  categoria: CategoriaCalculadora;
  resumo: string;
  campos: Campo[];
  formula: string[];
  premissas: string[];
  explicacao: string;
  exemplo: { descricao: string; entrada: ValoresBrutos; ficticio: boolean };
  fonte: Fonte;
  verificacao: CasoVerificacao[];
  calcular: (v: Valores) => ResultadoCalculo;
};
