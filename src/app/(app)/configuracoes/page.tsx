import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth/contexto";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao, CabecalhoCartao } from "@/components/ui/cartao";
import { SeletorTema } from "./seletor-tema";

export const metadata: Metadata = { title: "Preferências" };

export default async function Preferencias() {
  const ctx = await exigirContexto();
  return (
    <>
      <TituloPagina titulo="Preferências" descricao="Ajustes pessoais da sua conta." />
      <Cartao className="max-w-3xl">
        <CabecalhoCartao titulo="Aparência" />
        <SeletorTema atual={ctx.usuario.tema} />
      </Cartao>
    </>
  );
}
