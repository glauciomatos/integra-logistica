// Ferramentas de gestão (fase 2): curva ABC, matriz GUT, Ishikawa, PDCA e SWOT. O 5W2H é o plano de ação
// do planejamento (planejamento.ts), para que as ações saiam das análises e fiquem acompanhadas num só lugar.
// Funções puras; o conteúdo de cada análise é saneado aqui, na gravação e na leitura de backups.
import { SEM_PERMISSAO, arred, auditar, falha, limpo } from "./regras";
import { noPeriodo, type Periodo } from "./relatorios";
import type { Analise, Base, Contexto, Id, Resultado, TipoAnalise } from "./tipos";

export const FONTES_FERRAMENTAS = {
  abc: ["DIAS, M. A. P. Administração de materiais: uma abordagem logística. São Paulo: Atlas.", "BALLOU, R. H. Gerenciamento da cadeia de suprimentos/logística empresarial. 5. ed. Porto Alegre: Bookman, 2006."],
  gut: ["KEPNER, C. H.; TREGOE, B. B. O administrador racional. São Paulo: Atlas, 1981."],
  ishikawa: ["ISHIKAWA, K. Controle de qualidade total: à maneira japonesa. Rio de Janeiro: Campus, 1993."],
  pdca: ["DEMING, W. E. Qualidade: a revolução da administração. Rio de Janeiro: Marques-Saraiva, 1990.", "CAMPOS, V. F. TQC: controle da qualidade total (no estilo japonês). Nova Lima: INDG."],
  swot: ["ANDREWS, K. R. The concept of corporate strategy. Homewood: Dow Jones-Irwin, 1971."],
  "5w2h": ["CAMPOS, V. F. TQC: controle da qualidade total (no estilo japonês). Nova Lima: INDG."],
} as const;

// ---------------------------------------------------------------- curva ABC
export type ItemABC = { nome: string; valor: number };
export type Cortes = { a: number; b: number };
export const CORTES_PADRAO: Cortes = { a: 80, b: 95 };
export type LinhaABC = ItemABC & { percentual: number; acumulado: number; classe: "A" | "B" | "C" };

/**
 * Ordena do maior para o menor valor e acumula o percentual. A classe vem do acumulado ANTES do item:
 * abaixo do corte A → A; abaixo do corte B → B; senão C. Assim o primeiro item é sempre A,
 * mesmo quando sozinho passa do corte (ex.: 90% do valor em um item).
 */
export function curvaABC(itens: ItemABC[], cortes: Cortes = CORTES_PADRAO): { ok: true; linhas: LinhaABC[]; total: number; classes: Record<"A" | "B" | "C", { itens: number; pctItens: number; pctValor: number }> } | { ok: false; erro: string } {
  if (!(cortes.a > 0 && cortes.b > cortes.a && cortes.b < 100)) return { ok: false, erro: "Os cortes precisam seguir 0 < A < B < 100." };
  const validos = itens.map((i) => ({ nome: limpo(i.nome, 80), valor: i.valor }));
  if (!validos.length) return { ok: false, erro: "Inclua pelo menos um item." };
  if (validos.length > 500) return { ok: false, erro: "No máximo 500 itens." };
  if (validos.some((i) => !i.nome)) return { ok: false, erro: "Há item sem nome." };
  if (validos.some((i) => !(Number.isFinite(i.valor) && i.valor >= 0))) return { ok: false, erro: "Os valores precisam ser zero ou mais." };
  const total = validos.reduce((s, i) => s + i.valor, 0);
  if (total <= 0) return { ok: false, erro: "A soma dos valores precisa ser maior que zero." };
  const ordenados = [...validos].sort((x, y) => y.valor - x.valor);
  let acum = 0;
  const linhas: LinhaABC[] = ordenados.map((i) => {
    const antes = acum;
    const pct = (i.valor / total) * 100;
    acum += pct;
    return { ...i, percentual: arred(pct), acumulado: arred(Math.min(acum, 100)), classe: antes < cortes.a - 1e-9 ? "A" : antes < cortes.b - 1e-9 ? "B" : "C" };
  });
  const classes = { A: { itens: 0, pctItens: 0, pctValor: 0 }, B: { itens: 0, pctItens: 0, pctValor: 0 }, C: { itens: 0, pctItens: 0, pctValor: 0 } };
  for (const l of linhas) {
    classes[l.classe].itens++;
    classes[l.classe].pctValor += (l.valor / total) * 100;
  }
  for (const c of ["A", "B", "C"] as const) {
    classes[c].pctItens = arred((classes[c].itens / linhas.length) * 100);
    classes[c].pctValor = arred(classes[c].pctValor);
  }
  return { ok: true, linhas, total: arred(total), classes };
}

