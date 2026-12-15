// Tradução das ações registradas na auditoria para rótulos legíveis (pura, testada).
type Tom = "neutro" | "destaque" | "ok" | "atencao" | "critico";

const MAPA: Record<string, { rotulo: string; tom: Tom }> = {
  "login.sucesso": { rotulo: "Acesso", tom: "ok" },
  "login.falha": { rotulo: "Falha de acesso", tom: "critico" },
  logout: { rotulo: "Saída", tom: "neutro" },
  "empresa.trocar": { rotulo: "Empresa", tom: "destaque" },
  "empresa.atualizar": { rotulo: "Configuração", tom: "destaque" },
  "usuario.criar": { rotulo: "Usuário", tom: "destaque" },
  "usuario.ativar": { rotulo: "Usuário", tom: "ok" },
  "usuario.inativar": { rotulo: "Usuário", tom: "atencao" },
  "usuario.perfil": { rotulo: "Perfil", tom: "destaque" },
  "usuario.senha": { rotulo: "Senha", tom: "atencao" },
  "perfil.permissoes": { rotulo: "Permissões", tom: "atencao" },
};

export function descreverAcao(acao: string): { rotulo: string; tom: Tom } {
  return MAPA[acao] ?? { rotulo: "Registro", tom: "neutro" };
}
