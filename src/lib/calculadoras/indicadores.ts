// Cálculos usados só pela biblioteca de indicadores (etapa 3). Os demais indicadores reaproveitam as calculadoras da etapa 2.
import type { Calculadora, LinhaResultado, Tom } from "./tipos";
import { REF } from "./fontes";
import { arredondar, formatarNumero } from "./numeros";

const n = (v: unknown) => v as number;
const opt = (v: unknown) => (v === undefined ? 0 : (v as number));
const campoMeta = { id: "meta", rotulo: "Meta (opcional)", unidade: "%", min: 0, max: 100, opcional: true } as const;

/** Compara um percentual "quanto maior, melhor" com a meta. */
function contraMeta(valor: number, meta: unknown, maiorMelhor = true): { tom: Tom; texto?: string } {
  if (meta === undefined) return { tom: "neutro" };
  const ok = maiorMelhor ? valor >= n(meta) : valor <= n(meta);
  return { tom: ok ? "ok" : "critico", texto: ok ? `Meta de ${formatarNumero(n(meta))}% atingida.` : `Fora da meta de ${formatarNumero(n(meta))}%.` };
}

export const otd: Calculadora = {
  slug: "otd",
  titulo: "OTD (entrega no prazo)",
  categoria: "operacoes",
  resumo: "Percentual de pedidos entregues dentro do prazo combinado.",
  campos: [
    { id: "entregues", rotulo: "Pedidos entregues no período", unidade: "pedidos", minExclusivo: 0, inteiro: true },
    { id: "noPrazo", rotulo: "Pedidos entregues no prazo", unidade: "pedidos", min: 0, inteiro: true, ajuda: "Na data (ou janela) combinada com o cliente." },
    campoMeta,
  ],
  formula: ["OTD = Pedidos entregues no prazo ÷ Pedidos entregues × 100"],
  premissas: ["O prazo é o combinado com o cliente (data ou janela), definido antes da entrega.", "Entrega antecipada fora da janela conta como fora do prazo se a empresa assim definir; registre a regra."],
  explicacao: "O OTD (On Time Delivery) mede a pontualidade. Não avalia se o pedido chegou completo: para isso use o OTIF.",
  exemplo: { descricao: "Mês com 800 pedidos entregues, 752 dentro do prazo; meta de 95%.", entrada: { entregues: "800", noPrazo: "752", meta: "95" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.bowersox, REF.ballou] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { entregues: "800", noPrazo: "752", meta: "95" }, esperado: { OTD: 94, "Pedidos atrasados": 48 } }],
  calcular: (v) => {
    if (n(v.noPrazo) > n(v.entregues)) return { ok: false, erros: { noPrazo: "Não pode ser maior que os pedidos entregues." } };
    const p = (n(v.noPrazo) / n(v.entregues)) * 100;
    const m = contraMeta(p, v.meta);
    return {
      ok: true,
      tom: m.tom,
      linhas: [
        { rotulo: "OTD", valor: arredondar(p, 2), unidade: "%", destaque: true },
        { rotulo: "Pedidos atrasados", valor: n(v.entregues) - n(v.noPrazo) },
      ],
      interpretacao: [`${formatarNumero(p, 1)}% dos pedidos chegaram no prazo.`, ...(m.texto ? [m.texto] : [])],
    };
  },
};

