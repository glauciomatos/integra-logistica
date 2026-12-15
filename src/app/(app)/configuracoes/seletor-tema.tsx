"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { salvarTema } from "@/lib/acoes/conta";
import { cn } from "@/lib/utils";

const OPCOES = [
  { valor: "automatico", nome: "Automático", descricao: "Azul-marinho claro ou escuro, conforme o sistema.", cores: ["#f3f6fa", "#0b2545", "#1f6fe0"] },
  { valor: "marinho-claro", nome: "Azul-marinho claro", descricao: "Tema padrão da plataforma.", cores: ["#f3f6fa", "#0b2545", "#1f6fe0"] },
  { valor: "marinho-escuro", nome: "Azul-marinho escuro", descricao: "Para ambientes com pouca luz.", cores: ["#091322", "#0f1d31", "#4f8ff7"] },
  { valor: "roxo-escuro", nome: "Roxo escuro", descricao: "Tema alternativo escuro com destaques em roxo.", cores: ["#0b0b14", "#191927", "#875cff"] },
] as const;

export function SeletorTema({ atual }: { atual: string }) {
  const router = useRouter();
  const [valor, setValor] = useState(atual);
  const [pendente, iniciar] = useTransition();
  const [mensagem, setMensagem] = useState<string>();

  return (
    <fieldset disabled={pendente}>
      <legend className="mb-3 text-sm text-texto-suave">Escolha o tema. A mudança vale para todos os seus acessos.</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPCOES.map((o) => (
          <label
            key={o.valor}
            className={cn(
              "flex cursor-pointer gap-3 rounded-xl border-2 p-3 has-[:focus-visible]:outline has-[:focus-visible]:outline-3",
              valor === o.valor ? "border-destaque bg-destaque-suave" : "border-borda",
            )}
          >
            <input
              type="radio"
              name="tema"
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => {
                setValor(o.valor);
                document.documentElement.dataset.tema = o.valor;
                iniciar(async () => {
                  const r = await salvarTema(o.valor);
                  setMensagem(r.mensagem);
                  router.refresh();
                });
              }}
              className="sr-only"
            />
            <span className="flex shrink-0 overflow-hidden rounded-md border border-borda" aria-hidden>
              {o.cores.map((c) => <span key={c} className="h-10 w-4" style={{ background: c }} />)}
            </span>
            <span>
              <span className="block text-sm font-semibold">{o.nome}</span>
              <span className="block text-xs text-texto-suave">{o.descricao}</span>
            </span>
          </label>
        ))}
      </div>
      <p role="status" className="mt-3 min-h-5 text-sm text-ok">{pendente ? "Salvando…" : mensagem}</p>
    </fieldset>
  );
}
