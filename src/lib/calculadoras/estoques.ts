import type { Calculadora } from "./tipos";
import { REF } from "./fontes";
import { arredondar, formatarNumero, normalInversa } from "./numeros";

const n = (v: unknown) => v as number;

export const giro: Calculadora = {
  slug: "giro-de-estoque",
  titulo: "Giro de estoque",
  categoria: "estoques",
  resumo: "Quantas vezes o estoque foi renovado no período.",
  campos: [
    { id: "saidas", rotulo: "Saídas no período (custo ou quantidade)", unidade: "R$ ou un.", min: 0, ajuda: "Custo das mercadorias vendidas ou quantidade que saiu no período." },
    { id: "inicial", rotulo: "Estoque no início do período", unidade: "R$ ou un.", min: 0 },
    { id: "final", rotulo: "Estoque no fim do período", unidade: "R$ ou un.", min: 0 },
    { id: "dias", rotulo: "Duração do período", unidade: "dias", minExclusivo: 0 },
  ],
  formula: ["Estoque médio = (Estoque inicial + Estoque final) ÷ 2", "Giro = Saídas no período ÷ Estoque médio", "Dias por giro = Dias do período ÷ Giro"],
  premissas: [
    "Saídas e estoques na mesma base: os dois em custo (R$) ou os dois em quantidade.",
    "O estoque médio pela média simples do início e do fim só é bom se o estoque varia de forma regular. Com muita oscilação, use a média de vários fechamentos.",
  ],
  explicacao: "O giro mostra quantas vezes o estoque médio foi vendido ou consumido e reposto no período. Giro alto indica estoque enxuto; giro baixo indica capital parado. Compare sempre com o mesmo período e o mesmo tipo de produto.",
  exemplo: { descricao: "Distribuidora com R$ 1.200.000 de custo das vendas no ano, estoque de R$ 180.000 em janeiro e R$ 220.000 em dezembro.", entrada: { saidas: "1.200.000", inicial: "180.000", final: "220.000", dias: "360" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.dias] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { saidas: "1200000", inicial: "180000", final: "220000", dias: "360" }, esperado: { "Estoque médio": 200000, Giro: 6, "Dias por giro": 60 } }],
  calcular: (v) => {
    const medio = (n(v.inicial) + n(v.final)) / 2;
    if (medio === 0) return { ok: false, erros: { final: "O estoque médio não pode ser zero." } };
    const g = n(v.saidas) / medio;
    const dias = g > 0 ? n(v.dias) / g : Infinity;
    return {
      ok: true,
      tom: "neutro",
      linhas: [
        { rotulo: "Estoque médio", valor: arredondar(medio, 2) },
        { rotulo: "Giro", valor: arredondar(g, 2), unidade: "vezes no período", destaque: true },
        { rotulo: "Dias por giro", valor: Number.isFinite(dias) ? arredondar(dias, 1) : "sem saídas", unidade: Number.isFinite(dias) ? "dias" : undefined },
      ],
      interpretacao: [
        g > 0
          ? `O estoque médio foi renovado ${formatarNumero(g)} vezes: em média, cada unidade ficou ${formatarNumero(dias, 1)} dias parada.`
          : "Não houve saídas: o estoque não girou no período.",
      ],
    };
  },
};

export const cobertura: Calculadora = {
  slug: "cobertura-de-estoque",
  titulo: "Cobertura de estoque",
  categoria: "estoques",
  resumo: "Por quantos dias o estoque atual atende a demanda.",
  campos: [
    { id: "estoque", rotulo: "Estoque disponível", unidade: "un.", min: 0 },
    { id: "demanda", rotulo: "Demanda média", unidade: "un. por dia", minExclusivo: 0, ajuda: "Consumo ou vendas médias por dia." },
    { id: "alvo", rotulo: "Cobertura desejada (opcional)", unidade: "dias", min: 0, opcional: true },
  ],
  formula: ["Cobertura = Estoque disponível ÷ Demanda média diária"],
  premissas: ["A demanda continua igual à média informada.", "Estoque disponível = físico menos o que já está reservado ou bloqueado."],
  explicacao: "A cobertura diz por quantos dias o estoque dura se o consumo seguir a média. Serve para decidir quando repor e para comparar com o lead time do fornecedor: cobertura menor que o lead time indica risco de ruptura.",
  exemplo: { descricao: "Item com 1.500 unidades e venda média de 60 por dia; a meta da empresa é 30 dias.", entrada: { estoque: "1500", demanda: "60", alvo: "30" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.dias] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { estoque: "1500", demanda: "60", alvo: "30" }, esperado: { Cobertura: 25, "Diferença para a meta": -5 } }],
  calcular: (v) => {
    const c = n(v.estoque) / n(v.demanda);
    const linhas: { rotulo: string; valor: number; unidade?: string; destaque?: boolean }[] = [{ rotulo: "Cobertura", valor: arredondar(c, 1), unidade: "dias", destaque: true }];
    const interpretacao = [`O estoque atende cerca de ${formatarNumero(c, 1)} dias de demanda.`];
    let tom: "neutro" | "ok" | "atencao" = "neutro";
    if (v.alvo !== undefined) {
      const dif = c - n(v.alvo);
      linhas.push({ rotulo: "Diferença para a meta", valor: arredondar(dif, 1), unidade: "dias" });
      tom = dif >= 0 ? "ok" : "atencao";
      interpretacao.push(dif >= 0 ? `Está ${formatarNumero(dif, 1)} dias acima da meta.` : `Faltam ${formatarNumero(-dif, 1)} dias para atingir a meta: avalie antecipar a reposição.`);
    }
    return { ok: true, tom, linhas, interpretacao };
  },
};