/** Itens para a curva ABC a partir das saídas do estoque no período (em quantidade, pois o cadastro não tem preço). */
export function itensABCdoEstoque(base: Base, p: Periodo): ItemABC[] {
  const soma = new Map<Id, number>();
  for (const m of base.movimentos) if (m.tipo === "saida" && noPeriodo(m.data, p)) soma.set(m.produtoId, (soma.get(m.produtoId) ?? 0) + m.quantidade);
  return [...soma].map(([id, q]) => {
    const pr = base.produtos.find((x) => x.id === id);
    return { nome: pr ? `${pr.codigo} · ${pr.descricao}` : "Produto removido", valor: arred(q) };
  });
}

// ---------------------------------------------------------------- matriz GUT
export type ItemGUT = { problema: string; g: number; u: number; t: number };
const nota = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5;
/** Prioridade = Gravidade × Urgência × Tendência (notas de 1 a 5). Maior produto, maior prioridade. */
export function matrizGUT(itens: ItemGUT[]) {
  if (!itens.length) return { ok: false as const, erro: "Inclua pelo menos um problema." };
  for (const i of itens) {
    if (limpo(i.problema, 160).length < 3) return { ok: false as const, erro: "Descreva cada problema." };
    if (!nota(i.g) || !nota(i.u) || !nota(i.t)) return { ok: false as const, erro: `As notas de “${limpo(i.problema, 40)}” precisam ser inteiras de 1 a 5.` };
  }
  const linhas = itens.map((i) => ({ problema: limpo(i.problema, 160), g: i.g, u: i.u, t: i.t, prioridade: i.g * i.u * i.t })).sort((a, b) => b.prioridade - a.prioridade);
  return { ok: true as const, linhas: linhas.map((l, k) => ({ ...l, posicao: k + 1 })) };
}

// ---------------------------------------------------------------- Ishikawa, PDCA, SWOT
export const CATEGORIAS_6M = { metodo: "Método", maquina: "Máquina", material: "Material", maoDeObra: "Mão de obra", meioAmbiente: "Meio ambiente", medida: "Medida" } as const;
export type Categoria6M = keyof typeof CATEGORIAS_6M;
export const FASES_PDCA = { plan: "Planejar (P)", do: "Executar (D)", check: "Verificar (C)", act: "Agir (A)" } as const;
export const QUADRANTES_SWOT = { forcas: "Forças", fraquezas: "Fraquezas", oportunidades: "Oportunidades", ameacas: "Ameaças" } as const;
export const NOMES_ANALISE: Record<TipoAnalise, string> = { abc: "Curva ABC", gut: "Matriz GUT", ishikawa: "Diagrama de Ishikawa", pdca: "Ciclo PDCA", swot: "Análise SWOT" };

