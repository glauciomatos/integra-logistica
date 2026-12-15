"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { esquemaLogin } from "@/lib/validacao/esquemas";
import { conferirSenha, obterHashFalso } from "@/lib/auth/senha";
import { criarSessao, encerrarSessao, ipDaRequisicao, lerSessao } from "@/lib/auth/sessao";
import { calcularBloqueio, estaBloqueado, MINUTOS_BLOQUEIO } from "@/lib/auth/bloqueio";
import { registrarAuditoria } from "@/lib/auditoria";
import { errosDoZod, type ResultadoAcao } from "./tipos";

const MSG_INVALIDO = "E-mail ou senha incorretos.";

export async function entrar(dados: unknown): Promise<ResultadoAcao> {
  const v = esquemaLogin.safeParse(dados);
  if (!v.success) return { ok: false, erros: errosDoZod(v.error.issues) };

  const { email, senha } = v.data;
  const ip = await ipDaRequisicao();
  const agora = new Date();
  const usuario = await db.usuario.findUnique({ where: { email } });

  if (!usuario || !usuario.ativo) {
    await conferirSenha(senha, await obterHashFalso()); // mesmo tempo de resposta
    await registrarAuditoria({ acao: "login.falha", descricao: "Tentativa de login com e-mail não cadastrado ou inativo", ip });
    return { ok: false, mensagem: MSG_INVALIDO };
  }

  if (estaBloqueado(usuario.bloqueadoAte, agora)) {
    return { ok: false, mensagem: `Acesso bloqueado temporariamente por excesso de tentativas. Tente de novo em até ${MINUTOS_BLOQUEIO} minutos.` };
  }

  const confere = await conferirSenha(senha, usuario.senhaHash);
  if (!confere) {
    const b = calcularBloqueio(usuario.tentativasFalhas, agora);
    await db.usuario.update({ where: { id: usuario.id }, data: { tentativasFalhas: b.tentativas, bloqueadoAte: b.bloqueadoAte } });
    await registrarAuditoria({ usuarioId: usuario.id, acao: "login.falha", descricao: "Senha incorreta", ip });
    return { ok: false, mensagem: b.bloqueadoAte ? `Acesso bloqueado por ${MINUTOS_BLOQUEIO} minutos após várias tentativas.` : MSG_INVALIDO };
  }

  const vinculo = await db.vinculo.findFirst({
    where: { usuarioId: usuario.id, ativo: true, empresa: { ativo: true } },
    orderBy: { criadoEm: "asc" },
  });

  await db.usuario.update({ where: { id: usuario.id }, data: { tentativasFalhas: 0, bloqueadoAte: null, ultimoAcesso: agora } });
  await criarSessao(usuario.id, vinculo?.empresaId ?? null);
  await registrarAuditoria({ usuarioId: usuario.id, empresaId: vinculo?.empresaId, acao: "login.sucesso", descricao: "Entrou na plataforma", ip });

  return { ok: true };
}

export async function sair() {
  const sessao = await lerSessao();
  if (sessao) {
    await registrarAuditoria({ usuarioId: sessao.usuarioId, empresaId: sessao.empresaAtivaId, acao: "logout", descricao: "Saiu da plataforma" });
  }
  await encerrarSessao();
  redirect("/login");
}
