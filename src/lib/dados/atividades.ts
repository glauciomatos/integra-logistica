import "server-only";
import { db } from "@/lib/db";
import type { Contexto } from "@/lib/auth/contexto";
import { temPermissao } from "@/lib/acesso/permissoes";

/** Quem vê a atividade de toda a empresa: gestores e administradores. Os demais veem só a própria. */
export function veAtividadeDaEmpresa(ctx: Contexto) {
  return !!ctx.empresa && temPermissao(ctx.permissoes, ["gestao:aprovar", "admin:usuarios"]);
}

export async function listarAtividades(ctx: Contexto, limite = 20, desde?: Date) {
  const where = veAtividadeDaEmpresa(ctx)
    ? { empresaId: ctx.empresa!.id }
    : { usuarioId: ctx.usuario.id };
  const registros = await db.registroAuditoria.findMany({
    where: { ...where, ...(desde ? { criadoEm: { gte: desde } } : {}) },
    orderBy: { criadoEm: "desc" },
    take: limite,
    include: { usuario: { select: { nome: true } } },
  });
  return registros.map((r) => ({ id: r.id, acao: r.acao, descricao: r.descricao, criadoEm: r.criadoEm, usuario: r.usuario?.nome ?? null }));
}

export async function contarAtividades(ctx: Contexto, desde: Date) {
  const where = veAtividadeDaEmpresa(ctx) ? { empresaId: ctx.empresa!.id } : { usuarioId: ctx.usuario.id };
  return db.registroAuditoria.count({ where: { ...where, criadoEm: { gte: desde } } });
}
