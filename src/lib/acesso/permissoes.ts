// Catálogo de permissões e perfis padrão. Arquivo puro (sem acesso a banco) para poder ser testado.

export const PERMISSOES = {
  "gestao:ler": { grupo: "Gestão logística", descricao: "Consultar módulos de gestão logística" },
  "gestao:registrar": { grupo: "Gestão logística", descricao: "Registrar movimentações e operações" },
  "gestao:aprovar": { grupo: "Gestão logística", descricao: "Aprovar ajustes de estoque e divergências" },
  "ferramentas:usar": { grupo: "Ferramentas", descricao: "Usar calculadoras, indicadores, checklists e modelos" },
  "relatorios:operacionais": { grupo: "Relatórios", descricao: "Ver relatórios operacionais" },
  "relatorios:gerenciais": { grupo: "Relatórios", descricao: "Ver relatórios gerenciais e exportar" },
  "aprendizagem:usar": { grupo: "Aprendizagem", descricao: "Estudar, fazer exercícios e avaliações" },
  "laboratorio:usar": { grupo: "Aprendizagem", descricao: "Usar o laboratório de simulações (dados fictícios)" },
  "conteudos:gerir": { grupo: "Administração", descricao: "Criar e editar conteúdos de aprendizagem" },
  "admin:usuarios": { grupo: "Administração", descricao: "Gerenciar usuários e vínculos" },
  "admin:perfis": { grupo: "Administração", descricao: "Gerenciar perfis e permissões" },
  "admin:configuracoes": { grupo: "Administração", descricao: "Alterar configurações da empresa" },
} as const;

export type ChavePermissao = keyof typeof PERMISSOES;

export const TODAS_PERMISSOES = Object.keys(PERMISSOES) as ChavePermissao[];

export type ChavePapel = "administrador" | "gestor" | "profissional" | "estudante";

export const PAPEIS_PADRAO: Record<ChavePapel, { nome: string; descricao: string; permissoes: ChavePermissao[] }> = {
  administrador: {
    nome: "Administrador",
    descricao: "Gerencia a plataforma, usuários, permissões e conteúdos.",
    permissoes: TODAS_PERMISSOES,
  },
  gestor: {
    nome: "Gestor",
    descricao: "Acompanha a operação, indicadores e relatórios gerenciais.",
    permissoes: [
      "gestao:ler",
      "gestao:registrar",
      "gestao:aprovar",
      "ferramentas:usar",
      "relatorios:operacionais",
      "relatorios:gerenciais",
      "aprendizagem:usar",
      "laboratorio:usar",
    ],
  },
  profissional: {
    nome: "Profissional de logística",
    descricao: "Registra e consulta operações autorizadas e usa as ferramentas técnicas.",
    permissoes: [
      "gestao:ler",
      "gestao:registrar",
      "ferramentas:usar",
      "relatorios:operacionais",
      "aprendizagem:usar",
      "laboratorio:usar",
    ],
  },
  estudante: {
    nome: "Estudante",
    descricao: "Acessa a biblioteca, trilhas, exercícios, simulações e avaliações.",
    permissoes: ["ferramentas:usar", "aprendizagem:usar", "laboratorio:usar"],
  },
};

export function temPermissao(concedidas: readonly string[], exigida: ChavePermissao | ChavePermissao[] | undefined) {
  if (!exigida) return true;
  const lista = Array.isArray(exigida) ? exigida : [exigida];
  // Basta uma das permissões listadas.
  return lista.some((p) => concedidas.includes(p));
}
