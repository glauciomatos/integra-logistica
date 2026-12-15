import type { ReactNode } from "react";

export function EstadoVazio({ titulo, descricao, icone }: { titulo: string; descricao: string; icone?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-borda px-4 py-8 text-center">
      {icone ? <div className="mb-2 text-texto-suave">{icone}</div> : null}
      <p className="font-semibold text-texto">{titulo}</p>
      <p className="mt-1 max-w-sm text-sm text-texto-suave">{descricao}</p>
    </div>
  );
}
