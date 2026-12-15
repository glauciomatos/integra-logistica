import type { ReactNode } from "react";

export function TituloPagina({ titulo, descricao, acao }: { titulo: string; descricao?: string; acao?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-texto">{titulo}</h1>
        {descricao ? <p className="mt-1 text-sm text-texto-suave">{descricao}</p> : null}
      </div>
      {acao}
    </div>
  );
}
