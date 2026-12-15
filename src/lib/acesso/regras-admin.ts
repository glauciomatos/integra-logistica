// Regras de proteção contra perda de acesso administrativo (puras, testadas).
import type { ChavePermissao } from "./permissoes";

export const PERMISSOES_PROTEGIDAS_ADMIN: ChavePermissao[] = ["admin:usuarios", "admin:perfis"];

/** O papel "administrador" nunca pode perder as permissões de gerir usuários e perfis. */
export function podeAlterarPermissao(chavePapel: string, permissao: string, concedendo: boolean) {
  if (concedendo) return true;
  return !(chavePapel === "administrador" && (PERMISSOES_PROTEGIDAS_ADMIN as string[]).includes(permissao));
}

/** Ninguém inativa o próprio acesso nem muda o próprio perfil (evita se trancar fora). */
export function podeAlterarVinculo(usuarioAlvoId: string, usuarioAtualId: string) {
  return usuarioAlvoId !== usuarioAtualId;
}
