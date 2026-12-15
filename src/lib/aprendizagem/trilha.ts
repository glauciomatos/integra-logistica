// Trilha, simulações e cálculo de progresso (puros).
import { lerHora } from "@/lib/calculadoras/numeros";
import { casoPorId } from "./casos";
import { licaoPorId } from "./licoes";
import { avaliacaoPorId, exerciciosPorId } from "./questoes";
import type { EtapaTrilha, Simulacao, Trilha } from "./tipos";

export const SIMULACOES: Simulacao[] = [
  { id: "sim-corte", titulo: "Separação até o corte do caminhão", resumo: "Ajuste equipe, ritmo, início e almoço e veja se os pedidos saem antes do corte.", material: "M1" },
  { id: "sim-doca", titulo: "Doca: manual ou automático?", resumo: "Decida o modo de recebimento para três cargas diferentes e compare os tempos.", material: "M3" },
];
export function simulacaoPorId(id: string) {
  return SIMULACOES.find((s) => s.id === id);
}

export const TRILHA: Trilha = {
  id: "recebimento-expedicao",
  titulo: "Recebimento e Expedição",
  nivel: "Básico",
  descricao: "Das duas portas do armazém ao estudo de caso: etapas, documentos, materiais perigosos, recebimento manual e automático, com cálculos e decisões.",
  criterios: [
    "Ler todas as lições.",
    "Acertar pelo menos 70% de cada lista de exercícios.",
    "Fazer as simulações.",
    "Tirar pelo menos 70 em cada avaliação de módulo.",
    "Tirar pelo menos 70 pontos nos dois estudos de caso.",
  ],
  modulos: [
    {
      id: "fundamentos",
      titulo: "1. Fundamentos: as duas portas",
      objetivo: "Entender as etapas do recebimento e da expedição e os documentos de cada uma.",
      material: "M1",
      etapas: [
        { tipo: "licao", id: "duas-portas" },
        { tipo: "licao", id: "etapas-recebimento" },
        { tipo: "licao", id: "etapas-expedicao" },
        { tipo: "licao", id: "documentos" },
        { tipo: "exercicios", id: "ex-fundamentos" },
        { tipo: "simulacao", id: "sim-corte" },
        { tipo: "avaliacao", id: "av-fundamentos" },
      ],
    },
    {
      id: "materiais",
      titulo: "2. Materiais e suas características",
      objetivo: "Identificar estado físico e risco dos materiais para receber, guardar e expedir com segurança.",
      material: "M2",
      etapas: [
        { tipo: "licao", id: "estados-e-risco" },
        { tipo: "licao", id: "produtos-perigosos" },
        { tipo: "licao", id: "peso-e-posicao" },
        { tipo: "exercicios", id: "ex-materiais" },
        { tipo: "avaliacao", id: "av-materiais" },
      ],
    },
    {
      id: "recebimento",
      titulo: "3. Recebimento manual e automático",
      objetivo: "Aplicar os procedimentos de recebimento, interpretando a documentação e seguindo as normas de segurança.",
      material: "M3",
      etapas: [
        { tipo: "licao", id: "manual-automatico" },
        { tipo: "licao", id: "documentos-fornecedor" },
        { tipo: "licao", id: "seguranca-doca" },
        { tipo: "exercicios", id: "ex-recebimento" },
        { tipo: "simulacao", id: "sim-doca" },
        { tipo: "avaliacao", id: "av-recebimento" },
      ],
    },
    {
      id: "caso",
      titulo: "4. Estudo de caso",
      objetivo: "Resolver uma situação completa de recebimento: documentos, conferência, contas, modo, segurança e decisão.",
      material: "M4",
      etapas: [
        { tipo: "caso", id: "caso-offshore" },
        { tipo: "caso", id: "caso-ecommerce" },
      ],
    },
  ],
};

// ---------------------------------------------------------------- progresso
export type Resultado = { melhor: number; tentativas: number; ultima: string };
export type Progresso = {
  lidas: string[];
  acertos: string[]; // ids de questões de exercício acertadas ao menos uma vez
  avaliacoes: Record<string, Resultado>;
  casos: Record<string, Resultado>;
  simulacoes: string[];
};
export const PROGRESSO_VAZIO: Progresso = { lidas: [], acertos: [], avaliacoes: {}, casos: {}, simulacoes: [] };

export const MINIMO_EXERCICIOS = 0.7;

export function percentualExercicios(id: string, p: Progresso) {
  const conj = exerciciosPorId(id);
  if (!conj) return 0;
  return conj.questoes.filter((q) => p.acertos.includes(q.id)).length / conj.questoes.length;
}

