import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

type Registro = {
  empresaId?: string | null;
  usuarioId?: string | null;
  acao: string;
  descricao: string;
  entidade?: string;
  entidadeId?: string;
  detalhes?: Prisma.InputJsonValue;
  ip?: string | null;
};

/** Grava um registro de auditoria. Nunca interrompe a operação principal se falhar. */
export async function registrarAuditoria(r: Registro) {
  try {
    await db.registroAuditoria.create({ data: { ...r } });
  } catch (erro) {
    console.error("[auditoria] falha ao registrar", r.acao, erro);
  }
}
