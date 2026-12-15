import type { Calculadora, LinhaResultado, Tom } from "./tipos";
import { MAT } from "./fontes";
import { arredondar, formatarDuracao, formatarHora, formatarNumero } from "./numeros";

const n = (v: unknown) => v as number;

export const tempoRecebimento: Calculadora = {
  slug: "tempo-de-recebimento",
  titulo: "Tempo de recebimento",
  categoria: "recebimento-expedicao",
  resumo: "Quanto tempo leva para descarregar e conferir os volumes, e se dá tempo antes do prazo.",
  campos: [
    { id: "volumes", rotulo: "Quantidade de volumes", unidade: "volumes", minExclusivo: 0, inteiro: true },
    { id: "unidadeTempo", rotulo: "Tempo por volume em", tipo: "opcao", opcoes: [{ valor: "s", rotulo: "Segundos" }, { valor: "min", rotulo: "Minutos" }] },
    { id: "tempo", rotulo: "Tempo por volume", minExclusivo: 0, ajuda: "Some todas as tarefas por volume, por exemplo: descarregar + conferir." },
    { id: "comparar", rotulo: "Tempo por volume de outro método (opcional)", min: 0, opcional: true, ajuda: "Ex.: manual × esteira. Mesma unidade de tempo." },
    { id: "inicio", rotulo: "Hora de início (opcional)", tipo: "hora", opcional: true },
    { id: "adicional", rotulo: "Tempo extra depois da conferência (opcional)", unidade: "min", min: 0, opcional: true, ajuda: "Ex.: 60 min para arrumar o contêiner." },
    { id: "prazo", rotulo: "Prazo limite (opcional)", tipo: "hora", opcional: true, ajuda: "Ex.: saída do barco ou do caminhão." },
  ],
  formula: [
    "Tempo total = Quantidade de volumes × Tempo por volume",
    "Segundos ÷ 60 = minutos; minutos ÷ 60 = horas",
    "Término = Início + Tempo total (+ tempo extra)",
    "Folga = Prazo − Término",
  ],
  premissas: [
    "Tempo por volume constante e uma equipe trabalhando em sequência, sem pausas.",
    "Pausas, filas na doca e paradas não estão incluídas: some-as no tempo extra.",
  ],
  explicacao: "Multiplica a quantidade de volumes pelo tempo de cada um e converte para horas e minutos. Com a hora de início e o prazo, mostra se a carga fica pronta a tempo. Comparar dois métodos ajuda a decidir entre recebimento manual e automático, lembrando que velocidade não é o único critério: carga perigosa ou especial exige inspeção visual.",
  exemplo: { descricao: "Exercício da aula 8: 600 caixas, 30 s por caixa no manual e 4 s na esteira.", entrada: { volumes: "600", unidadeTempo: "s", tempo: "30", comparar: "4" }, ficticio: true },
  fonte: { tipo: "material", materiais: [MAT.m3, MAT.m4], descricao: "Método e números dos exercícios resolvidos nos materiais." },
  verificacao: [
    { descricao: "Aula 8: 600 caixas, 30 s × 4 s", entrada: { volumes: "600", unidadeTempo: "s", tempo: "30", comparar: "4" }, esperado: { "Tempo total": 300, "Tempo total (h e min)": "5 h", "Tempo do outro método": 40, Diferença: 260, "Diferença (h e min)": "4 h 20 min" } },
    { descricao: "Estudo de caso B: 17 caixas na esteira (4 s)", entrada: { volumes: "17", unidadeTempo: "s", tempo: "4", comparar: "30" }, esperado: { "Tempo total (h e min)": "1 min 8 s", "Tempo do outro método (h e min)": "8 min 30 s" } },
    { descricao: "Estudo de caso A: 68 volumes × 3 min, início 08:00, +1 h, barco às 18:00", entrada: { volumes: "68", unidadeTempo: "min", tempo: "3", inicio: "08:00", adicional: "60", prazo: "18:00" }, esperado: { "Tempo total": 204, "Tempo total (h e min)": "3 h 24 min", "Fim da conferência": "11:24", "Pronto às": "12:24", Folga: 336 } },
  ],
  calcular: (v) => {
    const fator = v.unidadeTempo === "s" ? 1 / 60 : 1;
    const total = n(v.volumes) * n(v.tempo) * fator; // minutos
    const curto = v.unidadeTempo === "s";
    const linhas: LinhaResultado[] = [
      { rotulo: "Tempo total", valor: arredondar(total, 2), unidade: "min" },
      { rotulo: "Tempo total (h e min)", valor: formatarDuracao(total, curto), destaque: true },
    ];
    const passos = [`${n(v.volumes)} × ${formatarNumero(n(v.tempo))} ${curto ? "s" : "min"} = ${formatarNumero(n(v.volumes) * n(v.tempo))} ${curto ? "s" : "min"}${curto ? ` = ${formatarNumero(total)} min` : ""}`];
    const interpretacao = [`Os ${n(v.volumes)} volumes levam ${formatarDuracao(total, curto)}.`];
    let tom: Tom = "neutro";
    if (v.comparar !== undefined) {
      const outro = n(v.volumes) * n(v.comparar) * fator;
      const dif = total - outro;
      linhas.push(
        { rotulo: "Tempo do outro método", valor: arredondar(outro, 2), unidade: "min" },
        { rotulo: "Tempo do outro método (h e min)", valor: formatarDuracao(outro, curto) },
        { rotulo: "Diferença", valor: arredondar(Math.abs(dif), 2), unidade: "min" },
        { rotulo: "Diferença (h e min)", valor: formatarDuracao(Math.abs(dif), curto) },
      );
      interpretacao.push(dif === 0 ? "Os dois métodos levam o mesmo tempo." : `O outro método é ${dif > 0 ? "mais rápido" : "mais lento"} em ${formatarDuracao(Math.abs(dif), curto)}. Avalie também o tipo de carga e o custo do equipamento.`);
    }
    if (v.inicio !== undefined) {
      const fim = n(v.inicio) + total;
      const pronto = fim + (v.adicional !== undefined ? n(v.adicional) : 0);
      linhas.push({ rotulo: "Fim da conferência", valor: formatarHora(fim) });
      if (v.adicional !== undefined) linhas.push({ rotulo: "Pronto às", valor: formatarHora(pronto) });
      interpretacao.push(`Começando às ${formatarHora(n(v.inicio))}, a conferência termina às ${formatarHora(fim)}${v.adicional !== undefined ? ` e tudo fica pronto às ${formatarHora(pronto)}` : ""}.`);
      if (v.prazo !== undefined) {
        const folga = n(v.prazo) - pronto;
        linhas.push({ rotulo: "Folga", valor: arredondar(folga, 2), unidade: "min" });
        tom = folga > 0 ? "ok" : folga === 0 ? "atencao" : "critico";
        interpretacao.push(folga > 0 ? `Dá tempo, com ${formatarDuracao(folga)} de folga.` : folga === 0 ? "Termina exatamente no prazo, sem nenhuma folga." : `Não dá tempo: atrasa ${formatarDuracao(-folga)}.`);
      }
    }
    return { ok: true, tom, linhas, interpretacao, passos };
  },
};

