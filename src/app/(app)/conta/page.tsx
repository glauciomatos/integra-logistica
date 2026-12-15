import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth/contexto";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao, CabecalhoCartao } from "@/components/ui/cartao";
import { FormularioSenha } from "./formulario-senha";

export const metadata: Metadata = { title: "Minha conta" };

export default async function MinhaConta() {
  const ctx = await exigirContexto();
  return (
    <>
      <TituloPagina titulo="Minha conta" />
      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <Cartao>
          <CabecalhoCartao titulo="Dados" />
          <dl className="space-y-3 text-sm">
            <div><dt className="text-texto-suave">Nome</dt><dd className="font-semibold">{ctx.usuario.nome}</dd></div>
            <div><dt className="text-texto-suave">E-mail</dt><dd className="font-semibold">{ctx.usuario.email}</dd></div>
            <div><dt className="text-texto-suave">Empresa</dt><dd className="font-semibold">{ctx.empresa?.nome ?? "Nenhuma"}</dd></div>
            <div><dt className="text-texto-suave">Perfil</dt><dd className="font-semibold">{ctx.papel?.nome ?? "Nenhum"}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-texto-suave">Para mudar nome, e-mail ou perfil, fale com o administrador.</p>
        </Cartao>
        <Cartao>
          <CabecalhoCartao titulo="Alterar senha" />
          <FormularioSenha />
        </Cartao>
      </div>
    </>
  );
}