export const estoqueSeguranca: Calculadora = {
  slug: "estoque-de-seguranca",
  titulo: "Estoque de segurança",
  categoria: "estoques",
  resumo: "Reserva para absorver variações da demanda e do prazo de entrega.",
  campos: [
    { id: "nivel", rotulo: "Nível de serviço desejado", unidade: "%", minExclusivo: 50, max: 99.99, ajuda: "Probabilidade de não faltar durante a reposição. Ex.: 95." },
    { id: "desvio", rotulo: "Desvio-padrão da demanda diária", unidade: "un. por dia", min: 0 },
    { id: "leadtime", rotulo: "Lead time médio", unidade: "dias", minExclusivo: 0 },
    { id: "variavel", rotulo: "O lead time também varia?", tipo: "opcao", opcoes: [{ valor: "nao", rotulo: "Não, é estável" }, { valor: "sim", rotulo: "Sim, varia" }] },
    { id: "demanda", rotulo: "Demanda média diária", unidade: "un. por dia", min: 0, mostrarSe: { campo: "variavel", valor: "sim" } },
    { id: "desvioLt", rotulo: "Desvio-padrão do lead time", unidade: "dias", min: 0, mostrarSe: { campo: "variavel", valor: "sim" } },
  ],
  formula: [
    "z = valor da distribuição normal para o nível de serviço (ex.: 95% → 1,645)",
    "Lead time estável: ES = z × σd × √LT",
    "Lead time variável: ES = z × √(LT × σd² + d² × σLT²)",
  ],
  premissas: [
    "Demanda diária com distribuição aproximadamente normal e dias independentes entre si.",
    "σd, d e LT na mesma unidade de tempo (aqui, dias).",
    "O nível de serviço aqui é a probabilidade de não faltar no ciclo de reposição (não é o percentual da quantidade atendida).",
  ],
  explicacao: "O estoque de segurança protege contra a incerteza: dias com venda acima da média ou entregas atrasadas. Quanto maior o nível de serviço, maior o z e maior a reserva; o custo de subir de 95% para 99% costuma ser alto.",
  exemplo: { descricao: "Item com desvio de 20 un./dia, lead time de 9 dias e meta de 95% de nível de serviço.", entrada: { nivel: "95", desvio: "20", leadtime: "9", variavel: "nao" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.bowersox] },
  verificacao: [
    { descricao: "Lead time estável, 95%", entrada: { nivel: "95", desvio: "20", leadtime: "9", variavel: "nao" }, esperado: { "Fator z": 1.645, "Estoque de segurança": 99 }, tolerancia: 0.01 },
    { descricao: "Lead time variável, 95%", entrada: { nivel: "95", desvio: "20", leadtime: "9", variavel: "sim", demanda: "100", desvioLt: "2" }, esperado: { "Estoque de segurança": 344 }, tolerancia: 0.01 },
  ],
  calcular: (v) => {
    const z = normalInversa(n(v.nivel) / 100);
    const variavel = v.variavel === "sim";
    const bruto = variavel
      ? z * Math.sqrt(n(v.leadtime) * n(v.desvio) ** 2 + n(v.demanda) ** 2 * n(v.desvioLt) ** 2)
      : z * n(v.desvio) * Math.sqrt(n(v.leadtime));
    const es = Math.ceil(bruto - 1e-9);
    return {
      ok: true,
      tom: "neutro",
      linhas: [
        { rotulo: "Fator z", valor: arredondar(z, 3) },
        { rotulo: "Estoque de segurança (calculado)", valor: arredondar(bruto, 2), unidade: "un." },
        { rotulo: "Estoque de segurança", valor: es, unidade: "un. (arredondado para cima)", destaque: true },
      ],
      interpretacao: [
        `Com ${formatarNumero(n(v.nivel))}% de nível de serviço (z = ${formatarNumero(z, 3)}), mantenha ${es} unidades de reserva.`,
        variavel ? "A variação do lead time foi considerada, o que aumenta a reserva." : "Se o fornecedor atrasa com frequência, marque que o lead time varia.",
      ],
    };
  },
};

