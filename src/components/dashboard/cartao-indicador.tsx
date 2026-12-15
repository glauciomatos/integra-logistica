import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const cores = {
  destaque: "before:bg-destaque text-destaque",
  ok: "before:bg-ok text-ok",
  atencao: "before:bg-atencao text-atencao",
  critico: "before:bg-critico text-critico",
  primaria: "before:bg-primaria text-primaria",
} as const;

/** Cartão de indicador com faixa lateral colorida (padrão herdado do app de referência). */
export function CartaoIndicador({
  titulo,
  valor,
  complemento,
  icone,
  tom = "destaque",
}: {
  titulo: string;
  valor: ReactNode;
  complemento?: ReactNode;
  icone: ReactNode;
  tom?: keyof typeof cores;
}) {
  return (
    <div className={cn("relative flex gap-3 overflow-hidden rounded-2xl border border-borda bg-superficie p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-1.5", cores[tom])}>
      <div className="mt-0.5 shrink-0" aria-hidden>{icone}</div>
      <div className="min-w-0">
        <p className="text-sm text-texto-suave">{titulo}</p>
        <p className="mt-1 text-2xl font-bold text-texto">{valor}</p>
        {complemento ? <p className="mt-1 text-xs text-texto-suave">{complemento}</p> : null}
      </div>
    </div>
  );
}
