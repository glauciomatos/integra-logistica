import type { Calculadora, LinhaResultado, Tom } from "./tipos";
import { REF } from "./fontes";
import { arredondar, formatarNumero } from "./numeros";

const n = (v: unknown) => v as number;
const opt = (v: unknown) => (v === undefined ? 0 : (v as number));

export const produtividade: Calculadora = {
  slug: "produtividade-operacional",
  titulo: "Produtividade operacional",
  categoria: "operacoes",
  resumo: "Quanto cada pessoa produz por hora trabalhada.",
  campos: [
    { id: "quantidade", rotulo: "Quantidade produzida", min: 0, ajuda: "Pedidos, linhas, volumes, paletes ou notas: escolha uma unidade e use sempre a mesma." },
    { id: "unidade", rotulo: "Unidade de medida", tipo: "opcao", opcoes: [{ valor: "pedidos", rotulo: "Pedidos" }, { valor: "linhas", rotulo: "Linhas de pedido" }, { valor: "volumes", rotulo: "Volumes" }, { valor: "paletes", rotulo: "Paletes" }] },
    { id: "pessoas", rotulo: "Pessoas na operação", minExclusivo: 0 },
    { id: "horas", rotulo: "Horas trabalhadas por pessoa", unidade: "h", minExclusivo: 0, ajuda: "Descontando pausas." },
    { id: "meta", rotulo: "Meta por pessoa-hora (opcional)", min: 0, opcional: true },
  ],
  formula: ["Pessoas-hora = Pessoas × Horas trabalhadas", "Produtividade = Quantidade ÷ Pessoas-hora"],
  premissas: ["Todas as pessoas trabalharam o mesmo número de horas na atividade.", "Compare apenas com a mesma unidade de medida e o mesmo tipo de operação."],
  explicacao: "A produtividade mostra a produção por pessoa-hora. Serve para dimensionar equipes, comparar turnos e medir o efeito de melhorias de processo. Uma queda pode ter causa em layout, lista de separação mal ordenada, falta de equipamento ou pedidos mais complexos.",
  exemplo: { descricao: "Turno com 6 separadores, 8 horas cada, que separou 4.800 linhas de pedido; meta de 110 linhas por pessoa-hora.", entrada: { quantidade: "4800", unidade: "linhas", pessoas: "6", horas: "8", meta: "110" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.bowersox] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { quantidade: "4800", unidade: "linhas", pessoas: "6", horas: "8", meta: "110" }, esperado: { "Pessoas-hora": 48, Produtividade: 100, "Diferença para a meta": -9.09 } }],
  calcular: (v) => {
    const ph = n(v.pessoas) * n(v.horas);
    const p = n(v.quantidade) / ph;
    const un = String(v.unidade);
    const linhas: LinhaResultado[] = [
      { rotulo: "Pessoas-hora", valor: arredondar(ph, 2), unidade: "h" },
      { rotulo: "Produtividade", valor: arredondar(p, 2), unidade: `${un} por pessoa-hora`, destaque: true },
    ];
    const interpretacao = [`Cada pessoa produziu, em média, ${formatarNumero(p)} ${un} por hora.`];
    let tom: Tom = "neutro";
    if (v.meta !== undefined && n(v.meta) > 0) {
      const dif = (p / n(v.meta) - 1) * 100;
      linhas.push({ rotulo: "Diferença para a meta", valor: arredondar(dif, 2), unidade: "%" });
      tom = dif >= 0 ? "ok" : "atencao";
      interpretacao.push(dif >= 0 ? `${formatarNumero(dif, 1)}% acima da meta.` : `${formatarNumero(-dif, 1)}% abaixo da meta: verifique layout, roteiro de separação e equipamentos.`);
    }
    return { ok: true, tom, linhas, interpretacao };
  },
};

