"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigirEmpresa } from "@/lib/auth/contexto";
import { gerarHashSenha } from "@/lib/auth/senha";
import { esquemaEmpresa, esquemaNovoUsuario } from "@/lib/validacao/esquemas";
import { PERMISSOES } from "@/lib/acesso/permissoes";
import { podeAlterarPermissao, podeAlterarVinculo } from "@/lib/acesso/regras-admin";
import { registrarAuditoria } from "@/lib/auditoria";
import { errosDoZod, type ResultadoAcao } from "./tipos";

export async function criarUsuario(dados: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirEmpresa("admin:usuarios");
  const v = esquemaNovoUsuario.safeParse(dados);
  if (!v.success) return { ok: false, erros: errosDoZod(v.error.issues) };
  const { nome, email, senha, papelId } = v.data;

  const papel = await db.papel.findFirst({ where: { id: papelId, empresaId: ctx.empresa.id, ativo: true } });
  if (!papel) return { ok: false, erros: { papelId: "Perfil inválido para esta empresa." } };

  const existente = await db.usuario.findUnique({ where: { email }, include: { vinculos: { where: { empresaId: ctx.empresa.id } } } });
  if (existente?.vinculos.length) return { ok: false, erros: { email: "Este e-mail já está vinculado a esta empresa." } };

  const usuario =
    existente ?? (await db.usuario.create({ data: { nome, email, senhaHash: await gerarHashSenha(senha) } }));

  await db.$transaction([
    db.vinculo.create({ data: { usuarioId: usuario.id, empresaId: ctx.empresa.id, papelId: papel.id } }),
    db.notificacao.create({
      data: { usuarioId: usuario.id, empresaId: ctx.empresa.id, tipo: "info", titulo: "Bem-vindo à plataforma", mensagem: `Você foi vinculado à empresa ${ctx.empresa.nome} com o perfil ${papel.nome}.` },
    }),
  ]);
  await registrarAuditoria({
    empresaId: ctx.empresa.id,
    usuarioId: ctx.usuario.id,
    acao: "usuario.criar",
    entidade: "usuario",
    entidadeId: usuario.id,
    descricao: existente ? `Vinculou ${usuario.nome} à empresa` : `Cadastrou o usuário ${usuario.nome}`,
    detalhes: { papel: papel.chave },
  });
  revalidatePath("/admin/usuarios");
  return {
    ok: true,
    mensagem: existente
      ? "Este e-mail já tinha conta: o usuário foi vinculado à empresa e mantém a senha dele."
      : "Usuário cadastrado. Informe a senha inicial a ele por um canal seguro.",
  };
}