export const conferenciaPeso: Calculadora = {
  slug: "conferencia-por-peso",
  titulo: "Conferência por peso",
  categoria: "recebimento-expedicao",
  resumo: "Compara o peso da caixa na balança com o peso esperado e estima as unidades faltantes.",
  campos: [
    { id: "quantidade", rotulo: "Unidades esperadas na caixa", unidade: "un.", minExclusivo: 0, inteiro: true },
    { id: "pesoUnitario", rotulo: "Peso de 1 unidade", unidade: "kg", minExclusivo: 0 },
    { id: "tara", rotulo: "Peso da caixa vazia", unidade: "kg", min: 0 },
    { id: "lido", rotulo: "Peso lido na balança", unidade: "kg", min: 0 },
    { id: "tolerancia", rotulo: "Tolerância da balança (opcional)", unidade: "kg", min: 0, opcional: true },
  ],
  formula: ["Peso esperado = Unidades × Peso unitário + Caixa vazia", "Diferença = Peso esperado − Peso lido", "Unidades faltantes = Diferença ÷ Peso unitário"],
  premissas: ["Todas as unidades têm o mesmo peso.", "Diferença dentro da tolerância da balança é considerada conferida.", "A conta aponta a divergência; a confirmação é a contagem física da caixa."],
  explicacao: "No recebimento automático, a balança da esteira confere o peso de cada caixa. Se o peso não bate, há falta, vazamento ou item errado. O erro comum é esquecer a caixa vazia: aí a diferença não fecha em unidades inteiras.",
  exemplo: { descricao: "Estudo de caso B: caixa com 12 shampoos de 0,45 kg, caixa vazia de 0,4 kg; a balança marcou 4,45 kg.", entrada: { quantidade: "12", pesoUnitario: "0,45", tara: "0,4", lido: "4,45" }, ficticio: true },
  fonte: { tipo: "material", materiais: [MAT.m3, MAT.m4], descricao: "Método e números do gabarito do estudo de caso." },
  verificacao: [{ descricao: "Estudo de caso B", entrada: { quantidade: "12", pesoUnitario: "0,45", tara: "0,4", lido: "4,45" }, esperado: { "Peso esperado": 5.8, Diferença: 1.35, "Unidades faltantes": 3 } }],
  calcular: (v) => {
    const esperado = n(v.quantidade) * n(v.pesoUnitario) + n(v.tara);
    const dif = esperado - n(v.lido);
    const tol = v.tolerancia !== undefined ? n(v.tolerancia) : 0;
    const unidades = dif / n(v.pesoUnitario);
    const inteiro = Math.abs(unidades - Math.round(unidades)) < 0.05;
    const linhas: LinhaResultado[] = [
      { rotulo: "Peso esperado", valor: arredondar(esperado, 3), unidade: "kg" },
      { rotulo: "Diferença", valor: arredondar(dif, 3), unidade: "kg", destaque: true },
    ];
    const passos = [
      `${n(v.quantidade)} × ${formatarNumero(n(v.pesoUnitario), 3)} + ${formatarNumero(n(v.tara), 3)} = ${formatarNumero(esperado, 3)} kg`,
      `${formatarNumero(esperado, 3)} − ${formatarNumero(n(v.lido), 3)} = ${formatarNumero(dif, 3)} kg`,
    ];
    if (Math.abs(dif) <= tol + 1e-9) {
      return { ok: true, tom: "ok", linhas, passos, interpretacao: ["O peso confere com o esperado: caixa aprovada na balança."] };
    }
    linhas.push({ rotulo: dif > 0 ? "Unidades faltantes" : "Unidades a mais", valor: arredondar(Math.abs(unidades), 2), unidade: "un." });
    const interpretacao = [
      dif > 0
        ? `A caixa está ${formatarNumero(dif, 3)} kg mais leve: ${inteiro ? `faltam ou vazaram ${Math.round(unidades)} unidades` : "a diferença não fecha em unidades inteiras"}.`
        : `A caixa está ${formatarNumero(-dif, 3)} kg mais pesada que o esperado: pode haver item a mais ou errado.`,
      inteiro ? "Separe a caixa, abra, conte e registre a divergência. Não ajuste a quantidade para bater com a nota." : "Confira o peso da caixa vazia e procure avaria ou item diferente antes de registrar.",
    ];
    return { ok: true, tom: "critico", linhas, passos, interpretacao };
  },
};

