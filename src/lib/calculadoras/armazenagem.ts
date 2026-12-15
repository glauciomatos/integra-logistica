import type { Calculadora, LinhaResultado, Tom } from "./tipos";
import { MAT, REF } from "./fontes";
import { arredondar, formatarNumero } from "./numeros";

const n = (v: unknown) => v as number;

export const ocupacao: Calculadora = {
  slug: "ocupacao-de-armazenagem",
  titulo: "Ocupação de armazenagem",
  categoria: "armazenagem",
  resumo: "Quanto da capacidade do armazém está em uso.",
  campos: [
    { id: "base", rotulo: "Medir por", tipo: "opcao", opcoes: [{ valor: "posicoes", rotulo: "Posições (endereços)" }, { valor: "volume", rotulo: "Volume (m³)" }, { valor: "area", rotulo: "Área (m²)" }] },
    { id: "capacidade", rotulo: "Capacidade total", minExclusivo: 0, ajuda: "Na mesma unidade escolhida acima." },
    { id: "ocupado", rotulo: "Capacidade ocupada", min: 0 },
    { id: "limite", rotulo: "Ocupação máxima desejada (opcional)", unidade: "%", min: 0, max: 100, opcional: true, ajuda: "Limite definido pela empresa para manter espaço de manobra." },
  ],
  formula: ["Ocupação = Capacidade ocupada ÷ Capacidade total × 100", "Capacidade livre = Capacidade total − Capacidade ocupada"],
  premissas: [
    "Capacidade total é a útil: descontados corredores, áreas bloqueadas e posições interditadas.",
    "Ocupado e total na mesma unidade (posições, m³ ou m²).",
    "Por posição, uma posição com qualquer carga conta como ocupada, mesmo que não esteja cheia.",
  ],
  explicacao: "A ocupação mostra se o espaço está bem usado. Muito baixa indica espaço ocioso pago; muito alta dificulta a guarda de novos recebimentos e aumenta movimentações. O limite ideal depende da operação e deve ser definido pela empresa.",
  exemplo: { descricao: "Armazém com 1.200 posições porta-palete, 1.020 ocupadas, e limite interno de 90%.", entrada: { base: "posicoes", capacidade: "1200", ocupado: "1020", limite: "90" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.bowersox, REF.ballou] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { base: "posicoes", capacidade: "1200", ocupado: "1020", limite: "90" }, esperado: { Ocupação: 85, "Capacidade livre": 180 } }],
  calcular: (v) => {
    if (n(v.ocupado) > n(v.capacidade)) return { ok: false, erros: { ocupado: "Não pode ser maior que a capacidade total." } };
    const unidade = v.base === "volume" ? "m³" : v.base === "area" ? "m²" : "posições";
    const o = (n(v.ocupado) / n(v.capacidade)) * 100;
    let tom: Tom = "neutro";
    const interpretacao = [`${formatarNumero(o, 1)}% da capacidade está em uso.`];
    if (v.limite !== undefined) {
      tom = o <= n(v.limite) ? "ok" : "critico";
      interpretacao.push(o <= n(v.limite) ? `Dentro do limite de ${formatarNumero(n(v.limite))}%.` : `Acima do limite de ${formatarNumero(n(v.limite))}%: planeje espaço para os próximos recebimentos.`);
    }
    return {
      ok: true,
      tom,
      linhas: [
        { rotulo: "Ocupação", valor: arredondar(o, 2), unidade: "%", destaque: true },
        { rotulo: "Capacidade livre", valor: arredondar(n(v.capacidade) - n(v.ocupado), 2), unidade },
      ],
      interpretacao,
    };
  },
};

