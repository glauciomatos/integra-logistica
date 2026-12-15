// Tipos do ambiente de aprendizagem (etapa 4). Conteúdo puro, sem banco, testado em tests/unit/aprendizagem.test.ts.

export type Material = "M1" | "M2" | "M3" | "M4";

export const MATERIAIS: Record<Material, string> = {
  M1: "Aula de introdução ao recebimento e à expedição",
  M2: "Aula 7 · Materiais e características",
  M3: "Aula 8 · Recebimento manual e automático",
  M4: "Estudo de caso · Materiais e recebimento",
};

export type AreaConteudo = "fundamentos" | "recebimento" | "expedicao" | "materiais" | "documentos" | "seguranca";

export const AREAS_CONTEUDO: Record<AreaConteudo, string> = {
  fundamentos: "Fundamentos",
  recebimento: "Recebimento",
  expedicao: "Expedição",
  materiais: "Materiais e produtos perigosos",
  documentos: "Documentos",
  seguranca: "Segurança",
};

export type Bloco =
  | { tipo: "texto"; titulo?: string; paragrafos: string[] }
  | { tipo: "lista"; titulo?: string; itens: string[]; numerada?: boolean }
  | { tipo: "tabela"; titulo?: string; colunas: string[]; linhas: string[][]; nota?: string }
  | { tipo: "destaque"; texto: string }
  | { tipo: "conta"; titulo: string; passos: string[]; conclusao: string };

export type Licao = {
  id: string;
  titulo: string;
  area: AreaConteudo;
  material: Material;
  minutos: number;
  resumo: string;
  blocos: Bloco[];
  pontosChave: string[];
  calculadoras?: string[];
  indicadores?: string[];
};

export type Termo = { termo: string; definicao: string; material: Material };

// ---------------------------------------------------------------- questões
export type Questao =
  | { id: string; tipo: "escolha"; enunciado: string; opcoes: string[]; correta: number; explicacao: string }
  | { id: string; tipo: "numero"; enunciado: string; resposta: number; tolerancia?: number; unidade?: string; explicacao: string }
  | { id: string; tipo: "classificar"; enunciado: string; categorias: string[]; itens: { texto: string; correta: number }[]; explicacao: string }
  | { id: string; tipo: "multipla"; enunciado: string; opcoes: { texto: string; correta: boolean }[]; explicacao: string };

/** escolha: índice; numero: texto digitado; classificar: índice por item (-1 = sem resposta); multipla: índices marcados. */
export type Resposta = number | string | number[];

export type Correcao = { nota: number; correta: boolean; respondida: boolean };

export type Avaliacao = { id: string; titulo: string; modulo: string; descricao: string; questoes: Questao[]; notaMinima: number };

export type ItemCaso = { secao: string; questao: Questao; pontos: number };

export type EstudoDeCaso = {
  id: string;
  titulo: string;
  segmento: string;
  material: Material;
  resumo: string;
  contexto: Bloco[];
  itens: ItemCaso[];
  notaMinima: number;
};

export type Simulacao = { id: string; titulo: string; resumo: string; material: Material };

export type EtapaTrilha =
  | { tipo: "licao"; id: string }
  | { tipo: "exercicios"; id: string }
  | { tipo: "avaliacao"; id: string }
  | { tipo: "caso"; id: string }
  | { tipo: "simulacao"; id: string };

export type ModuloTrilha = { id: string; titulo: string; objetivo: string; material: Material; etapas: EtapaTrilha[] };

export type Trilha = { id: string; titulo: string; nivel: string; descricao: string; modulos: ModuloTrilha[]; criterios: string[] };
