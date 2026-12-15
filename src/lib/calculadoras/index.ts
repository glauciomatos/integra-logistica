// Registro das calculadoras e verificação ("Conferir os cálculos").
import type { Calculadora, CasoVerificacao, CategoriaCalculadora } from "./tipos";
import { executar } from "./validar";
import { acuracidade, cobertura, estoqueSeguranca, giro, lec, pontoPedido } from "./estoques";
import { cargaPosicao, ocupacao } from "./armazenagem";
import { conferenciaPeso, separacaoCorte, tempoRecebimento } from "./recebimento-expedicao";
import { leadTime, nivelServico, produtividade } from "./operacoes";
import { custoTransporte, frete } from "./transportes";
import { CALC_INDICADORES } from "./indicadores";

export * from "./tipos";
export { executar, validarEntrada, campoVisivel } from "./validar";
export * from "./numeros";

export const CALCULADORAS: Calculadora[] = [
  giro, cobertura, estoqueSeguranca, pontoPedido, lec, acuracidade,
  ocupacao, cargaPosicao,
  tempoRecebimento, conferenciaPeso, separacaoCorte,
  produtividade, leadTime, nivelServico,
  custoTransporte, frete,
];

/** Cálculos que aparecem só dentro da biblioteca de indicadores (etapa 3). */
export { CALC_INDICADORES };
export const TODAS_CALCULADORAS: Calculadora[] = [...CALCULADORAS, ...CALC_INDICADORES];

export function porSlug(slug: string) {
  return TODAS_CALCULADORAS.find((c) => c.slug === slug);
}

export function porCategoria(cat: CategoriaCalculadora) {
  return CALCULADORAS.filter((c) => c.categoria === cat);
}

export type ResultadoConferencia = { caso: string; ok: boolean; detalhes: { rotulo: string; esperado: number | string; obtido: number | string | undefined; ok: boolean }[] };

/** Roda um caso de verificação e compara linha a linha. */
export function conferirCaso(calc: Calculadora, caso: CasoVerificacao): ResultadoConferencia {
  const r = executar(calc, caso.entrada);
  const tol = caso.tolerancia ?? 0.005;
  const detalhes = Object.entries(caso.esperado).map(([rotulo, esperado]) => {
    const linha = r.ok ? r.linhas.find((l) => l.rotulo === rotulo) : undefined;
    const obtido = linha?.valor;
    const ok =
      obtido !== undefined &&
      (typeof esperado === "number" ? typeof obtido === "number" && Math.abs(obtido - esperado) <= Math.max(tol, Math.abs(esperado) * 1e-9) : obtido === esperado);
    return { rotulo, esperado, obtido, ok };
  });
  return { caso: caso.descricao, ok: r.ok && detalhes.every((d) => d.ok), detalhes };
}

export function conferir(calc: Calculadora) {
  return calc.verificacao.map((c) => conferirCaso(calc, c));
}
