import type { Metadata } from "next";
import { exigirEmpresa } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { formatarDataHora } from "@/lib/utils";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao, CabecalhoCartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { FormularioNovoUsuario } from "./formulario-novo";
import { AcoesVinculo } from "./acoes-vinculo";

export const metadata: Metadata = { title: "Usuários" };

export default async function Usuarios() {
  const ctx = await exigirEmpresa("admin:usuarios");
  const [vinculos, papeis] = await Promise.all([
    db.vinculo.findMany({
      where: { empresaId: ctx.empresa.id },
      include: { usuario: true, papel: true },
      orderBy: [{ ativo: "desc" }, { usuario: { nome: "asc" } }],
    }),
    db.papel.findMany({ where: { empresaId: ctx.empresa.id, ativo: true }, orderBy: { criadoEm: "asc" } }),
  ]);
  const opcoesPapel = papeis.map((p) => ({ id: p.id, nome: p.nome }));

  return (
    <>
      <TituloPagina titulo="Usuários" descricao={`Pessoas com acesso à empresa ${ctx.empresa.nome}.`} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Cartao className="xl:col-span-2">
          <CabecalhoCartao titulo={`${vinculos.length} usuário(s)`} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-borda text-left text-texto-suave">
                  <th className="py-2 pr-3 font-semibold">Nome</th>
                  <th className="py-2 pr-3 font-semibold">Perfil</th>
                  <th className="py-2 pr-3 font-semibold">Situação</th>
                  <th className="py-2 pr-3 font-semibold">Último acesso</th>
                  <th className="py-2 font-semibold"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {vinculos.map((v) => {
                  const proprio = v.usuarioId === ctx.usuario.id;
                  return (
                    <tr key={v.id} className="border-b border-borda last:border-0">
                      <td className="py-3 pr-3">
                        <p className="font-semibold">{v.usuario.nome}{proprio ? " (você)" : ""}</p>
                        <p className="text-xs text-texto-suave">{v.usuario.email}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <AcoesVinculo tipo="papel" vinculoId={v.id} papelId={v.papelId} papeis={opcoesPapel} desabilitado={proprio} nomeUsuario={v.usuario.nome} />
                      </td>
                      <td className="py-3 pr-3">{v.ativo ? <Selo tom="ok">Ativo</Selo> : <Selo tom="critico">Inativo</Selo>}</td>
                      <td className="py-3 pr-3 text-texto-suave">{v.usuario.ultimoAcesso ? formatarDataHora(v.usuario.ultimoAcesso) : "Nunca"}</td>
                      <td className="py-3 text-right">
                        {proprio ? null : <AcoesVinculo tipo="status" vinculoId={v.id} ativo={v.ativo} nomeUsuario={v.usuario.nome} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Cartao>
        <Cartao>
          <CabecalhoCartao titulo="Cadastrar usuário" />
          <FormularioNovoUsuario papeis={opcoesPapel} />
        </Cartao>
      </div>
    </>
  );
}