export const pontoPedido: Calculadora = {
  slug: "ponto-de-pedido",
  titulo: "Ponto de pedido",
  categoria: "estoques",
  resumo: "Nível de estoque em que se deve emitir um novo pedido.",
  campos: [
    { id: "demanda", rotulo: "Demanda média diária", unidade: "un. por dia", min: 0 },
    { id: "leadtime", rotulo: "Lead time de reposição", unidade: "dias", minExclusivo: 0 },
    { id: "seguranca", rotulo: "Estoque de segurança", unidade: "un.", min: 0, ajuda: "Use a calculadora de estoque de segurança, se precisar." },
    { id: "atual", rotulo: "Estoque atual (opcional)", unidade: "un.", min: 0, opcional: true },
  ],
  formula: ["PP = Demanda média diária × Lead time + Estoque de segurança"],
  premissas: ["Revisão contínua: o estoque é acompanhado a cada movimentação.", "Estoque atual considera o que já foi pedido e ainda não chegou (posição de estoque)."],
  explicacao: "Quando a posição de estoque chega ao ponto de pedido, faz-se o pedido. O consumo durante o lead time é atendido pelo estoque que restou, e o estoque de segurança cobre as variações.",
  exemplo: { descricao: "Demanda de 100 un./dia, lead time de 9 dias e estoque de segurança de 99 un.; hoje há 950 un.", entrada: { demanda: "100", leadtime: "9", seguranca: "99", atual: "950" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.dias] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { demanda: "100", leadtime: "9", seguranca: "99", atual: "950" }, esperado: { "Ponto de pedido": 999 } }],
  calcular: (v) => {
    const pp = n(v.demanda) * n(v.leadtime) + n(v.seguranca);
    const linhas: { rotulo: string; valor: number; unidade?: string; destaque?: boolean }[] = [
      { rotulo: "Consumo durante o lead time", valor: arredondar(n(v.demanda) * n(v.leadtime), 2), unidade: "un." },
      { rotulo: "Ponto de pedido", valor: arredondar(pp, 2), unidade: "un.", destaque: true },
    ];
    const interpretacao = [`Emita o pedido quando a posição de estoque chegar a ${formatarNumero(pp)} unidades.`];
    let tom: "neutro" | "ok" | "atencao" = "neutro";
    if (v.atual !== undefined) {
      const pedir = n(v.atual) <= pp;
      tom = pedir ? "atencao" : "ok";
      interpretacao.push(pedir ? "O estoque atual já está no ponto de pedido ou abaixo: faça o pedido agora." : `Ainda há ${formatarNumero(n(v.atual) - pp)} unidades até o ponto de pedido.`);
    }
    return { ok: true, tom, linhas, interpretacao };
  },
};

