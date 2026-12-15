import type { Metadata } from "next";
import Link from "next/link";
import { exigirContexto } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { menuPermitido } from "@/lib/navegacao";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { IconeMenu } from "@/components/layout/icone";
import { Selo } from "@/components/ui/selo";
import { BotaoFavorito } from "@/components/ui/botao-favorito";

export const metadata: Metadata = { title: "Visão geral" };

export default async function VisaoGeral() {
  const ctx = await exigirContexto();
  const menu = menuPermitido(ctx.permissoes)
    .map((s) => ({ ...s, itens: s.itens.filter((i) => i.chave !== "dashboard") }))
    .filter((s) => s.itens.length > 0);
  const favoritos = new Set((await db.favorito.findMany({ where: { usuarioId: ctx.usuario.id } })).map((f) => f.chave));

  return (
    <>
      <TituloPagina
        titulo="Visão geral"
        descricao="Os três ambientes se completam: o conceito estudado vira ferramenta, e a ferramenta vira controle da operação."
      />
      <div className="space-y-8">
        {menu.map((secao) => (
          <section key={secao.chave} id={secao.ambiente ?? secao.chave} aria-labelledby={`sec-${secao.chave}`} className="scroll-mt-24">
            <h2 id={`sec-${secao.chave}`} className="mb-3 text-lg font-semibold">{secao.titulo}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {secao.itens.map((item) => (
                <li key={item.chave} className="flex items-start gap-2 rounded-2xl border border-borda bg-superficie p-4">
                  <Link href={item.href} className="flex min-w-0 flex-1 gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-destaque-suave text-destaque">
                      <IconeMenu nome={item.icone} className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {item.titulo}
                        {item.disponibilidade.tipo === "em-breve" ? (
                          <Selo tom={item.disponibilidade.fase === "MVP" ? "destaque" : "neutro"}>
                            {item.disponibilidade.fase === "MVP" ? `Etapa ${item.disponibilidade.etapa}` : "Fase 2"}
                          </Selo>
                        ) : (
                          <Selo tom="ok">Disponível</Selo>
                        )}
                      </span>
                      <span className="mt-1 block text-sm text-texto-suave">{item.descricao}</span>
                    </span>
                  </Link>
                  {item.disponibilidade.tipo === "disponivel" ? (
                    <BotaoFavorito chave={item.chave} titulo={item.titulo} marcado={favoritos.has(item.chave)} />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
