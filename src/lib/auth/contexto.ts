import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { lerSessao } from "@/lib/auth/sessao";
import { temPermissao, type ChavePermissao } from "@/lib/acesso/permissoes";

export type Contexto = {
  sessaoId: string;
  usuario: { id: string; nome: string; email: string; tema: string };
  empresa: { id: string; nome: string; demonstracao: boolean } | null;
  papel: { id: string; chave: string; nome: string } | null;
  permissoes: string[];
  empresas: { id: string; nome: string }[];
};

/**
 * Camada de acesso: lê a sessão, a empresa ativa e as permissões do papel.
 * Memorizada por requisição. Retorna null se não houver sessão válida.
 */
export const obterContexto = cache(async (): Promise<Contexto | null> => {
  const sessao = await lerSessao();
  if (!sessao) return null;

  const vinculos = await db.vinculo.findMany({
    where: { usuarioId: sessao.usuarioId, ativo: true, empresa: { ativo: true } },
    include: {
      empresa: true,
      papel: { include: { permissoes: { include: { permissao: true } } } },
    },
    orderBy: { criadoEm: "asc" },
  });

  const vinculo = vinculos.find((v) => v.empresaId === sessao.empresaAtivaId) ?? vinculos[0] ?? null;

  return {
    sessaoId: sessao.id,
    usuario: { id: sessao.usuario.id, nome: sessao.usuario.nome, email: sessao.usuario.email, tema: sessao.usuario.tema },
    empresa: vinculo ? { id: vinculo.empresa.id, nome: vinculo.empresa.nome, demonstracao: vinculo.empresa.demonstracao } : null,
    papel: vinculo ? { id: vinculo.papel.id, chave: vinculo.papel.chave, nome: vinculo.papel.nome } : null,
    permissoes: vinculo && vinculo.papel.ativo ? vinculo.papel.permissoes.map((pp) => pp.permissao.chave) : [],
    empresas: vinculos.map((v) => ({ id: v.empresa.id, nome: v.empresa.nome })),
  };
});

/** Exige login. Use em páginas, actions e rotas. */
export async function exigirContexto() {
  const ctx = await obterContexto();
  if (!ctx) redirect("/login");
  return ctx;
}

/** Exige login e permissão. Sem permissão, leva à página de acesso negado. */
export async function exigirPermissao(permissao: ChavePermissao | ChavePermissao[]) {
  const ctx = await exigirContexto();
  if (!temPermissao(ctx.permissoes, permissao)) redirect("/acesso-negado");
  return ctx;
}

/** Exige empresa ativa (dados empresariais). Toda consulta deve filtrar por ctx.empresa.id. */
export async function exigirEmpresa(permissao: ChavePermissao | ChavePermissao[]) {
  const ctx = await exigirPermissao(permissao);
  if (!ctx.empresa) redirect("/acesso-negado");
  return ctx as Contexto & { empresa: NonNullable<Contexto["empresa"]> };
}