export const leadTime: Calculadora = {
  slug: "lead-time",
  titulo: "Lead time",
  categoria: "operacoes",
  resumo: "Tempo total do ciclo, da emissão do pedido até o item disponível.",
  campos: [
    { id: "processamento", rotulo: "Processamento interno do pedido", unidade: "dias", min: 0, ajuda: "Da necessidade até o pedido ser enviado." },
    { id: "fornecedor", rotulo: "Preparação no fornecedor", unidade: "dias", min: 0, ajuda: "Produção ou separação e faturamento." },
    { id: "transporte", rotulo: "Transporte", unidade: "dias", min: 0 },
    { id: "recebimento", rotulo: "Recebimento e guarda", unidade: "dias", min: 0, ajuda: "Descarga, conferência, registro e guarda." },
    { id: "outros", rotulo: "Outras etapas (opcional)", unidade: "dias", min: 0, opcional: true, ajuda: "Ex.: inspeção de qualidade, desembaraço." },
    { id: "prometido", rotulo: "Lead time combinado (opcional)", unidade: "dias", min: 0, opcional: true },
  ],
  formula: ["Lead time = Processamento + Preparação no fornecedor + Transporte + Recebimento + Outras etapas"],
  premissas: ["Etapas em sequência, sem sobreposição.", "Use tempos médios medidos; se variam muito, registre também o desvio para o estoque de segurança."],
  explicacao: "O lead time de reposição é a soma das etapas do ciclo do pedido. Ver cada etapa separada mostra onde o tempo é gasto e onde agir. Ele alimenta o ponto de pedido e o estoque de segurança.",
  exemplo: { descricao: "Compra com 1 dia de processamento interno, 5 dias no fornecedor, 2 de transporte e 1 de recebimento; o combinado é 10 dias.", entrada: { processamento: "1", fornecedor: "5", transporte: "2", recebimento: "1", prometido: "10" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.bowersox] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { processamento: "1", fornecedor: "5", transporte: "2", recebimento: "1", prometido: "10" }, esperado: { "Lead time total": 9, "Maior etapa": "Preparação no fornecedor", "Diferença para o combinado": -1 } }],
  calcular: (v) => {
    const etapas: [string, number][] = [
      ["Processamento interno", n(v.processamento)],
      ["Preparação no fornecedor", n(v.fornecedor)],
      ["Transporte", n(v.transporte)],
      ["Recebimento e guarda", n(v.recebimento)],
      ["Outras etapas", opt(v.outros)],
    ];
    const total = etapas.reduce((s, [, d]) => s + d, 0);
    if (total === 0) return { ok: false, erros: { processamento: "Informe a duração de pelo menos uma etapa." } };
    const maior = etapas.reduce((a, b) => (b[1] > a[1] ? b : a));
    const linhas: LinhaResultado[] = [
      { rotulo: "Lead time total", valor: arredondar(total, 2), unidade: "dias", destaque: true },
      { rotulo: "Maior etapa", valor: maior[0] },
      { rotulo: "Participação da maior etapa", valor: arredondar((maior[1] / total) * 100, 1), unidade: "%" },
    ];
    const interpretacao = [`O ciclo leva ${formatarNumero(total, 1)} dias; a etapa mais longa é "${maior[0].toLowerCase()}" (${formatarNumero((maior[1] / total) * 100, 1)}% do total).`];
    let tom: Tom = "neutro";
    if (v.prometido !== undefined) {
      const dif = total - n(v.prometido);
      linhas.push({ rotulo: "Diferença para o combinado", valor: arredondar(dif, 2), unidade: "dias" });
      tom = dif <= 0 ? "ok" : "critico";
      interpretacao.push(dif <= 0 ? "Dentro do prazo combinado." : `${formatarNumero(dif, 1)} dias acima do combinado: atue primeiro na maior etapa.`);
    }
    return { ok: true, tom, linhas, interpretacao };
  },
};

