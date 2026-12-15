"use client";

import { useOptimistic, useTransition } from "react";
import { Star } from "lucide-react";
import { alternarFavorito } from "@/lib/acoes/conta";
import { cn } from "@/lib/utils";

export function BotaoFavorito({ chave, titulo, marcado }: { chave: string; titulo: string; marcado: boolean }) {
  const [, iniciar] = useTransition();
  const [otimista, setOtimista] = useOptimistic(marcado);
  return (
    <button
      type="button"
      aria-pressed={otimista}
      aria-label={otimista ? `Remover ${titulo} dos favoritos` : `Adicionar ${titulo} aos favoritos`}
      onClick={() => iniciar(async () => { setOtimista(!otimista); await alternarFavorito(chave); })}
      className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-superficie-2"
    >
      <Star className={cn("size-5", otimista ? "fill-atencao text-atencao" : "text-texto-suave")} />
    </button>
  );
}
