import type { Calculadora, LinhaResultado } from "./tipos";
import { REF } from "./fontes";
import { arredondar, formatarNumero } from "./numeros";

const n = (v: unknown) => v as number;
const opt = (v: unknown) => (v === undefined ? 0 : (v as number));
const reais = (x: number) => `R$ ${formatarNumero(x, 2)}`;

export const custoTransporte: Calculadora = {
  slug: "custo-de-transporte",
  titulo: "Custo de transporte",
  categoria: "transportes",
  resumo: "Custo total da frota própria no período e custos por km, por entrega e por kg.",
  campos: [
    { id: "fixo", rotulo: "Custos fixos do período", unidade: "R$", min: 0, ajuda: "Salários de motoristas, depreciação, seguro, licenciamento, rastreamento." },
    { id: "variavelKm", rotulo: "Custo variável por km", unidade: "R$ por km", min: 0, ajuda: "Combustível, pneus, manutenção, lubrificantes." },
    { id: "km", rotulo: "Quilômetros rodados no período", unidade: "km", minExclusivo: 0 },
    { id: "entregas", rotulo: "Entregas realizadas (opcional)", unidade: "entregas", min: 0, inteiro: true, opcional: true },
    { id: "peso", rotulo: "Peso transportado (opcional)", unidade: "kg", min: 0, opcional: true },
  ],
  formula: ["Custo variável = Custo variável por km × km rodados", "Custo total = Custos fixos + Custo variável", "Custo por km = Custo total ÷ km", "Custo por entrega = Custo total ÷ Entregas", "Custo por kg = Custo total ÷ Peso transportado"],
  premissas: ["Custos fixos não mudam com a distância rodada no período; os variáveis crescem com cada km.", "Todos os valores se referem ao mesmo período e à mesma frota ou rota."],
  explicacao: "Separar custos fixos e variáveis mostra quanto a frota custa parada e quanto custa cada km rodado. Os custos unitários permitem comparar com o frete cobrado por uma transportadora e decidir entre frota própria e terceirizada.",
  exemplo: { descricao: "Frota com R$ 18.000 de custos fixos no mês, R$ 2,50 por km, 6.000 km rodados, 400 entregas e 120.000 kg transportados.", entrada: { fixo: "18000", variavelKm: "2,5", km: "6000", entregas: "400", peso: "120000" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ballou, REF.ntc] },
  verificacao: [{ descricao: "Exemplo da tela", entrada: { fixo: "18000", variavelKm: "2,5", km: "6000", entregas: "400", peso: "120000" }, esperado: { "Custo variável": 15000, "Custo total": 33000, "Custo por km": 5.5, "Custo por entrega": 82.5, "Custo por kg": 0.28 } }],
  calcular: (v) => {
    const variavel = n(v.variavelKm) * n(v.km);
    const total = n(v.fixo) + variavel;
    const linhas: LinhaResultado[] = [
      { rotulo: "Custo variável", valor: arredondar(variavel, 2), unidade: "R$" },
      { rotulo: "Custo total", valor: arredondar(total, 2), unidade: "R$", destaque: true },
      { rotulo: "Custo por km", valor: arredondar(total / n(v.km), 2), unidade: "R$ por km" },
    ];
    if (v.entregas !== undefined && n(v.entregas) > 0) linhas.push({ rotulo: "Custo por entrega", valor: arredondar(total / n(v.entregas), 2), unidade: "R$ por entrega" });
    if (v.peso !== undefined && n(v.peso) > 0) linhas.push({ rotulo: "Custo por kg", valor: arredondar(total / n(v.peso), 2), unidade: "R$ por kg" });
    const pctFixo = total > 0 ? (n(v.fixo) / total) * 100 : 0;
    return {
      ok: true,
      tom: "neutro",
      linhas,
      interpretacao: [
        `O custo total no período é ${reais(total)}, sendo ${formatarNumero(pctFixo, 1)}% fixo.`,
        pctFixo > 50 ? "A maior parte é custo fixo: rodar mais com a mesma frota reduz o custo por km." : "A maior parte é custo variável: rotas mais curtas e manutenção em dia reduzem o custo.",
      ],
    };
  },
};