export const separacaoCorte: Calculadora = {
  slug: "separacao-e-corte",
  titulo: "Separação até o corte",
  categoria: "recebimento-expedicao",
  resumo: "Verifica se a equipe separa todos os pedidos antes do horário de corte.",
  campos: [
    { id: "pedidos", rotulo: "Pedidos a separar", unidade: "pedidos", minExclusivo: 0, inteiro: true },
    { id: "ritmo", rotulo: "Ritmo da equipe", unidade: "pedidos por hora", minExclusivo: 0, ajuda: "Quantos pedidos a equipe inteira separa por hora." },
    { id: "inicio", rotulo: "Hora de início", tipo: "hora" },
    { id: "corte", rotulo: "Horário de corte", tipo: "hora", ajuda: "Hora limite para o pedido sair no caminhão do dia." },
    { id: "pausas", rotulo: "Pausas no período (opcional)", unidade: "min", min: 0, opcional: true, ajuda: "Ex.: 60 min de almoço." },
  ],
  formula: [
    "Horas de trabalho = Pedidos ÷ Ritmo da equipe",
    "Término = Início + Horas de trabalho + Pausas",
    "Folga = Corte − Término",
    "Ritmo necessário = Pedidos ÷ (Corte − Início − Pausas)",
  ],
  premissas: ["Ritmo constante durante todo o período.", "Pedidos já liberados para separação no horário de início."],
  explicacao: "Divide os pedidos pelo ritmo da equipe para saber quantas horas de trabalho são necessárias e compara o término com o corte. Se não houver folga, as saídas são começar mais cedo, reforçar a equipe ou priorizar os pedidos com prazo mais curto.",
  exemplo: { descricao: "Exercício da aula de introdução: 1.200 pedidos, 150 pedidos por hora, início às 8h, corte às 16h, com 1 hora de almoço.", entrada: { pedidos: "1200", ritmo: "150", inicio: "08:00", corte: "16:00", pausas: "60" }, ficticio: true },
  fonte: { tipo: "material", materiais: [MAT.m1], descricao: "Método e números do exercício resolvido na aula." },
  verificacao: [
    { descricao: "Sem pausa: termina no corte", entrada: { pedidos: "1200", ritmo: "150", inicio: "08:00", corte: "16:00" }, esperado: { "Horas de trabalho": 8, Término: "16:00", Folga: 0 } },
    { descricao: "Com 1 h de almoço: perde o corte", entrada: { pedidos: "1200", ritmo: "150", inicio: "08:00", corte: "16:00", pausas: "60" }, esperado: { Término: "17:00", Folga: -60, "Ritmo necessário": 171.43 } },
  ],
  calcular: (v) => {
    if (n(v.corte) <= n(v.inicio)) return { ok: false, erros: { corte: "O corte deve ser depois do início." } };
    const horas = n(v.pedidos) / n(v.ritmo);
    const pausas = v.pausas !== undefined ? n(v.pausas) : 0;
    const fim = n(v.inicio) + horas * 60 + pausas;
    const folga = n(v.corte) - fim;
    const disponivel = n(v.corte) - n(v.inicio) - pausas;
    const linhas: LinhaResultado[] = [
      { rotulo: "Horas de trabalho", valor: arredondar(horas, 2), unidade: "h" },
      { rotulo: "Término", valor: formatarHora(fim), destaque: true },
      { rotulo: "Folga", valor: arredondar(folga, 1), unidade: "min" },
    ];
    if (disponivel > 0) linhas.push({ rotulo: "Ritmo necessário", valor: arredondar(n(v.pedidos) / (disponivel / 60), 2), unidade: "pedidos por hora" });
    const tom: Tom = folga > 0.01 ? "ok" : Math.abs(folga) <= 0.01 ? "atencao" : "critico";
    const interpretacao = [
      `${formatarNumero(n(v.pedidos))} ÷ ${formatarNumero(n(v.ritmo))} = ${formatarNumero(horas)} h de separação; termina às ${formatarHora(fim)}.`,
      tom === "ok" ? `Dá tempo, com ${formatarDuracao(folga)} de folga.` : tom === "atencao" ? "Termina exatamente no corte, sem nenhuma folga: qualquer atraso perde o caminhão." : `Perde o corte por ${formatarDuracao(-folga)}. Comece mais cedo, reforce a equipe ou priorize os pedidos com prazo mais curto.`,
    ];
    if (disponivel > 0 && tom !== "ok") interpretacao.push(`Para terminar no corte, a equipe precisa separar ${formatarNumero(n(v.pedidos) / (disponivel / 60), 1)} pedidos por hora.`);
    if (disponivel <= 0) interpretacao.push("As pausas ocupam todo o tempo até o corte.");
    return { ok: true, tom, linhas, interpretacao };
  },
};
