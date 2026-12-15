// Resumo dos três ambientes para o dashboard e a visão geral (puro, testado).
import { MENU, type SecaoMenu } from "@/lib/navegacao";

export const AMBIENTES = [
  { chave: "gestao", titulo: "Gestão logística", resumo: "Controle da operação da empresa: estoque, armazenagem, recebimento, expedição, compras e transportes.", icone: "Boxes" },
  { chave: "ferramentas", titulo: "Ferramentas técnicas", resumo: "Calculadoras, indicadores, checklists e modelos para o trabalho do dia a dia.", icone: "Calculator" },
  { chave: "aprendizagem", titulo: "Aprendizagem", resumo: "Biblioteca, trilhas, exercícios, estudos de caso e laboratório de simulações.", icone: "GraduationCap" },
] as const;

export function resumoAmbiente(chave: string, menu: SecaoMenu[] = MENU) {
  const secao = menu.find((s) => s.ambiente === chave);
  const itens = secao?.itens ?? [];
  return {
    total: itens.length,
    disponiveis: itens.filter((i) => i.disponibilidade.tipo === "disponivel").length,
    proximaEtapa: itens
      .map((i) => (i.disponibilidade.tipo === "em-breve" ? i.disponibilidade.etapa : Infinity))
      .reduce((a, b) => Math.min(a, b), Infinity),
    acessivel: itens.length > 0,
  };
}