export const frete: Calculadora = {
  slug: "frete",
  titulo: "Frete",
  categoria: "transportes",
  resumo: "Estimativa de frete rodoviário fracionado: peso taxável, frete-peso, ad valorem e taxas.",
  campos: [
    { id: "pesoReal", rotulo: "Peso real da carga", unidade: "kg", minExclusivo: 0 },
    { id: "volume", rotulo: "Volume da carga", unidade: "m³", min: 0, ajuda: "Comprimento × largura × altura de cada volume, somados." },
    { id: "fator", rotulo: "Fator de cubagem", unidade: "kg por m³", min: 0, ajuda: "Definido na tabela da transportadora. Confirme o valor com ela." },
    { id: "tarifa", rotulo: "Tarifa por kg", unidade: "R$ por kg", min: 0, ajuda: "Da tabela da transportadora para a faixa de peso e o destino." },
    { id: "valorNota", rotulo: "Valor da mercadoria (nota fiscal)", unidade: "R$", min: 0 },
    { id: "adValorem", rotulo: "Ad valorem", unidade: "% do valor da nota", min: 0, max: 100 },
    { id: "taxas", rotulo: "Taxas fixas (opcional)", unidade: "R$", min: 0, opcional: true, ajuda: "Ex.: despacho, pedágio, gerenciamento de risco." },
    { id: "minimo", rotulo: "Frete mínimo (opcional)", unidade: "R$", min: 0, opcional: true },
  ],
  formula: [
    "Peso cubado = Volume × Fator de cubagem",
    "Peso taxável = o maior entre peso real e peso cubado",
    "Frete-peso = Peso taxável × Tarifa por kg",
    "Ad valorem = Valor da mercadoria × Percentual",
    "Frete total = Frete-peso + Ad valorem + Taxas (respeitando o frete mínimo)",
  ],
  premissas: [
    "Estimativa: a tabela, o fator de cubagem, as faixas de peso e as taxas são definidos por cada transportadora.",
    "Não inclui impostos (ICMS ou ISS) nem taxas específicas de cada região; consulte a cotação oficial.",
  ],
  explicacao: "Carga leve e volumosa ocupa espaço no caminhão; por isso cobra-se pelo maior entre o peso real e o peso cubado. Ao frete-peso somam-se o ad valorem (percentual do valor da mercadoria, ligado ao risco) e as taxas fixas. Use para comparar cotações e ver o efeito da embalagem no frete.",
  exemplo: { descricao: "Carga de 180 kg em 1,2 m³, fator de cubagem de 300 kg/m³, tarifa de R$ 0,90/kg, mercadoria de R$ 25.000 com ad valorem de 0,3% e R$ 45 de taxas.", entrada: { pesoReal: "180", volume: "1,2", fator: "300", tarifa: "0,90", valorNota: "25000", adValorem: "0,3", taxas: "45" }, ficticio: true },
  fonte: { tipo: "complementar", referencias: [REF.ntc, REF.ballou] },
  verificacao: [
    { descricao: "Exemplo da tela (cobra pelo peso cubado)", entrada: { pesoReal: "180", volume: "1,2", fator: "300", tarifa: "0,90", valorNota: "25000", adValorem: "0,3", taxas: "45" }, esperado: { "Peso cubado": 360, "Peso taxável": 360, "Frete-peso": 324, "Ad valorem": 75, "Frete total": 444 } },
    { descricao: "Frete mínimo aplicado", entrada: { pesoReal: "10", volume: "0", fator: "300", tarifa: "1", valorNota: "100", adValorem: "1", minimo: "50" }, esperado: { "Frete total": 50 } },
  ],
  calcular: (v) => {
    const cubado = n(v.volume) * n(v.fator);
    const taxavel = Math.max(n(v.pesoReal), cubado);
    const fretePeso = taxavel * n(v.tarifa);
    const adv = n(v.valorNota) * (n(v.adValorem) / 100);
    const calculado = fretePeso + adv + opt(v.taxas);
    const minimo = v.minimo !== undefined && calculado < n(v.minimo);
    const total = minimo ? n(v.minimo) : calculado;
    const linhas: LinhaResultado[] = [
      { rotulo: "Peso cubado", valor: arredondar(cubado, 2), unidade: "kg" },
      { rotulo: "Peso taxável", valor: arredondar(taxavel, 2), unidade: "kg" },
      { rotulo: "Frete-peso", valor: arredondar(fretePeso, 2), unidade: "R$" },
      { rotulo: "Ad valorem", valor: arredondar(adv, 2), unidade: "R$" },
      { rotulo: "Frete total", valor: arredondar(total, 2), unidade: "R$", destaque: true },
      { rotulo: "Frete sobre o valor da mercadoria", valor: n(v.valorNota) > 0 ? arredondar((total / n(v.valorNota)) * 100, 2) : "—", unidade: n(v.valorNota) > 0 ? "%" : undefined },
    ];
    const interpretacao = [
      cubado > n(v.pesoReal) ? `A carga é volumosa: cobra-se pelo peso cubado (${formatarNumero(cubado)} kg), não pelo real (${formatarNumero(n(v.pesoReal))} kg). Uma embalagem menor pode reduzir o frete.` : "Cobra-se pelo peso real, que é maior que o cubado.",
      minimo ? `O valor calculado (${reais(calculado)}) ficou abaixo do frete mínimo; vale o mínimo de ${reais(total)}.` : `Frete estimado: ${reais(total)}. Confirme com a cotação da transportadora.`,
    ];
    return { ok: true, tom: "neutro", linhas, interpretacao };
  },
};
