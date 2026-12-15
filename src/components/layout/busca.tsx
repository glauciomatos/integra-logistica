"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { SecaoMenu } from "@/lib/navegacao";
import { filtrarBusca } from "@/lib/busca";

/** Busca nos módulos que o usuário pode acessar. */
export function Busca({ menu }: { menu: SecaoMenu[] }) {
  const router = useRouter();
  const [termo, setTermo] = useState("");
  const [aberto, setAberto] = useState(false);
  const itens = useMemo(() => menu.flatMap((s) => s.itens.map((i) => ({ ...i, secao: s.titulo }))), [menu]);
  const resultados = useMemo(() => filtrarBusca(itens, termo).slice(0, 8), [itens, termo]);

  return (
    <div className="relative w-full max-w-md">
      <label htmlFor="busca-global" className="sr-only">Buscar módulos e ferramentas</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-texto-suave" aria-hidden />
      <input
        id="busca-global"
        type="search"
        value={termo}
        onChange={(e) => { setTermo(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && resultados[0]) { router.push(resultados[0].href); setTermo(""); setAberto(false); }
          if (e.key === "Escape") setAberto(false);
        }}
        placeholder="Buscar módulos e ferramentas"
        className="min-h-10 w-full rounded-lg border border-borda bg-superficie-2 pl-9 pr-3 text-sm text-texto placeholder:text-texto-suave"
        role="combobox"
        aria-expanded={aberto && termo.length > 0}
        aria-controls="busca-resultados"
        autoComplete="off"
      />
      {aberto && termo.trim().length > 0 ? (
        <ul id="busca-resultados" role="listbox" className="absolute z-40 mt-1 w-full overflow-hidden rounded-xl border border-borda bg-superficie shadow-lg">
          {resultados.length === 0 ? (
            <li className="px-3 py-3 text-sm text-texto-suave">Nada encontrado.</li>
          ) : (
            resultados.map((r) => (
              <li key={r.chave} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { router.push(r.href); setTermo(""); setAberto(false); }}
                  className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-superficie-2"
                >
                  <span className="text-sm font-semibold text-texto">{r.titulo}</span>
                  <span className="text-xs text-texto-suave">{r.secao}{r.disponibilidade.tipo === "em-breve" ? " · em breve" : ""}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