export const otif: Calculadora = {
  slug: "otif",
  titulo: "OTIF (no prazo e completo)",
  categoria: "operacoes",
  resumo: "Percentual de pedidos entregues no prazo e completos ao mesmo tempo.",
  campos: [
    { id: "entregues", rotulo: "Pedidos entregues no período", unidade: "pedidos", minExclusivo: 0, inteiro: true },
    { id: "perfeitos", rotulo: "Pedidos no prazo E completos", unidade: "pedidos", min: 0, inteiro: true, ajuda: "Conte só os pedidos que cumpriram as duas condições juntas." },
    { id: "noPrazo", rotulo: "Pedidos no prazo (opcional)", unidade: "pedidos", min: 0, inteiro: true, opcional: true, ajuda: "Mostra o OTD ao lado." },
    { id: "completos", rotulo: "Pedidos completos (opcional)", unidade: "pedidos", min: 0, inteiro: true, opcional: true, ajuda: "Mostra o percentual completo (in full) ao lado." },
    campoMeta,
  ],
  formula: ["OTIF = Pedidos entregues no prazo e completos ÷ Pedidos entregues × 100"],
  premissas: [
    "Completo = todos os itens e quantidades do pedido, sem avaria; no prazo = dentro da data ou janela combinada.",
    "O OTIF não é OTD × percentual completo: as duas falhas podem acontecer no mesmo pedido. Conte os pedidos que cumpriram as duas condições.",
  ],
  explicacao: "O OTIF (On Time In Full) mostra o pedido perfeito do ponto de vista do cliente: chegou na hora e com tudo. É mais exigente que o OTD e que o nível de serviço isolados.",
  exemplo: { descricao: "Mês com 800 pedidos entregues: 752 no prazo, 760 completos e 728 no prazo e completos; meta de 92%.", entrada: { entregues: "800", perfeitos: "728", noPrazo: "752", completos: "760", meta: "92" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.bowersox, REF.ballou] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { entregues: "800", perfeitos: "728", noPrazo: "752", completos: "760", meta: "92" }, esperado: { OTIF: 91, "OTD (no prazo)": 94, "Completos (in full)": 95, "Pedidos com falha": 72 } }],
  calcular: (v) => {
    const total = n(v.entregues);
    const erros: Record<string, string> = {};
    if (n(v.perfeitos) > total) erros.perfeitos = "Não pode ser maior que os pedidos entregues.";
    if (v.noPrazo !== undefined && n(v.noPrazo) > total) erros.noPrazo = "Não pode ser maior que os pedidos entregues.";
    if (v.completos !== undefined && n(v.completos) > total) erros.completos = "Não pode ser maior que os pedidos entregues.";
    if (!erros.perfeitos && v.noPrazo !== undefined && n(v.perfeitos) > n(v.noPrazo)) erros.perfeitos = "Não pode ser maior que os pedidos no prazo.";
    if (!erros.perfeitos && v.completos !== undefined && n(v.perfeitos) > n(v.completos)) erros.perfeitos = "Não pode ser maior que os pedidos completos.";
    if (Object.keys(erros).length) return { ok: false, erros };
    const p = (n(v.perfeitos) / total) * 100;
    const linhas: LinhaResultado[] = [
      { rotulo: "OTIF", valor: arredondar(p, 2), unidade: "%", destaque: true },
      { rotulo: "Pedidos com falha", valor: total - n(v.perfeitos) },
    ];
    const interpretacao = [`${formatarNumero(p, 1)}% dos pedidos foram perfeitos (no prazo e completos).`];
    if (v.noPrazo !== undefined) linhas.push({ rotulo: "OTD (no prazo)", valor: arredondar((n(v.noPrazo) / total) * 100, 2), unidade: "%" });
    if (v.completos !== undefined) linhas.push({ rotulo: "Completos (in full)", valor: arredondar((n(v.completos) / total) * 100, 2), unidade: "%" });
    if (v.noPrazo !== undefined && v.completos !== undefined) {
      const atraso = total - n(v.noPrazo);
      const incompleto = total - n(v.completos);
      interpretacao.push(atraso >= incompleto ? "O atraso derruba mais pedidos que a falta de itens: comece pela pontualidade." : "A falta de itens derruba mais pedidos que o atraso: comece pela disponibilidade e pela separação.");
    }
    const m = contraMeta(p, v.meta);
    if (m.texto) interpretacao.push(m.texto);
    return { ok: true, tom: m.tom, linhas, interpretacao };
  },
};

export const ruptura: Calculadora = {
  slug: "taxa-de-ruptura",
  titulo: "Taxa de ruptura",
  categoria: "estoques",
  resumo: "Percentual de itens sem estoque disponível quando deveriam ter.",
  campos: [
    { id: "ativos", rotulo: "Itens ativos verificados", unidade: "itens (SKU)", minExclusivo: 0, inteiro: true, ajuda: "Itens que deveriam estar disponíveis (exclui itens fora de linha)." },
    { id: "falta", rotulo: "Itens sem estoque disponível", unidade: "itens (SKU)", min: 0, inteiro: true },
    { id: "meta", rotulo: "Limite máximo (opcional)", unidade: "%", min: 0, max: 100, opcional: true },
  ],
  formula: ["Taxa de ruptura = Itens sem estoque disponível ÷ Itens ativos verificados × 100"],
  premissas: [
    "Medida por item (SKU) numa data ou num corte de verificação.",
    "Outra forma usada é por pedido ou linha não atendida por falta de estoque. Escolha uma e mantenha a mesma ao comparar períodos.",
  ],
  explicacao: "A ruptura mostra a falta de produto quando o cliente ou a operação precisam dele. Quanto menor, melhor. Costuma vir de ponto de pedido mal calculado, atraso do fornecedor ou saldo errado no sistema.",
  exemplo: { descricao: "Verificação de 1.250 itens ativos, 45 sem estoque; limite da empresa de 3%.", entrada: { ativos: "1250", falta: "45", meta: "3" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.bowersox] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { ativos: "1250", falta: "45", meta: "3" }, esperado: { "Taxa de ruptura": 3.6, "Disponibilidade": 96.4 } }],
  calcular: (v) => {
    if (n(v.falta) > n(v.ativos)) return { ok: false, erros: { falta: "Não pode ser maior que os itens verificados." } };
    const r = (n(v.falta) / n(v.ativos)) * 100;
    const m = contraMeta(r, v.meta, false);
    return {
      ok: true,
      tom: m.tom,
      linhas: [
        { rotulo: "Taxa de ruptura", valor: arredondar(r, 2), unidade: "%", destaque: true },
        { rotulo: "Disponibilidade", valor: arredondar(100 - r, 2), unidade: "%" },
      ],
      interpretacao: [
        `${formatarNumero(r, 1)}% dos itens estavam sem estoque.`,
        ...(m.texto ? [m.tom === "ok" ? `Dentro do limite de ${formatarNumero(n(v.meta))}%.` : `Acima do limite de ${formatarNumero(n(v.meta))}%: revise ponto de pedido, estoque de segurança e acuracidade dos itens em falta.`] : []),
      ],
    };
  },
};