export function etapaConcluida(e: EtapaTrilha, p: Progresso): boolean {
  switch (e.tipo) {
    case "licao":
      return p.lidas.includes(e.id);
    case "exercicios":
      return percentualExercicios(e.id, p) >= MINIMO_EXERCICIOS - 1e-9;
    case "avaliacao":
      return (p.avaliacoes[e.id]?.melhor ?? 0) >= (avaliacaoPorId(e.id)?.notaMinima ?? 70);
    case "caso":
      return (p.casos[e.id]?.melhor ?? 0) >= (casoPorId(e.id)?.notaMinima ?? 70);
    case "simulacao":
      return p.simulacoes.includes(e.id);
  }
}

export function tituloEtapa(e: EtapaTrilha): string {
  switch (e.tipo) {
    case "licao":
      return licaoPorId(e.id)?.titulo ?? e.id;
    case "exercicios":
      return exerciciosPorId(e.id)?.titulo ?? e.id;
    case "avaliacao":
      return avaliacaoPorId(e.id)?.titulo ?? e.id;
    case "caso":
      return casoPorId(e.id)?.titulo ?? e.id;
    case "simulacao":
      return `Simulação · ${simulacaoPorId(e.id)?.titulo ?? e.id}`;
  }
}

export function progressoTrilha(p: Progresso, t: Trilha = TRILHA) {
  const etapas = t.modulos.flatMap((m) => m.etapas);
  const feitas = etapas.filter((e) => etapaConcluida(e, p)).length;
  const modulos = t.modulos.map((m) => {
    const f = m.etapas.filter((e) => etapaConcluida(e, p)).length;
    return { id: m.id, feitas: f, total: m.etapas.length, concluido: f === m.etapas.length };
  });
  const proxima = etapas.find((e) => !etapaConcluida(e, p));
  return { feitas, total: etapas.length, percentual: Math.round((feitas / etapas.length) * 100), modulos, proxima, concluida: feitas === etapas.length };
}

/** Registra uma tentativa guardando a melhor nota. */
export function registrarResultado(atual: Resultado | undefined, nota: number, quando: string): Resultado {
  return { melhor: Math.max(atual?.melhor ?? 0, nota), tentativas: (atual?.tentativas ?? 0) + 1, ultima: quando };
}

// ---------------------------------------------------------------- simulação: corte
export type EntradaCorte = { pedidos: number; pessoas: number; ritmoPessoa: number; inicio: string; pausa: number; corte: string };
export function simularCorte(e: EntradaCorte) {
  const inicio = lerHora(e.inicio);
  const corte = lerHora(e.corte);
  if (typeof inicio !== "number" || typeof corte !== "number" || e.pessoas <= 0 || e.ritmoPessoa <= 0 || e.pedidos <= 0) return null;
  const ritmoEquipe = e.pessoas * e.ritmoPessoa;
  const minutosTrabalho = (e.pedidos / ritmoEquipe) * 60;
  const fim = inicio + minutosTrabalho + e.pausa;
  const folga = corte - fim;
  return { ritmoEquipe, minutosTrabalho, fim, folga, inicio, corte };
}
/** Desafio: com almoço de pelo menos 1 h, terminar 1.200 pedidos com pelo menos 30 min de folga. */
export function desafioCorteCumprido(e: EntradaCorte) {
  const r = simularCorte(e);
  return !!r && e.pedidos >= 1200 && e.pausa >= 60 && r.folga >= 30;
}

// ---------------------------------------------------------------- simulação: doca
export type CenarioDoca = { id: string; descricao: string; volumes: number; perigosa: boolean; padronizada: boolean; correta: "manual" | "automatico"; explicacao: string };
export const CENARIOS_DOCA: CenarioDoca[] = [
  { id: "cilindros", descricao: "12 cilindros de gás (oxigênio e acetileno) numa base offshore.", volumes: 12, perigosa: true, padronizada: false, correta: "manual", explicacao: "Pouco volume e carga perigosa: inspeção visual de cada cilindro (capacete, vazamento). Manual leva 12 × 30 s = 6 min; uma esteira não compensa." },
  { id: "caixas", descricao: "600 caixas padronizadas, com código de barras, de vários vendedores num CD.", volumes: 600, perigosa: false, padronizada: true, correta: "automatico", explicacao: "Muito volume e caixa padrão: a esteira faz em 40 min o que o manual faria em 5 h. Etiqueta ilegível e avaria continuam com a pessoa." },
  { id: "mista", descricao: "68 volumes com tambores de diesel, cilindros, tinta e cimento, com avarias à vista.", volumes: 68, perigosa: true, padronizada: false, correta: "manual", explicacao: "Poucos volumes, carga perigosa e avarias que exigem olho humano: manual. A leitura da chave da NF-e pode ajudar a puxar os itens." },
];
export function temposDoca(volumes: number, segManual: number, segAuto: number) {
  const manual = (volumes * segManual) / 60;
  const auto = (volumes * segAuto) / 60;
  return { manual, auto, diferenca: manual - auto };
}

