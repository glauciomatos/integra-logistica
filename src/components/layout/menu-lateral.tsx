"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SecaoMenu } from "@/lib/navegacao";
import { cn } from "@/lib/utils";
import { IconeMenu } from "./icone";

export function ativo(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function MenuLateral({ menu, aoNavegar }: { menu: SecaoMenu[]; aoNavegar?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 pb-6">
      {menu.map((secao) => (
        <div key={secao.chave} className="mt-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-menu-titulo">{secao.titulo}</p>
          <ul className="mt-1 space-y-0.5">
            {secao.itens.map((item) => {
              const atual = ativo(pathname, item.href);
              return (
                <li key={item.chave}>
                  <Link
                    href={item.href}
                    onClick={aoNavegar}
                    aria-current={atual ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm text-menu-texto transition-colors hover:bg-white/10",
                      atual && "bg-menu-ativo-fundo font-semibold text-menu-ativo-texto hover:bg-menu-ativo-fundo",
                    )}
                  >
                    <IconeMenu nome={item.icone} className="size-[18px] shrink-0" />
                    <span className="flex-1 truncate">{item.titulo}</span>
                    {item.disponibilidade.tipo === "em-breve" ? (
                      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-menu-titulo">em breve</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