export const nivelServico: Calculadora = {
  slug: "nivel-de-servico",
  titulo: "Nível de serviço",
  categoria: "operacoes",
  resumo: "Percentual de pedidos atendidos por completo.",
  campos: [
    { id: "pedidos", rotulo: "Pedidos recebidos", unidade: "pedidos", minExclusivo: 0, inteiro: true },
    { id: "completos", rotulo: "Pedidos atendidos por completo", unidade: "pedidos", min: 0, inteiro: true, ajuda: "Todos os itens e quantidades atendidos." },
    { id: "unidadesPedidas", rotulo: "Unidades pedidas (opcional)", unidade: "un.", min: 0, opcional: true },
    { id: "unidadesAtendidas", rotulo: "Unidades atendidas (opcional)", unidade: "un.", min: 0, opcional: true },
    { id: "meta", rotulo: "Meta (opcional)", unidade: "%", min: 0, max: 100, opcional: true },
  ],
  formula: ["Nível de serviço (pedidos) = Pedidos atendidos por completo ÷ Pedidos recebidos × 100", "Atendimento em unidades = Unidades atendidas ÷ Unidades pedidas × 100"],
  premissas: [
    "Pedido completo é o que teve todos os itens e quantidades atendidos; prazo não entra aqui (para prazo e completude juntos, use o indicador OTIF).",
    "A medida por pedido é mais exigente que a por unidade: um item faltando derruba o pedido inteiro.",
  ],
  explicacao: "O nível de serviço mede a capacidade de atender o que o cliente pediu. A versão por pedido mostra a experiência do cliente; a versão por unidade mostra o volume atendido. Valores baixos geralmente indicam ruptura de estoque ou erro de separação.",
  exemplo: { descricao: "Mês com 500 pedidos, 470 atendidos por completo; 12.000 unidades pedidas e 11.640 atendidas; meta de 95%.", entrada: { pedidos: "500", completos: "470", unidadesPedidas: "12000", unidadesAtendidas: "11640", meta: "95" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.bowersox] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { pedidos: "500", completos: "470", unidadesPedidas: "12000", unidadesAtendidas: "11640", meta: "95" }, esperado: { "Nível de serviço (pedidos)": 94, "Atendimento em unidades": 97, "Pedidos incompletos": 30 } }],
  calcular: (v) => {
    if (n(v.completos) > n(v.pedidos)) return { ok: false, erros: { completos: "Não pode ser maior que os pedidos recebidos." } };
    const temUn = v.unidadesPedidas !== undefined || v.unidadesAtendidas !== undefined;
    if (temUn && (v.unidadesPedidas === undefined || v.unidadesAtendidas === undefined)) {
      const erros: Record<string, string> = v.unidadesPedidas === undefined ? { unidadesPedidas: "Informe também as unidades pedidas." } : { unidadesAtendidas: "Informe também as unidades atendidas." };
      return { ok: false, erros };
    }
    if (temUn && n(v.unidadesPedidas) === 0) return { ok: false, erros: { unidadesPedidas: "Deve ser maior que zero." } };
    if (temUn && n(v.unidadesAtendidas) > n(v.unidadesPedidas)) return { ok: false, erros: { unidadesAtendidas: "Não pode ser maior que as unidades pedidas." } };
    const ns = (n(v.completos) / n(v.pedidos)) * 100;
    const linhas: LinhaResultado[] = [
      { rotulo: "Nível de serviço (pedidos)", valor: arredondar(ns, 2), unidade: "%", destaque: true },
      { rotulo: "Pedidos incompletos", valor: n(v.pedidos) - n(v.completos) },
    ];
    const interpretacao = [`${formatarNumero(ns, 1)}% dos pedidos foram atendidos por completo.`];
    if (temUn) {
      const fr = (n(v.unidadesAtendidas) / n(v.unidadesPedidas)) * 100;
      linhas.push({ rotulo: "Atendimento em unidades", valor: arredondar(fr, 2), unidade: "%" });
      interpretacao.push(`Em unidades, ${formatarNumero(fr, 1)}% do volume pedido foi atendido.`);
    }
    let tom: Tom = "neutro";
    if (v.meta !== undefined) {
      tom = ns >= n(v.meta) ? "ok" : "atencao";
      interpretacao.push(ns >= n(v.meta) ? "Meta atingida." : `Abaixo da meta de ${formatarNumero(n(v.meta))}%: analise as rupturas e erros de separação nos pedidos incompletos.`);
    }
    return { ok: true, tom, linhas, interpretacao };
  },
};
