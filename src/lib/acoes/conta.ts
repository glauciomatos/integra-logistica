"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigirContexto } from "@/lib/auth/contexto";
import { esquemaAlterarSenha, esquemaTema } from "@/lib/validacao/esquemas";
import { conferirSenha, gerarHashSenha } from "@/lib/auth/senha";
import { registrarAuditoria } from "@/lib/auditoria";
import { errosDoZod, type ResultadoAcao } from "./tipos";

export async function salvarTema(tema: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirContexto();
  const v = esquemaTema.safeParse(tema);
  if (!v.success) return { ok: false, mensagem: "Tema inválido." };
  await db.usuario.update({ where: { id: ctx.usuario.id }, data: { tema: v.data } });
  (await cookies()).set("tema", v.data, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Tema atualizado." };
}

export async function trocarEmpresa(empresaId: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirContexto();
  if (typeof empresaId !== "string" || !ctx.empresas.some((e) => e.id === empresaId)) {
    return { ok: false, mensagem: "Você não tem acesso a essa empresa." };
  }
  await db.sessao.update({ where: { id: ctx.sessaoId }, data: { empresaAtivaId: empresaId } });
  await registrarAuditoria({ usuarioId: ctx.usuario.id, empresaId, acao: "empresa.trocar", descricao: "Trocou a empresa ativa" });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function marcarNotificacoesLidas(): Promise<ResultadoAcao> {
  const ctx = await exigirContexto();
  await db.notificacao.updateMany({ where: { usuarioId: ctx.usuario.id, lidaEm: null }, data: { lidaEm: new Date() } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function alternarFavorito(chave: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirContexto();
  if (typeof chave !== "string" || chave.length > 80) return { ok: false, mensagem: "Item inválido." };
  const existente = await db.favorito.findUnique({ where: { usuarioId_chave: { usuarioId: ctx.usuario.id, chave } } });
  if (existente) await db.favorito.delete({ where: { id: existente.id } });
  else await db.favorito.create({ data: { usuarioId: ctx.usuario.id, chave } });
  revalidatePath("/");
  return { ok: true };
}

export async function alterarSenha(dados: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirContexto();
  const v = esquemaAlterarSenha.safeParse(dados);
  if (!v.success) return { ok: false, erros: errosDoZod(v.error.issues) };
  const usuario = await db.usuario.findUniqueOrThrow({ where: { id: ctx.usuario.id } });
  if (!(await conferirSenha(v.data.atual, usuario.senhaHash))) {
    return { ok: false, erros: { atual: "Senha atual incorreta." } };
  }
  await db.$transaction([
    db.usuario.update({ where: { id: usuario.id }, data: { senhaHash: await gerarHashSenha(v.data.nova) } }),
    // Encerra as outras sessões abertas; mantém só a atual.
    db.sessao.deleteMany({ where: { usuarioId: usuario.id, NOT: { id: ctx.sessaoId } } }),
    db.notificacao.create({
      data: { usuarioId: usuario.id, empresaId: ctx.empresa?.id, tipo: "atencao", titulo: "Senha alterada", mensagem: "Sua senha foi alterada e os outros acessos abertos foram encerrados. Se não foi você, fale com o administrador." },
    }),
  ]);
  await registrarAuditoria({ usuarioId: usuario.id, empresaId: ctx.empresa?.id, acao: "usuario.senha", descricao: "Alterou a própria senha" });
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Senha alterada com sucesso." };
}