export const cargaPosicao: Calculadora = {
  slug: "carga-por-posicao",
  titulo: "Carga por posição do porta-palete",
  categoria: "armazenagem",
  resumo: "Verifica se o palete cabe no limite de peso da posição e quantas posições são necessárias.",
  campos: [
    { id: "litros", rotulo: "Volume de líquido em cada embalagem", unidade: "L", min: 0, ajuda: "Para itens sólidos, informe 0 e use o peso da embalagem como peso do item." },
    { id: "densidade", rotulo: "Densidade do produto", unidade: "kg por L", min: 0, ajuda: "Na ficha de dados de segurança (seção 9). Ex.: diesel 0,85." },
    { id: "embalagem", rotulo: "Peso da embalagem vazia", unidade: "kg", min: 0, ajuda: "Ex.: tambor de aço vazio." },
    { id: "porPalete", rotulo: "Quantidade de embalagens no palete", unidade: "un.", minExclusivo: 0, inteiro: true },
    { id: "palete", rotulo: "Peso do palete vazio", unidade: "kg", min: 0 },
    { id: "limite", rotulo: "Limite de carga da posição", unidade: "kg", minExclusivo: 0 },
    { id: "total", rotulo: "Total de embalagens a guardar (opcional)", unidade: "un.", min: 0, inteiro: true, opcional: true },
  ],
  formula: [
    "Peso de 1 embalagem cheia = Volume × Densidade + Embalagem vazia",
    "Peso do palete montado = Quantidade × Peso da embalagem cheia + Palete vazio",
    "Máximo por posição = arredondar para baixo ((Limite − Palete vazio) ÷ Peso da embalagem cheia)",
    "Posições necessárias = arredondar para cima (Total ÷ Máximo por posição)",
  ],
  premissas: [
    "O limite de carga é o informado pelo fabricante da estrutura (placa de carga da posição).",
    "Densidade, pesos de embalagem e de palete variam conforme o fabricante: use os dados reais da sua carga.",
    "Não considera a altura máxima do palete nem regras de segregação de produtos perigosos, que também devem ser verificadas.",
  ],
  explicacao: "Líquido pesa muito, e o erro mais comum é esquecer o peso da embalagem vazia e do palete. A conta mostra o peso real do palete, compara com o limite da posição e diz quantas embalagens cabem por posição sem ultrapassar o limite.",
  exemplo: { descricao: "Exercício do estudo de caso: 4 tambores de 200 L de diesel (0,85 kg/L), tambor vazio de 22 kg, palete de 27 kg, limite de 700 kg e 8 tambores a guardar.", entrada: { litros: "200", densidade: "0,85", embalagem: "22", porPalete: "4", palete: "27", limite: "700", total: "8" }, ficticio: true },
  fonte: { tipo: "material", materiais: [MAT.m2, MAT.m4], descricao: "Método e números dos exercícios resolvidos nos materiais." },
  verificacao: [
    { descricao: "Aula 7: 4 tambores, tambor de 15 kg e palete de 25 kg", entrada: { litros: "200", densidade: "0,85", embalagem: "15", porPalete: "4", palete: "25", limite: "700" }, esperado: { "Peso de 1 embalagem cheia": 185, "Peso do palete montado": 765, "Máximo por posição": 3, "Peso com o máximo por posição": 580 } },
    { descricao: "Estudo de caso: tambor de 22 kg, palete de 27 kg, 8 tambores", entrada: { litros: "200", densidade: "0,85", embalagem: "22", porPalete: "4", palete: "27", limite: "700", total: "8" }, esperado: { "Peso de 1 embalagem cheia": 192, "Peso do palete montado": 795, "Máximo por posição": 3, "Peso com o máximo por posição": 603, "Posições necessárias": 3 } },
  ],
  calcular: (v) => {
    const unidade = n(v.litros) * n(v.densidade) + n(v.embalagem);
    if (unidade <= 0) return { ok: false, erros: { embalagem: "O peso de cada embalagem cheia precisa ser maior que zero." } };
    const montado = n(v.porPalete) * unidade + n(v.palete);
    const cabe = montado <= n(v.limite) + 1e-9;
    const max = Math.max(0, Math.floor((n(v.limite) - n(v.palete)) / unidade + 1e-9));
    const linhas: LinhaResultado[] = [
      { rotulo: "Peso de 1 embalagem cheia", valor: arredondar(unidade, 2), unidade: "kg" },
      { rotulo: "Peso do palete montado", valor: arredondar(montado, 2), unidade: "kg", destaque: true },
      { rotulo: "Situação", valor: cabe ? "Cabe" : "Não cabe" },
      { rotulo: "Máximo por posição", valor: max, unidade: "embalagens" },
      { rotulo: "Peso com o máximo por posição", valor: arredondar(max * unidade + n(v.palete), 2), unidade: "kg" },
    ];
    const passos = [
      `${formatarNumero(n(v.litros))} L × ${formatarNumero(n(v.densidade), 3)} kg/L + ${formatarNumero(n(v.embalagem))} kg = ${formatarNumero(unidade)} kg por embalagem`,
      `${n(v.porPalete)} × ${formatarNumero(unidade)} + ${formatarNumero(n(v.palete))} = ${formatarNumero(montado)} kg ${cabe ? "≤" : ">"} ${formatarNumero(n(v.limite))} kg`,
    ];
    const interpretacao = [
      cabe ? `O palete com ${n(v.porPalete)} embalagens pesa ${formatarNumero(montado)} kg e cabe na posição.` : `O palete com ${n(v.porPalete)} embalagens pesa ${formatarNumero(montado)} kg e passa do limite de ${formatarNumero(n(v.limite))} kg: não cabe.`,
      max > 0 ? `Cabem no máximo ${max} embalagens por posição.` : "Nem uma embalagem cabe nessa posição: use outra posição ou equipamento.",
    ];
    if (v.total !== undefined && max > 0) {
      const posicoes = Math.ceil(n(v.total) / max);
      linhas.push({ rotulo: "Posições necessárias", valor: posicoes, unidade: "posições" });
      interpretacao.push(`Para ${n(v.total)} embalagens são necessárias ${posicoes} posições (arredonde sempre para cima).`);
    }
    return { ok: true, tom: cabe ? "ok" : "critico", linhas, interpretacao, passos };
  },
};
