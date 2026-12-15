import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Cartao({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border border-borda bg-superficie p-5 shadow-sm", className)} {...props} />;
}

export function CabecalhoCartao({ titulo, icone, acao }: { titulo: string; icone?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-texto">
        {icone ? <span className="text-destaque">{icone}</span> : null}
        {titulo}
      </h2>
      {acao}
    </div>
  );
}
