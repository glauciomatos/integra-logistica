// Converte e valida os valores digitados conforme a definição dos campos (mesma regra no navegador e no servidor).
import type { Calculadora, Campo, Valores, ValoresBrutos } from "./tipos";
import { lerHora, lerNumero } from "./numeros";

export function campoVisivel(campo: Campo, brutos: ValoresBrutos) {
  return !campo.mostrarSe || brutos[campo.mostrarSe.campo] === campo.mostrarSe.valor;
}

export function validarEntrada(calc: Calculadora, brutos: ValoresBrutos): { ok: true; valores: Valores } | { ok: false; erros: Record<string, string> } {
  const valores: Valores = {};
  const erros: Record<string, string> = {};
  for (const campo of calc.campos) {
    if (!campoVisivel(campo, brutos)) continue;
    const texto = (brutos[campo.id] ?? "").slice(0, 40);
    if (campo.tipo === "opcao") {
      if (!campo.opcoes?.some((o) => o.valor === texto)) erros[campo.id] = "Escolha uma opção.";
      else valores[campo.id] = texto;
      continue;
    }
    const n = campo.tipo === "hora" ? lerHora(texto) : lerNumero(texto);
    if (n === undefined) {
      if (!campo.opcional) erros[campo.id] = "Campo obrigatório.";
      continue;
    }
    if (n === null || !Number.isFinite(n)) {
      erros[campo.id] = campo.tipo === "hora" ? "Use o formato HH:MM, por exemplo 08:30." : "Digite um número, por exemplo 12,5.";
      continue;
    }
    if (campo.inteiro && !Number.isInteger(n)) erros[campo.id] = "Use um número inteiro.";
    else if (campo.minExclusivo !== undefined && !(n > campo.minExclusivo)) erros[campo.id] = `Deve ser maior que ${campo.minExclusivo}.`;
    else if (campo.min !== undefined && n < campo.min) erros[campo.id] = `Deve ser no mínimo ${campo.min}.`;
    else if (campo.max !== undefined && n > campo.max) erros[campo.id] = `Deve ser no máximo ${campo.max}.`;
    else valores[campo.id] = n;
  }
  return Object.keys(erros).length ? { ok: false, erros } : { ok: true, valores };
}

/** Valida e calcula numa única chamada. */
export function executar(calc: Calculadora, brutos: ValoresBrutos) {
  const v = validarEntrada(calc, brutos);
  if (!v.ok) return { ok: false as const, erros: v.erros };
  return calc.calcular(v.valores);
}
