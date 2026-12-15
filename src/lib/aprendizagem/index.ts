// Ambiente de aprendizagem (etapa 4): lições, glossário, exercícios, avaliações, estudos de caso, simulações e trilha.
export * from "./tipos";
export { LICOES, GLOSSARIO, licaoPorId } from "./licoes";
export { EXERCICIOS, AVALIACOES, corrigir, notaConjunto, respostaCerta, exerciciosPorId, avaliacaoPorId, type ConjuntoExercicios } from "./questoes";
export { CASOS, casoPorId } from "./casos";
export {
  TRILHA,
  SIMULACOES,
  CENARIOS_DOCA,
  PROGRESSO_VAZIO,
  MINIMO_EXERCICIOS,
  simulacaoPorId,
  etapaConcluida,
  tituloEtapa,
  progressoTrilha,
  percentualExercicios,
  registrarResultado,
  simularCorte,
  desafioCorteCumprido,
  temposDoca,
  type Progresso,
  type Resultado,
  type EntradaCorte,
  type CenarioDoca,
} from "./trilha";
