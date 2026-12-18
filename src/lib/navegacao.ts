// Catálogo único de navegação: alimenta o menu lateral, a navegação inferior, a busca,
// a visão geral e as páginas "Em breve". Arquivo puro (testável).
import type { ChavePermissao } from "@/lib/acesso/permissoes";

export type Disponibilidade =
  | { tipo: "disponivel" }
  | { tipo: "em-breve"; etapa: number; fase: "MVP" | "Fase 2" };

export type ItemMenu = {
  chave: string;
  titulo: string;
  href: string;
  icone: string; // nome do ícone Lucide (mapeado em components/layout/icones.tsx)
  descricao: string;
  permissao?: ChavePermissao | ChavePermissao[];
  disponibilidade: Disponibilidade;
};

export type SecaoMenu = {
  chave: string;
  titulo: string;
  ambiente?: "gestao" | "ferramentas" | "aprendizagem";
  itens: ItemMenu[];
};

const ok: Disponibilidade = { tipo: "disponivel" };
const etapa = (n: number, fase: "MVP" | "Fase 2" = "MVP"): Disponibilidade => ({ tipo: "em-breve", etapa: n, fase });

export const MENU: SecaoMenu[] = [
  {
    chave: "inicio",
    titulo: "Início",
    itens: [
      { chave: "dashboard", titulo: "Dashboard", href: "/", icone: "LayoutDashboard", descricao: "Resumo do dia, atalhos e alertas.", disponibilidade: ok },
      { chave: "visao-geral", titulo: "Visão geral", href: "/visao-geral", icone: "Map", descricao: "Os três ambientes da plataforma e como se ligam.", disponibilidade: ok },
      { chave: "atividades", titulo: "Atividades recentes", href: "/atividades", icone: "ClockFading", descricao: "Registro das operações feitas na empresa.", disponibilidade: ok },
    ],
  },
  {
    chave: "gestao",
    titulo: "Gestão logística",
    ambiente: "gestao",
    itens: [
      { chave: "estoques", titulo: "Estoques", href: "/gestao/estoques", icone: "Boxes", descricao: "Produtos, categorias, entradas, saídas, saldo, estoque mínimo e alertas de reposição.", permissao: "gestao:ler", disponibilidade: etapa(5) },
      { chave: "armazenagem", titulo: "Armazenagem", href: "/gestao/armazenagem", icone: "Warehouse", descricao: "Endereços (rua, prédio, nível, posição), ocupação, transferências e inventário.", permissao: "gestao:ler", disponibilidade: etapa(5) },
      { chave: "recebimento", titulo: "Recebimento", href: "/gestao/recebimento", icone: "PackageCheck", descricao: "Nota × pedido, conferência cega, divergências e entrada no estoque.", permissao: "gestao:ler", disponibilidade: etapa(5) },
      { chave: "expedicao", titulo: "Expedição", href: "/gestao/expedicao", icone: "PackageOpen", descricao: "Pedidos, lista de separação, conferência, romaneio e lacre.", permissao: "gestao:ler", disponibilidade: etapa(5) },
      { chave: "transportes", titulo: "Transportes", href: "/gestao/transportes", icone: "Truck", descricao: "Veículos, transportadoras, entregas, custos e ocorrências.", permissao: "gestao:ler", disponibilidade: etapa(8, "Fase 2") },
      { chave: "compras", titulo: "Compras", href: "/gestao/compras", icone: "ShoppingCart", descricao: "Fornecedores e pedidos de compra ligados ao recebimento.", permissao: "gestao:ler", disponibilidade: etapa(5) },
      { chave: "distribuicao", titulo: "Distribuição", href: "/gestao/distribuicao", icone: "Route", descricao: "Pedidos de ponta a ponta, entregas, devoluções e ocorrências.", permissao: "gestao:ler", disponibilidade: etapa(8, "Fase 2") },
      { chave: "planejamento", titulo: "Planejamento operacional", href: "/gestao/planejamento", icone: "CalendarRange", descricao: "Metas dos indicadores, carga × capacidade (gargalos) e plano de ação 5W2H.", permissao: "gestao:ler", disponibilidade: etapa(8, "Fase 2") },
    ],
  },
  {
    chave: "ferramentas",
    titulo: "Ferramentas",
    ambiente: "ferramentas",
    itens: [
      { chave: "calculadoras", titulo: "Calculadoras", href: "/ferramentas/calculadoras", icone: "Calculator", descricao: "Calculadoras logísticas com fórmula, premissas, exemplo e fonte.", permissao: "ferramentas:usar", disponibilidade: etapa(2) },
      { chave: "indicadores", titulo: "Indicadores", href: "/ferramentas/indicadores", icone: "Gauge", descricao: "Biblioteca de KPIs: definição, fórmula, interpretação e ações.", permissao: "ferramentas:usar", disponibilidade: etapa(3) },
      { chave: "ferramentas-gestao", titulo: "Ferramentas de gestão", href: "/ferramentas/gestao", icone: "Workflow", descricao: "Curva ABC, matriz GUT, Ishikawa, 5W2H, PDCA e SWOT.", permissao: "ferramentas:usar", disponibilidade: etapa(8, "Fase 2") },
      { chave: "checklists", titulo: "Checklists", href: "/ferramentas/checklists", icone: "ListChecks", descricao: "Recebimento, descarga, cilindros, expedição e movimentação.", permissao: "ferramentas:usar", disponibilidade: etapa(5) },
      { chave: "modelos", titulo: "Modelos de documentos", href: "/ferramentas/modelos", icone: "FileText", descricao: "Ficha de conferência, inventário, ocorrências e plano de ação.", permissao: "ferramentas:usar", disponibilidade: etapa(5) },
    ],
  },
  {
    chave: "aprendizagem",
    titulo: "Aprendizagem",
    ambiente: "aprendizagem",
    itens: [
      { chave: "biblioteca", titulo: "Biblioteca técnica", href: "/aprendizagem/biblioteca", icone: "Library", descricao: "Conteúdos por área e glossário logístico.", permissao: "aprendizagem:usar", disponibilidade: etapa(4) },
      { chave: "trilhas", titulo: "Trilhas de aprendizagem", href: "/aprendizagem/trilhas", icone: "GraduationCap", descricao: "Trilhas por nível com objetivos, atividades e critérios de conclusão.", permissao: "aprendizagem:usar", disponibilidade: etapa(4) },
      { chave: "exercicios", titulo: "Exercícios", href: "/aprendizagem/exercicios", icone: "PencilLine", descricao: "Exercícios de cálculo e classificação com feedback.", permissao: "aprendizagem:usar", disponibilidade: etapa(4) },
      { chave: "avaliacoes", titulo: "Avaliações", href: "/aprendizagem/avaliacoes", icone: "ClipboardCheck", descricao: "Avaliações por módulo com rubrica e acompanhamento.", permissao: "aprendizagem:usar", disponibilidade: etapa(4) },
      { chave: "estudos-de-caso", titulo: "Estudos de caso", href: "/aprendizagem/estudos-de-caso", icone: "BriefcaseBusiness", descricao: "Situações-problema com decisões e feedback explicativo.", permissao: "aprendizagem:usar", disponibilidade: etapa(4) },
      { chave: "laboratorio", titulo: "Laboratório de simulações", href: "/aprendizagem/laboratorio", icone: "FlaskConical", descricao: "Cenários fictícios para testar decisões sem afetar dados reais.", permissao: "laboratorio:usar", disponibilidade: etapa(8, "Fase 2") },
    ],
  },
  {
    chave: "relatorios",
    titulo: "Relatórios",
    itens: [
      { chave: "rel-operacionais", titulo: "Relatórios operacionais", href: "/relatorios/operacionais", icone: "FileChartColumn", descricao: "Recebimentos, expedições, divergências e movimentações.", permissao: ["relatorios:operacionais", "relatorios:gerenciais"], disponibilidade: etapa(6) },
      { chave: "rel-gerenciais", titulo: "Relatórios gerenciais", href: "/relatorios/gerenciais", icone: "ChartPie", descricao: "Visão consolidada por período e metas.", permissao: "relatorios:gerenciais", disponibilidade: etapa(6) },
      { chave: "rel-indicadores", titulo: "Indicadores", href: "/relatorios/indicadores", icone: "TrendingUp", descricao: "Evolução dos indicadores da empresa.", permissao: ["relatorios:operacionais", "relatorios:gerenciais"], disponibilidade: etapa(6) },
      { chave: "exportacoes", titulo: "Exportações", href: "/relatorios/exportacoes", icone: "Download", descricao: "Exportação em PDF e planilha.", permissao: "relatorios:gerenciais", disponibilidade: etapa(6) },
    ],
  },
  {
    chave: "admin",
    titulo: "Administração",
    itens: [
      { chave: "usuarios", titulo: "Usuários", href: "/admin/usuarios", icone: "Users", descricao: "Cadastro de usuários e vínculo com a empresa.", permissao: "admin:usuarios", disponibilidade: ok },
      { chave: "perfis", titulo: "Perfis e permissões", href: "/admin/perfis", icone: "ShieldCheck", descricao: "O que cada perfil pode ver e fazer.", permissao: "admin:perfis", disponibilidade: ok },
      { chave: "configuracoes-empresa", titulo: "Configurações", href: "/admin/configuracoes", icone: "Settings", descricao: "Dados da empresa.", permissao: "admin:configuracoes", disponibilidade: ok },
      { chave: "conteudos", titulo: "Gestão de conteúdos", href: "/admin/conteudos", icone: "BookOpenText", descricao: "Cadastro dos conteúdos, trilhas e exercícios.", permissao: "conteudos:gerir", disponibilidade: etapa(4) },
    ],
  },
];

export const TODOS_ITENS: ItemMenu[] = MENU.flatMap((s) => s.itens);

export function itemPorHref(href: string): ItemMenu | undefined {
  return TODOS_ITENS.find((i) => i.href === href);
}

/** Filtra o menu pelas permissões do usuário, removendo seções que ficarem vazias. */
export function menuPermitido(concedidas: readonly string[]): SecaoMenu[] {
  return MENU.map((s) => ({
    ...s,
    itens: s.itens.filter((i) => {
      if (!i.permissao) return true;
      const lista = Array.isArray(i.permissao) ? i.permissao : [i.permissao];
      return lista.some((p) => concedidas.includes(p));
    }),
  })).filter((s) => s.itens.length > 0);
}

/** Primeira rota disponível que exige permissão: usada pela proteção de rotas. */
export function permissaoDaRota(pathname: string): ItemMenu | undefined {
  return TODOS_ITENS.filter((i) => i.href !== "/")
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
}
