import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { exigirContexto } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { formatarDataHora } from "@/lib/utils";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao } from "@/components/ui/cartao";
import { Selo } from "@/components/ui/selo";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { BotaoMarcarLidas } from "./marcar-lidas";

export const metadata: Metadata = { title: "Notificações" };

const tons = { info: "destaque", sucesso: "ok", atencao: "atencao", critico: "critico" } as const;

export default async function Notificacoes() {
  const ctx = await exigirContexto();
  const notificacoes = await db.notificacao.findMany({
    where: { usuarioId: ctx.usuario.id },
    orderBy: { criadoEm: "desc" },
    take: 100,
  });
  const naoLidas = notificacoes.filter((n) => !n.lidaEm).length;
  return (
    <>
      <TituloPagina
        titulo="Notificações"
        descricao={naoLidas ? `${naoLidas} não lida(s).` : "Tudo lido."}
        acao={naoLidas ? <BotaoMarcarLidas /> : null}
      />
      <Cartao>
        {notificacoes.length === 0 ? (
          <EstadoVazio icone={<Bell className="size-8" />} titulo="Nenhuma notificação" descricao="Avisos sobre a sua conta e a operação aparecem aqui." />
        ) : (
          <ul className="divide-y divide-borda">
            {notificacoes.map((n) => (
              <li key={n.id} className="flex items-start gap-3 py-3">
                <span aria-hidden className={`mt-2 size-2 shrink-0 rounded-full ${n.lidaEm ? "bg-transparent" : "bg-destaque"}`} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {n.titulo}
                    <Selo tom={tons[n.tipo as keyof typeof tons] ?? "neutro"}>{n.lidaEm ? "lida" : "nova"}</Selo>
                  </p>
                  <p className="mt-0.5 text-sm text-texto-suave">{n.mensagem}</p>
                  <p className="mt-1 text-xs text-texto-suave">{formatarDataHora(n.criadoEm)}</p>
                  {n.link ? <Link href={n.link} className="mt-1 inline-block text-sm font-semibold text-destaque hover:underline">Abrir</Link> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