export const custoLogistico: Calculadora = {
  slug: "custo-logistico",
  titulo: "Custo logístico",
  categoria: "transportes",
  resumo: "Soma dos custos logísticos e o peso deles sobre a receita.",
  campos: [
    { id: "transporte", rotulo: "Transporte", unidade: "R$", min: 0 },
    { id: "armazenagem", rotulo: "Armazenagem", unidade: "R$", min: 0, ajuda: "Aluguel, mão de obra, equipamentos e energia do armazém." },
    { id: "estoque", rotulo: "Custo de manter estoque", unidade: "R$", min: 0, ajuda: "Capital parado, seguro, perdas e obsolescência." },
    { id: "administrativo", rotulo: "Administração e processamento de pedidos", unidade: "R$", min: 0 },
    { id: "outros", rotulo: "Outros custos logísticos (opcional)", unidade: "R$", min: 0, opcional: true },
    { id: "receita", rotulo: "Receita líquida do período", unidade: "R$", minExclusivo: 0 },
    { id: "pedidos", rotulo: "Pedidos atendidos (opcional)", unidade: "pedidos", min: 0, inteiro: true, opcional: true },
    { id: "meta", rotulo: "Limite sobre a receita (opcional)", unidade: "%", min: 0, max: 100, opcional: true },
  ],
  formula: [
    "Custo logístico total = Transporte + Armazenagem + Manutenção de estoque + Administração + Outros",
    "Custo logístico sobre a receita = Custo total ÷ Receita líquida × 100",
    "Custo por pedido = Custo total ÷ Pedidos atendidos",
  ],
  premissas: ["Todos os valores do mesmo período.", "Cada empresa define o que entra em cada grupo; mantenha a mesma regra para comparar períodos."],
  explicacao: "Mostra quanto a logística consome da receita e qual grupo de custo pesa mais. Serve para priorizar ações e comparar períodos. Comparações com outras empresas só valem com a mesma composição de custos.",
  exemplo: { descricao: "Mês com R$ 120.000 de transporte, R$ 60.000 de armazenagem, R$ 45.000 de manutenção de estoque, R$ 25.000 de administração, receita de R$ 2.500.000 e 5.000 pedidos.", entrada: { transporte: "120000", armazenagem: "60000", estoque: "45000", administrativo: "25000", receita: "2500000", pedidos: "5000" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.bowersox] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { transporte: "120000", armazenagem: "60000", estoque: "45000", administrativo: "25000", receita: "2500000", pedidos: "5000" }, esperado: { "Custo logístico total": 250000, "Custo sobre a receita": 10, "Custo por pedido": 50, "Maior grupo": "Transporte" } }],
  calcular: (v) => {
    const grupos: [string, number][] = [
      ["Transporte", n(v.transporte)],
      ["Armazenagem", n(v.armazenagem)],
      ["Manutenção de estoque", n(v.estoque)],
      ["Administração", n(v.administrativo)],
      ["Outros", opt(v.outros)],
    ];
    const total = grupos.reduce((s, [, x]) => s + x, 0);
    if (total === 0) return { ok: false, erros: { transporte: "Informe pelo menos um custo maior que zero." } };
    const pct = (total / n(v.receita)) * 100;
    const maior = grupos.reduce((a, b) => (b[1] > a[1] ? b : a));
    const linhas: LinhaResultado[] = [
      { rotulo: "Custo logístico total", valor: arredondar(total, 2), unidade: "R$" },
      { rotulo: "Custo sobre a receita", valor: arredondar(pct, 2), unidade: "%", destaque: true },
      { rotulo: "Maior grupo", valor: maior[0] },
      { rotulo: "Peso do maior grupo", valor: arredondar((maior[1] / total) * 100, 1), unidade: "% do custo" },
    ];
    if (v.pedidos !== undefined && n(v.pedidos) > 0) linhas.push({ rotulo: "Custo por pedido", valor: arredondar(total / n(v.pedidos), 2), unidade: "R$" });
    const m = contraMeta(pct, v.meta, false);
    return {
      ok: true,
      tom: m.tom,
      linhas,
      interpretacao: [
        `A logística consumiu ${formatarNumero(pct, 1)}% da receita; o maior grupo é ${maior[0].toLowerCase()} (${formatarNumero((maior[1] / total) * 100, 1)}% do custo).`,
        ...(m.texto ? [m.tom === "ok" ? `Dentro do limite de ${formatarNumero(n(v.meta))}%.` : `Acima do limite de ${formatarNumero(n(v.meta))}%: comece pelo maior grupo de custo.`] : []),
      ],
    };
  },
};

export const CALC_INDICADORES = [otif, otd, ruptura, custoLogistico];