export const lec: Calculadora = {
  slug: "lote-economico",
  titulo: "Lote econômico de compra",
  categoria: "estoques",
  resumo: "Quantidade por pedido que minimiza custo de pedir mais custo de manter.",
  campos: [
    { id: "demanda", rotulo: "Demanda anual", unidade: "un. por ano", minExclusivo: 0 },
    { id: "custoPedido", rotulo: "Custo de cada pedido", unidade: "R$ por pedido", minExclusivo: 0, ajuda: "Custo administrativo, de recebimento e conferência de um pedido." },
    { id: "custoUnitario", rotulo: "Custo unitário do item", unidade: "R$ por un.", minExclusivo: 0 },
    { id: "taxa", rotulo: "Taxa anual de manutenção do estoque", unidade: "% ao ano", minExclusivo: 0, max: 200, ajuda: "Capital, armazenagem, seguro e perdas, em % do valor do item." },
  ],
  formula: ["H = Custo unitário × Taxa de manutenção", "LEC = √(2 × D × S ÷ H)", "Custo total anual = (D ÷ LEC) × S + (LEC ÷ 2) × H"],
  premissas: ["Demanda constante e conhecida.", "Sem desconto por quantidade e reposição de uma só vez.", "Custo de pedir e de manter constantes."],
  explicacao: "Pedir pouco de cada vez gera muitos pedidos (custo de pedir alto); pedir muito gera estoque parado (custo de manter alto). O lote econômico é o ponto em que os dois custos se igualam e a soma é mínima.",
  exemplo: { descricao: "Item com demanda de 12.000 un./ano, R$ 150 por pedido, custo de R$ 20/un. e taxa de manutenção de 25% ao ano.", entrada: { demanda: "12000", custoPedido: "150", custoUnitario: "20", taxa: "25" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.harris, REF.ballou] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { demanda: "12000", custoPedido: "150", custoUnitario: "20", taxa: "25" }, esperado: { "Lote econômico": 849, "Pedidos por ano": 14.14, "Custo total anual de pedir e manter": 4242.64 }, tolerancia: 0.01 }],
  calcular: (v) => {
    const h = n(v.custoUnitario) * (n(v.taxa) / 100);
    const q = Math.sqrt((2 * n(v.demanda) * n(v.custoPedido)) / h);
    const pedidos = n(v.demanda) / q;
    const total = pedidos * n(v.custoPedido) + (q / 2) * h;
    return {
      ok: true,
      tom: "neutro",
      linhas: [
        { rotulo: "Custo de manter por unidade", valor: arredondar(h, 2), unidade: "R$ por un. por ano" },
        { rotulo: "Lote econômico", valor: Math.round(q), unidade: "un. por pedido", destaque: true },
        { rotulo: "Pedidos por ano", valor: arredondar(pedidos, 2) },
        { rotulo: "Custo total anual de pedir e manter", valor: arredondar(total, 2), unidade: "R$" },
      ],
      interpretacao: [`Pedir cerca de ${formatarNumero(Math.round(q))} unidades por vez, ${formatarNumero(pedidos, 1)} vezes por ano, minimiza o custo de pedir mais o de manter.`],
    };
  },
};

export const acuracidade: Calculadora = {
  slug: "acuracidade-de-estoque",
  titulo: "Acuracidade de estoque",
  categoria: "estoques",
  resumo: "Percentual de itens cujo saldo no sistema bate com a contagem física.",
  campos: [
    { id: "contados", rotulo: "Itens contados", unidade: "itens ou endereços", minExclusivo: 0, inteiro: true },
    { id: "corretos", rotulo: "Itens com saldo correto", unidade: "itens ou endereços", min: 0, inteiro: true, ajuda: "Itens em que o sistema e o físico bateram (dentro da tolerância da empresa)." },
    { id: "meta", rotulo: "Meta de acuracidade (opcional)", unidade: "%", min: 0, max: 100, opcional: true },
  ],
  formula: ["Acuracidade = Itens com saldo correto ÷ Itens contados × 100"],
  premissas: ["Conta itens (SKU ou endereço) corretos, não quantidades: um item com qualquer diferença fora da tolerância conta como errado.", "A tolerância (por exemplo, zero) é definida pela empresa antes da contagem."],
  explicacao: "A acuracidade mede a confiança no saldo do sistema. Saldo errado gera ruptura (sistema diz que tem, mas não tem) ou compra desnecessária. Ela é apurada em inventários gerais ou rotativos.",
  exemplo: { descricao: "Inventário rotativo com 400 endereços contados, 382 corretos; meta de 98%.", entrada: { contados: "400", corretos: "382", meta: "98" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.bowersox, REF.dias] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { contados: "400", corretos: "382", meta: "98" }, esperado: { Acuracidade: 95.5, "Itens com divergência": 18 } }],
  calcular: (v) => {
    if (n(v.corretos) > n(v.contados)) return { ok: false, erros: { corretos: "Não pode ser maior que os itens contados." } };
    const a = (n(v.corretos) / n(v.contados)) * 100;
    const tom = v.meta === undefined ? "neutro" : a >= n(v.meta) ? "ok" : "critico";
    return {
      ok: true,
      tom,
      linhas: [
        { rotulo: "Acuracidade", valor: arredondar(a, 2), unidade: "%", destaque: true },
        { rotulo: "Itens com divergência", valor: n(v.contados) - n(v.corretos) },
      ],
      interpretacao: [
        `${formatarNumero(a, 2)}% dos itens contados estavam corretos no sistema.`,
        ...(v.meta !== undefined ? [a >= n(v.meta) ? "Meta atingida." : `Abaixo da meta de ${formatarNumero(n(v.meta))}%: investigue as causas das divergências antes de ajustar o saldo.`] : []),
      ],
    };
  },
};
