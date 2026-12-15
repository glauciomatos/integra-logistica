import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Construction } from "lucide-react";
import { exigirPermissao, exigirContexto } from "@/lib/auth/contexto";
import { itemPorHref } from "@/lib/navegacao";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";

type Props = { params: Promise<{ secao: string; modulo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { secao, modulo } = await params;
  return { title: itemPorHref(`/${secao}/${modulo}`)?.titulo ?? "Página não encontrada" };
}

/** Página dos módulos que ainda não foram implementados: informa a etapa, sem botões de ação. */
export default async function ModuloEmBreve({ params }: Props) {
  const { secao, modulo } = await params;
  const item = itemPorHref(`/${secao}/${modulo}`);
  if (!item || item.disponibilidade.tipo !== "em-breve") notFound();
  if (item.permissao) await exigirPermissao(item.permissao);
  else await exigirContexto();

  const d = item.disponibilidade;
  return (
    <>
      <TituloPagina titulo={item.titulo} descricao={item.descricao} />
      <Cartao className="flex flex-col items-center py-12 text-center">
        <Construction className="size-10 text-atencao" aria-hidden />
        <h2 className="mt-3 text-lg font-semibold">Este módulo ainda está em desenvolvimento</h2>
        <p className="mt-2 max-w-md text-sm text-texto-suave">
          {d.fase === "MVP"
            ? `Ele faz parte do MVP e será entregue na etapa ${d.etapa} do plano de desenvolvimento.`
            : "Ele está previsto para a fase 2, depois da entrega do MVP."}
        </p>
        <Selo tom={d.fase === "MVP" ? "destaque" : "neutro"} className="mt-4">
          {d.fase === "MVP" ? `MVP · Etapa ${d.etapa}` : "Fase 2"}
        </Selo>
        <Link href="/visao-geral" className="mt-6 text-sm font-semibold text-destaque hover:underline">Ver o que já está disponível</Link>
      </Cartao>
    </>
  );
}