const lista = (v: unknown, max: number, tam: number) => (Array.isArray(v) ? v.map((x) => limpo(x, tam)).filter(Boolean).slice(0, max) : []);
/** Mantém só os campos conhecidos de cada tipo, com limites. Devolve undefined se o conteúdo não serve. */
export function sanearConteudo(tipo: TipoAnalise, c: unknown): Record<string, unknown> | undefined {
  if (!c || typeof c !== "object" || Array.isArray(c)) return undefined;
  const o = c as Record<string, unknown>;
  switch (tipo) {
    case "abc": {
      const itens = Array.isArray(o.itens) ? o.itens.slice(0, 500).flatMap((i) => (i && typeof i === "object" && typeof (i as ItemABC).valor === "number" && Number.isFinite((i as ItemABC).valor) && limpo((i as ItemABC).nome, 80) ? [{ nome: limpo((i as ItemABC).nome, 80), valor: (i as ItemABC).valor }] : [])) : [];
      const a = typeof o.a === "number" ? o.a : CORTES_PADRAO.a;
      const b = typeof o.b === "number" ? o.b : CORTES_PADRAO.b;
      return itens.length ? { itens, a, b, base: limpo(o.base, 40) } : undefined;
    }
    case "gut": {
      const itens = Array.isArray(o.itens) ? o.itens.slice(0, 100).flatMap((i) => (i && typeof i === "object" && nota((i as ItemGUT).g) && nota((i as ItemGUT).u) && nota((i as ItemGUT).t) && limpo((i as ItemGUT).problema, 160) ? [{ problema: limpo((i as ItemGUT).problema, 160), g: (i as ItemGUT).g, u: (i as ItemGUT).u, t: (i as ItemGUT).t }] : [])) : [];
      return itens.length ? { itens } : undefined;
    }
    case "ishikawa": {
      const problema = limpo(o.problema, 160);
      const causas = Object.fromEntries((Object.keys(CATEGORIAS_6M) as Categoria6M[]).map((k) => [k, lista((o.causas as Record<string, unknown> | undefined)?.[k], 12, 120)]));
      return problema ? { problema, causas, causaRaiz: limpo(o.causaRaiz, 200) } : undefined;
    }
    case "pdca": {
      const problema = limpo(o.problema, 160);
      const fase = (Object.keys(FASES_PDCA) as string[]).includes(o.fase as string) ? o.fase : "plan";
      return problema ? { problema, fase, ...Object.fromEntries(Object.keys(FASES_PDCA).map((k) => [k, limpo(o[k], 600)])) } : undefined;
    }
    case "swot": {
      const q = Object.fromEntries(Object.keys(QUADRANTES_SWOT).map((k) => [k, lista(o[k], 15, 160)]));
      return Object.values(q).some((x) => x.length) ? { ...q, objetivo: limpo(o.objetivo, 160) } : undefined;
    }
  }
}

export function salvarAnalise(base: Base, ctx: Contexto, d: { id?: Id; tipo: TipoAnalise; titulo: string; conteudo: unknown }): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  if (!(d.tipo in NOMES_ANALISE)) return falha("Tipo de análise inválido.");
  const titulo = limpo(d.titulo, 80);
  if (titulo.length < 3) return falha("Dê um título para a análise.", { titulo: "Pelo menos 3 letras." });
  const conteudo = sanearConteudo(d.tipo, d.conteudo);
  if (!conteudo) return falha("Preencha a análise antes de salvar.");
  if (d.tipo === "abc") {
    const r = curvaABC(conteudo.itens as ItemABC[], { a: conteudo.a as number, b: conteudo.b as number });
    if (!r.ok) return falha(r.erro);
  }
  if (d.tipo === "gut") {
    const r = matrizGUT(conteudo.itens as ItemGUT[]);
    if (!r.ok) return falha(r.erro);
  }
  if (d.id) {
    const a = base.analises.find((x) => x.id === d.id);
    if (!a || a.tipo !== d.tipo) return falha("Análise não encontrada.");
    return { ok: true, base: auditar({ ...base, analises: base.analises.map((x) => (x.id === d.id ? { ...x, titulo, conteudo, data: ctx.agora } : x)) }, ctx, "analise.editar", `${NOMES_ANALISE[d.tipo]} · ${titulo}`), id: d.id };
  }
  const a: Analise = { id: ctx.novoId(), tipo: d.tipo, titulo, data: ctx.agora, conteudo, usuario: ctx.usuario };
  return { ok: true, base: auditar({ ...base, analises: [a, ...base.analises].slice(0, 300) }, ctx, "analise.criar", `${NOMES_ANALISE[d.tipo]} · ${titulo}`), id: a.id };
}
/** Análises são documentos de trabalho (não histórico operacional): podem ser excluídas, e a exclusão fica auditada. */
export function excluirAnalise(base: Base, ctx: Contexto, id: Id): Resultado {
  if (!ctx.podeRegistrar) return falha(SEM_PERMISSAO);
  const a = base.analises.find((x) => x.id === id);
  if (!a) return falha("Análise não encontrada.");
  return { ok: true, base: auditar({ ...base, analises: base.analises.filter((x) => x.id !== id) }, ctx, "analise.excluir", `${NOMES_ANALISE[a.tipo]} · ${a.titulo}`) };
}
