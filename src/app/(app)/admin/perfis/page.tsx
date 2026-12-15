import { Fragment } from "react";
import type { Metadata } from "next";
import { exigirEmpresa } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { PERMISSOES, TODAS_PERMISSOES } from "@/lib/acesso/permissoes";
import { podeAlterarPermissao } from "@/lib/acesso/regras-admin";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao } from "@/components/ui/cartao";
import { Aviso } from "@/components/ui/aviso";
import { CaixaPermissao } from "./caixa-permissao";

export const metadata: Metadata = { title: "Perfis e permissões" };

export default async function Perfis() {
  const ctx = await exigirEmpresa("admin:perfis");
  const papeis = await db.papel.findMany({
    where: { empresaId: ctx.empresa.id, ativo: true },
    include: { permissoes: { include: { permissao: true } }, _count: { select: { vinculos: { where: { ativo: true } } } } },
    orderBy: { criadoEm: "asc" },
  });
  const grupos = [...new Set(TODAS_PERMISSOES.map((p) => PERMISSOES[p].grupo))];

  return (
    <>
      <TituloPagina titulo="Perfis e permissões" descricao="Marque o que cada perfil pode fazer. A mudança vale na próxima página que a pessoa abrir." />
      <div className="mb-4">
        <Aviso tom="info">O perfil Administrador sempre mantém as permissões de gerir usuários e perfis, para a empresa não ficar sem administração.</Aviso>
      </div>
      <Cartao className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Permissões por perfil</caption>
          <thead>
            <tr className="border-b border-borda bg-superficie-2">
              <th scope="col" className="px-4 py-3 text-left font-semibold">Permissão</th>
              {papeis.map((p) => (
                <th key={p.id} scope="col" className="px-3 py-3 text-center font-semibold">
                  {p.nome}
                  <span className="block text-xs font-normal text-texto-suave">{p._count.vinculos} usuário(s)</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <Fragment key={g}>
                <tr className="bg-superficie-2/60">
                  <th colSpan={papeis.length + 1} scope="colgroup" className="px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-texto-suave">{g}</th>
                </tr>
                {TODAS_PERMISSOES.filter((k) => PERMISSOES[k].grupo === g).map((k) => (
                  <tr key={k} className="border-b border-borda last:border-0">
                    <th scope="row" className="px-4 py-2 text-left font-normal">{PERMISSOES[k].descricao}</th>
                    {papeis.map((p) => {
                      const marcado = p.permissoes.some((pp) => pp.permissao.chave === k);
                      const bloqueado = marcado && !podeAlterarPermissao(p.chave, k, false);
                      return (
                        <td key={p.id} className="px-3 py-1 text-center">
                          <CaixaPermissao papelId={p.id} permissao={k} marcado={marcado} bloqueado={bloqueado} rotulo={`${PERMISSOES[k].descricao} para ${p.nome}`} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Cartao>
    </>
  );
}
