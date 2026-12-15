"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { alternarPermissao } from "@/lib/acoes/admin";

export function CaixaPermissao({ papelId, permissao, marcado, bloqueado, rotulo }: { papelId: string; permissao: string; marcado: boolean; bloqueado: boolean; rotulo: string }) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const [valor, setValor] = useOptimistic(marcado);
  const [erro, setErro] = useState<string>();
  return (
    <label className="inline-grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-superficie-2" title={bloqueado ? "Permissão obrigatória do Administrador" : undefined}>
      <input
        type="checkbox"
        aria-label={rotulo}
        checked={valor}
        disabled={bloqueado}
        onChange={(e) => {
          const novo = e.target.checked;
          iniciar(async () => {
            setValor(novo);
            const r = await alternarPermissao(papelId, permissao, novo);
            setErro(r.ok ? undefined : r.mensagem);
            router.refresh();
          });
        }}
        className="size-5 accent-[var(--destaque)]"
      />
      {erro ? <span role="alert" className="sr-only">{erro}</span> : null}
    </label>
  );
}
