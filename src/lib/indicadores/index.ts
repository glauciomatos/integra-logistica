// Biblioteca de indicadores logísticos (etapa 3). Conteúdo puro, testado em tests/unit/indicadores.test.ts.
// Cada indicador aponta para um cálculo existente (src/lib/calculadoras), para não repetir fórmula.
import { REF } from "@/lib/calculadoras/fontes";

export type AreaIndicador = "servico" | "estoques" | "armazenagem" | "custos";

export const AREAS: Record<AreaIndicador, string> = {
  servico: "Serviço ao cliente",
  estoques: "Estoques",
  armazenagem: "Armazenagem e operação",
  custos: "Custos",
};

export type Indicador = {
  slug: string;
  nome: string;
  sigla?: string;
  area: AreaIndicador;
  definicao: string;
  objetivo: string;
  formula: string;
  unidade: string;
  /** "maior" = quanto maior, melhor; "menor" = quanto menor, melhor; "faixa" = existe um intervalo adequado. */
  polaridade: "maior" | "menor" | "faixa";
  dados: string[];
  frequencia: string;
  exemplo: string;
  interpretacao: string[];
  acoes: string[];
  /** slug do cálculo em src/lib/calculadoras */
  calculo: string;
  relacionados: string[];
  materiais?: string;
  referencias: string[];
};

export const POLARIDADE: Record<Indicador["polaridade"], string> = {
  maior: "Quanto maior, melhor",
  menor: "Quanto menor, melhor",
  faixa: "Existe uma faixa adequada",
};