export async function alterarStatusVinculo(vinculoId: unknown, ativo: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirEmpresa("admin:usuarios");
  if (typeof vinculoId !== "string" || typeof ativo !== "boolean") return { ok: false, mensagem: "Dados inválidos." };
  const vinculo = await db.vinculo.findFirst({ where: { id: vinculoId, empresaId: ctx.empresa.id }, include: { usuario: true } });
  if (!vinculo) return { ok: false, mensagem: "Usuário não encontrado nesta empresa." };
  if (!podeAlterarVinculo(vinculo.usuarioId, ctx.usuario.id)) return { ok: false, mensagem: "Você não pode inativar o seu próprio acesso." };

  await db.vinculo.update({ where: { id: vinculo.id }, data: { ativo } });
  if (!ativo) {
    // Encerra sessões que estavam usando esta empresa.
    await db.sessao.deleteMany({ where: { usuarioId: vinculo.usuarioId, empresaAtivaId: ctx.empresa.id } });
  }
  await registrarAuditoria({
    empresaId: ctx.empresa.id,
    usuarioId: ctx.usuario.id,
    acao: ativo ? "usuario.ativar" : "usuario.inativar",
    entidade: "usuario",
    entidadeId: vinculo.usuarioId,
    descricao: `${ativo ? "Reativou" : "Inativou"} o acesso de ${vinculo.usuario.nome}`,
  });
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function alterarPapelVinculo(vinculoId: unknown, papelId: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirEmpresa("admin:usuarios");
  if (typeof vinculoId !== "string" || typeof papelId !== "string") return { ok: false, mensagem: "Dados inválidos." };
  const [vinculo, papel] = await Promise.all([
    db.vinculo.findFirst({ where: { id: vinculoId, empresaId: ctx.empresa.id }, include: { usuario: true } }),
    db.papel.findFirst({ where: { id: papelId, empresaId: ctx.empresa.id, ativo: true } }),
  ]);
  if (!vinculo || !papel) return { ok: false, mensagem: "Usuário ou perfil não encontrado nesta empresa." };
  if (!podeAlterarVinculo(vinculo.usuarioId, ctx.usuario.id)) return { ok: false, mensagem: "Você não pode mudar o seu próprio perfil." };

  await db.$transaction([
    db.vinculo.update({ where: { id: vinculo.id }, data: { papelId: papel.id } }),
    db.notificacao.create({
      data: { usuarioId: vinculo.usuarioId, empresaId: ctx.empresa.id, tipo: "info", titulo: "Seu perfil mudou", mensagem: `Seu perfil em ${ctx.empresa.nome} agora é ${papel.nome}.` },
    }),
  ]);
  await registrarAuditoria({
    empresaId: ctx.empresa.id,
    usuarioId: ctx.usuario.id,
    acao: "usuario.perfil",
    entidade: "usuario",
    entidadeId: vinculo.usuarioId,
    descricao: `Mudou o perfil de ${vinculo.usuario.nome} para ${papel.nome}`,
  });
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function alternarPermissao(papelId: unknown, permissao: unknown, conceder: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirEmpresa("admin:perfis");
  if (typeof papelId !== "string" || typeof permissao !== "string" || typeof conceder !== "boolean" || !(permissao in PERMISSOES)) {
    return { ok: false, mensagem: "Dados inválidos." };
  }
  const papel = await db.papel.findFirst({ where: { id: papelId, empresaId: ctx.empresa.id } });
  if (!papel) return { ok: false, mensagem: "Perfil não encontrado nesta empresa." };
  if (!podeAlterarPermissao(papel.chave, permissao, conceder)) {
    return { ok: false, mensagem: "O perfil Administrador precisa manter as permissões de usuários e perfis." };
  }
  const perm = await db.permissao.findUniqueOrThrow({ where: { chave: permissao } });
  if (conceder) {
    await db.papelPermissao.upsert({
      where: { papelId_permissaoId: { papelId: papel.id, permissaoId: perm.id } },
      update: {},
      create: { papelId: papel.id, permissaoId: perm.id },
    });
  } else {
    await db.papelPermissao.deleteMany({ where: { papelId: papel.id, permissaoId: perm.id } });
  }
  await registrarAuditoria({
    empresaId: ctx.empresa.id,
    usuarioId: ctx.usuario.id,
    acao: "perfil.permissoes",
    entidade: "papel",
    entidadeId: papel.id,
    descricao: `${conceder ? "Concedeu" : "Retirou"} "${PERMISSOES[permissao as keyof typeof PERMISSOES].descricao}" do perfil ${papel.nome}`,
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function atualizarEmpresa(dados: unknown): Promise<ResultadoAcao> {
  const ctx = await exigirEmpresa("admin:configuracoes");
  const v = esquemaEmpresa.safeParse(dados);
  if (!v.success) return { ok: false, erros: errosDoZod(v.error.issues) };
  const documento = v.data.documento || null;
  if (documento) {
    const outra = await db.empresa.findFirst({ where: { documento, NOT: { id: ctx.empresa.id } } });
    if (outra) return { ok: false, erros: { documento: "Este CNPJ já está cadastrado em outra empresa." } };
  }
  await db.empresa.update({ where: { id: ctx.empresa.id }, data: { nome: v.data.nome, documento } });
  await registrarAuditoria({ empresaId: ctx.empresa.id, usuarioId: ctx.usuario.id, acao: "empresa.atualizar", entidade: "empresa", entidadeId: ctx.empresa.id, descricao: "Atualizou os dados da empresa" });
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Dados da empresa salvos." };
}
