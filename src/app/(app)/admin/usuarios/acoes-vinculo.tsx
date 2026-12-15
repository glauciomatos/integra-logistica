"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { alterarPapelVinculo, alterarStatusVinculo } from "@/lib/acoes/admin";
import { Botao } from "@/components/ui/botao";
import { Selecao } from "@/components/ui/campo";

type Props =
  | { tipo: "papel"; vinculoId: string; papelId: string; papeis: { id: string; nome: string }[]; desabilitado: boolean; nomeUsuario: string }
  | { tipo: "status"; vinculoId: string; ativo: boolean; nomeUsuario: string };

export function AcoesVinculo(props: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string>();

  const executar = (fn: () => Promise<{ ok: boolean; mensagem?: string }>) =>
    iniciar(async () => {
      setErro(undefined);
      const r = await fn();
      if (!r.ok) setErro(r.mensagem);
      router.refresh();
    });

  if (props.tipo === "papel") {
    return (
      <div>
        <label htmlFor={`papel-${props.vinculoId}`} className="sr-only">Perfil de {props.nomeUsuario}</label>
        <Selecao
          id={`papel-${props.vinculoId}`}
          value={props.papelId}
          disabled={props.desabilitado || pendente}
          onChange={(e) => executar(() => alterarPapelVinculo(props.vinculoId, e.target.value))}
          className="min-h-10 text-sm"
        >
          {props.papeis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </Selecao>
        {erro ? <p role="alert" className="mt-1 text-xs text-critico">{erro}</p> : null}
      </div>
    );
  }

  return (
    <div>
      <Botao
        variante={props.ativo ? "perigo" : "secundaria"}
        disabled={pendente}
        onClick={() => executar(() => alterarStatusVinculo(props.vinculoId, !props.ativo))}
        aria-label={`${props.ativo ? "Inativar" : "Reativar"} ${props.nomeUsuario}`}
        className="min-h-9 text-xs"
      >
        {props.ativo ? "Inativar" : "Reativar"}
      </Botao>
      {erro ? <p role="alert" className="mt-1 text-xs text-critico">{erro}</p> : null}
    </div>
  );
}