export const INDICADORES: Indicador[] = [
  {
    slug: "otif",
    nome: "Entrega no prazo e completa",
    sigla: "OTIF",
    area: "servico",
    definicao: "Percentual de pedidos entregues ao mesmo tempo no prazo combinado e completos (todos os itens, nas quantidades certas, sem avaria).",
    objetivo: "Medir o pedido perfeito do ponto de vista do cliente e mostrar se a falha está no prazo, na completude ou nas duas.",
    formula: "OTIF = Pedidos no prazo e completos ÷ Pedidos entregues × 100",
    unidade: "%",
    polaridade: "maior",
    dados: ["Pedidos entregues no período", "Data ou janela combinada e data real de entrega de cada pedido", "Quantidade pedida × entregue por item", "Registro de avarias e devoluções"],
    frequencia: "Semanal na operação e mensal na gestão (sugestão).",
    exemplo: "800 pedidos entregues no mês; 728 chegaram no prazo e completos. OTIF = 728 ÷ 800 × 100 = 91%.",
    interpretacao: [
      "Abaixo da meta: separe as falhas em atraso, falta de item e avaria para saber onde agir.",
      "O OTIF é sempre menor ou igual ao OTD e ao percentual de pedidos completos.",
      "A meta deve ser combinada com o cliente e com a mesma regra de prazo e de completude.",
    ],
    acoes: [
      "Atraso: revisar horário de corte, capacidade de separação e prazos de transporte.",
      "Incompleto: revisar ruptura, acuracidade do estoque e conferência na expedição.",
      "Avaria: revisar embalagem, carregamento e manuseio.",
      "Tratar as causas com análise de causa raiz e plano de ação (5W2H).",
    ],
    calculo: "otif",
    relacionados: ["otd", "nivel-de-servico", "taxa-de-ruptura"],
    materiais: "Os materiais mostram as duas falhas que derrubam o OTIF: pacotes que perdem o corte do caminhão (atraso) e itens faltando entre pedido, nota e físico (incompleto).",
    referencias: [REF.bowersox, REF.ballou],
  },
  {
    slug: "otd",
    nome: "Entrega no prazo",
    sigla: "OTD",
    area: "servico",
    definicao: "Percentual de pedidos entregues dentro do prazo ou da janela combinada com o cliente.",
    objetivo: "Acompanhar a pontualidade das entregas e dos processos que a antecedem (separação, expedição e transporte).",
    formula: "OTD = Pedidos entregues no prazo ÷ Pedidos entregues × 100",
    unidade: "%",
    polaridade: "maior",
    dados: ["Pedidos entregues no período", "Data ou janela combinada", "Data e hora reais da entrega"],
    frequencia: "Diária ou semanal na operação, mensal na gestão (sugestão).",
    exemplo: "800 pedidos entregues; 752 no prazo. OTD = 752 ÷ 800 × 100 = 94%.",
    interpretacao: ["Mede só o prazo: um pedido incompleto entregue na hora conta como no prazo.", "Analise por transportadora, rota e cliente para encontrar onde o atraso se concentra."],
    acoes: ["Rever o horário de corte e a capacidade de separação.", "Negociar prazos e acompanhar transportadoras com pior desempenho.", "Agendar entregas e usar janelas de recebimento."],
    calculo: "otd",
    relacionados: ["otif", "produtividade-de-separacao"],
    materiais: "Na aula de introdução, o prazo é o corte do caminhão (e-commerce) ou a janela do barco (offshore): perder o corte vira entrega fora do prazo.",
    referencias: [REF.bowersox, REF.ballou],
  },
  {
    slug: "giro-de-estoque",
    nome: "Giro de estoque",
    area: "estoques",
    definicao: "Número de vezes que o estoque médio foi vendido ou consumido e reposto no período.",
    objetivo: "Avaliar se o capital em estoque está bem usado e identificar itens parados.",
    formula: "Giro = Saídas no período ÷ Estoque médio",
    unidade: "vezes no período",
    polaridade: "faixa",
    dados: ["Saídas no período (custo das vendas ou quantidade)", "Estoque no início e no fim do período (mesma base)", "Duração do período em dias"],
    frequencia: "Mensal, com acumulado de 12 meses (sugestão).",
    exemplo: "R$ 1.200.000 de custo das vendas no ano e estoque médio de R$ 200.000: giro = 6 vezes; cada giro dura 60 dias (360 ÷ 6).",
    interpretacao: ["Giro baixo indica capital parado e risco de obsolescência.", "Giro muito alto pode indicar estoque curto demais e risco de ruptura: olhe junto com a taxa de ruptura.", "Compare só itens e períodos semelhantes."],
    acoes: ["Classificar os itens por curva ABC e revisar parâmetros dos itens de giro baixo.", "Reduzir lotes de compra e aumentar a frequência de reposição.", "Planejar ações para itens parados (promoção, devolução, baixa)."],
    calculo: "giro-de-estoque",
    relacionados: ["cobertura-de-estoque", "taxa-de-ruptura"],
    referencias: [REF.ballou, REF.dias],
  },
  {
    slug: "cobertura-de-estoque",
    nome: "Cobertura de estoque",
    area: "estoques",
    definicao: "Número de dias que o estoque disponível atende a demanda média.",
    objetivo: "Saber por quanto tempo o estoque dura e decidir quando repor.",
    formula: "Cobertura = Estoque disponível ÷ Demanda média diária",
    unidade: "dias",
    polaridade: "faixa",
    dados: ["Estoque disponível (sem reservado ou bloqueado)", "Demanda média diária recente"],
    frequencia: "Diária ou semanal por item (sugestão).",
    exemplo: "1.500 unidades e demanda de 60 por dia: cobertura = 25 dias.",
    interpretacao: ["Cobertura menor que o lead time de reposição indica risco de ruptura.", "Cobertura muito acima da meta indica excesso de estoque."],
    acoes: ["Antecipar pedidos dos itens com cobertura abaixo do lead time.", "Rever o ponto de pedido e o estoque de segurança.", "Segurar compras dos itens com cobertura muito alta."],
    calculo: "cobertura-de-estoque",
    relacionados: ["giro-de-estoque", "taxa-de-ruptura"],
    referencias: [REF.ballou, REF.dias],
  },
  {
    slug: "acuracidade-de-estoque",
    nome: "Acuracidade de estoque",
    area: "estoques",
    definicao: "Percentual de itens ou endereços cujo saldo no sistema é igual à contagem física, dentro da tolerância definida.",
    objetivo: "Garantir que as decisões (venda, compra, separação) sejam tomadas com saldo confiável.",
    formula: "Acuracidade = Itens com saldo correto ÷ Itens contados × 100",
    unidade: "%",
    polaridade: "maior",
    dados: ["Itens ou endereços contados", "Saldo do sistema no momento da contagem", "Contagem física", "Tolerância definida pela empresa"],
    frequencia: "A cada inventário rotativo (semanal ou mensal) e no inventário geral (sugestão).",
    exemplo: "400 endereços contados e 382 corretos: acuracidade = 95,5%.",
    interpretacao: ["Abaixo da meta, a ruptura e as compras desnecessárias tendem a crescer.", "Analise as divergências por causa: recebimento, separação, endereçamento ou registro."],
    acoes: ["Dar entrada só no que foi conferido (conferência cega no recebimento).", "Fazer inventário rotativo com foco nos itens de maior giro e valor.", "Investigar a causa antes de ajustar o saldo; registrar o ajuste com aprovação."],
    calculo: "acuracidade-de-estoque",
    relacionados: ["taxa-de-ruptura", "otif"],
    materiais: "Os materiais trazem a regra de ouro “só dá entrada no sistema o que foi conferido” e a conferência cega, que protegem a acuracidade desde o recebimento.",
    referencias: [REF.bowersox, REF.dias],
  },
  {
    slug: "taxa-de-ruptura",
    nome: "Taxa de ruptura",
    area: "estoques",
    definicao: "Percentual de itens ativos sem estoque disponível no momento da verificação.",
    objetivo: "Medir a falta de produto e seu efeito sobre vendas e atendimento.",
    formula: "Taxa de ruptura = Itens sem estoque disponível ÷ Itens ativos verificados × 100",
    unidade: "%",
    polaridade: "menor",
    dados: ["Lista de itens ativos", "Saldo disponível de cada item na data da verificação"],
    frequencia: "Diária ou semanal (sugestão).",
    exemplo: "1.250 itens ativos verificados, 45 sem estoque: ruptura = 3,6%.",
    interpretacao: ["Quanto menor, melhor.", "Ruptura com saldo positivo no sistema indica problema de acuracidade.", "Ruptura recorrente no mesmo item indica parâmetro de reposição errado."],
    acoes: ["Recalcular ponto de pedido e estoque de segurança dos itens em falta.", "Acompanhar o lead time real dos fornecedores.", "Corrigir a acuracidade dos itens com ruptura e saldo no sistema."],
    calculo: "taxa-de-ruptura",
    relacionados: ["acuracidade-de-estoque", "cobertura-de-estoque", "nivel-de-servico"],
    referencias: [REF.ballou, REF.bowersox],
  },
  {
    slug: "produtividade-de-separacao",
    nome: "Produtividade de separação",
    area: "armazenagem",
    definicao: "Quantidade separada (pedidos, linhas ou volumes) por pessoa e por hora trabalhada na separação.",
    objetivo: "Dimensionar equipes, comparar turnos e medir o efeito de melhorias no processo de separação.",
    formula: "Produtividade = Quantidade separada ÷ (Pessoas × Horas trabalhadas)",
    unidade: "unidades por pessoa-hora",
    polaridade: "maior",
    dados: ["Quantidade separada no turno (sempre na mesma unidade)", "Pessoas na separação", "Horas efetivamente trabalhadas"],
    frequencia: "Por turno ou diária (sugestão).",
    exemplo: "6 separadores, 8 horas cada, 4.800 linhas: 100 linhas por pessoa-hora.",
    interpretacao: ["Compare só com a mesma unidade de medida e o mesmo perfil de pedido.", "Produtividade alta com muitos erros de separação não é ganho: olhe junto com o OTIF."],
    acoes: ["Ordenar a lista de separação pelo caminho (rota).", "Aproximar da expedição os itens de maior giro.", "Separar por ondas e usar coletor com leitura de código."],
    calculo: "produtividade-operacional",
    relacionados: ["otd", "ocupacao-de-armazenagem"],
    materiais: "Na aula de introdução, a equipe separa 150 pedidos por hora: com 1.200 pedidos, o ritmo define se dá tempo antes do corte (veja a calculadora Separação até o corte).",
    referencias: [REF.bowersox],
  },
  {
    slug: "ocupacao-de-armazenagem",
    nome: "Ocupação de armazenagem",
    area: "armazenagem",
    definicao: "Percentual da capacidade útil do armazém (posições, volume ou área) que está em uso.",
    objetivo: "Planejar espaço para recebimentos e evitar tanto espaço ocioso quanto armazém lotado.",
    formula: "Ocupação = Capacidade ocupada ÷ Capacidade total útil × 100",
    unidade: "%",
    polaridade: "faixa",
    dados: ["Capacidade útil total (sem corredores e áreas bloqueadas)", "Capacidade ocupada na data"],
    frequencia: "Diária ou semanal (sugestão).",
    exemplo: "1.200 posições e 1.020 ocupadas: ocupação = 85%.",
    interpretacao: ["Muito baixa: espaço pago sem uso.", "Muito alta: falta espaço para guardar recebimentos e cresce o retrabalho de movimentação.", "O limite adequado é definido pela empresa."],
    acoes: ["Rever o endereçamento e liberar posições com itens parados.", "Planejar recebimentos com a agenda de docas.", "Respeitar o limite de carga de cada posição."],
    calculo: "ocupacao-de-armazenagem",
    relacionados: ["produtividade-de-separacao", "giro-de-estoque"],
    materiais: "A aula 7 lembra que a posição também tem limite de peso: veja a calculadora Carga por posição do porta-palete.",
    referencias: [REF.bowersox, REF.ballou],
  },
  {
    slug: "custo-logistico",
    nome: "Custo logístico",
    area: "custos",
    definicao: "Soma dos custos de transporte, armazenagem, manutenção de estoque e administração logística, e seu peso sobre a receita.",
    objetivo: "Acompanhar quanto a logística consome da receita e onde está o maior custo.",
    formula: "Custo logístico sobre a receita = (Transporte + Armazenagem + Manutenção de estoque + Administração) ÷ Receita líquida × 100",
    unidade: "% da receita (e R$)",
    polaridade: "menor",
    dados: ["Custos de transporte, armazenagem, manutenção de estoque e administração do período", "Receita líquida do período", "Pedidos atendidos (para custo por pedido)"],
    frequencia: "Mensal (sugestão).",
    exemplo: "R$ 250.000 de custos logísticos e R$ 2.500.000 de receita: 10% da receita; R$ 50 por pedido em 5.000 pedidos.",
    interpretacao: ["Quanto menor, melhor, desde que o nível de serviço se mantenha.", "Cortar custo derrubando OTIF ou nível de serviço costuma sair mais caro."],
    acoes: ["Atacar primeiro o maior grupo de custo.", "Comparar frota própria e terceirizada pelo custo por km e por entrega.", "Reduzir estoque parado para baixar o custo de manutenção."],
    calculo: "custo-logistico",
    relacionados: ["otif", "giro-de-estoque"],
    referencias: [REF.ballou, REF.bowersox],
  },
  {
    slug: "nivel-de-servico",
    nome: "Nível de serviço",
    area: "servico",
    definicao: "Percentual de pedidos atendidos por completo (todos os itens e quantidades), sem considerar o prazo.",
    objetivo: "Medir a capacidade de atender o que o cliente pediu.",
    formula: "Nível de serviço = Pedidos atendidos por completo ÷ Pedidos recebidos × 100",
    unidade: "%",
    polaridade: "maior",
    dados: ["Pedidos recebidos", "Pedidos atendidos por completo", "Unidades pedidas e atendidas (opcional)"],
    frequencia: "Semanal ou mensal (sugestão).",
    exemplo: "500 pedidos e 470 completos: nível de serviço = 94%.",
    interpretacao: ["A medida por pedido é mais exigente que a por unidade.", "Não confundir com o nível de serviço do estoque de segurança, que é uma probabilidade de não faltar."],
    acoes: ["Analisar os itens que mais deixam pedidos incompletos.", "Revisar estoque de segurança desses itens.", "Conferir a separação antes da expedição."],
    calculo: "nivel-de-servico",
    relacionados: ["otif", "taxa-de-ruptura"],
    referencias: [REF.ballou, REF.bowersox],
  },
];

export function indicadorPorSlug(slug: string) {
  return INDICADORES.find((i) => i.slug === slug);
}

/** Indicador que usa um cálculo (para ligar histórico e calculadoras à ficha). */
export function indicadorDoCalculo(calculo: string) {
  return INDICADORES.find((i) => i.calculo === calculo);
}

