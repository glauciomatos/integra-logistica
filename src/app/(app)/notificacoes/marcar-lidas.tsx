"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { marcarNotificacoesLidas } from "@/lib/acoes/conta";
import { Botao } from "@/components/ui/botao";

export function BotaoMarcarLidas() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Botao variante="secundaria" disabled={pendente} onClick={() => iniciar(async () => { await marcarNotificacoesLidas(); router.refresh(); })}>
      <CheckCheck className="size-4" aria-hidden /> Marcar todas como lidas
    </Botao>
  );
}
