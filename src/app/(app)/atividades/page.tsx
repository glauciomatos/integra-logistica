import type { Metadata } from "next";
import { exigirContexto } from "@/lib/auth/contexto";
import { listarAtividades, veAtividadeDaEmpresa } from "@/lib/dados/atividades";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao } from "@/components/ui/cartao";
import { ListaAtividades } from "@/components/dashboard/lista-atividades";

export const metadata: Metadata = { title: "Atividades recentes" };

export default async function Atividades() {
  const ctx = await exigirContexto();
  const atividades = await listarAtividades(ctx, 100);
  return (
    <>
      <TituloPagina
        titulo="Atividades recentes"
        descricao={veAtividadeDaEmpresa(ctx) ? "As últimas 100 operações registradas na empresa." : "As suas últimas 100 operações na plataforma."}
      />
      <Cartao>
        <ListaAtividades atividades={atividades} />
      </Cartao>
    </>
  );
}
