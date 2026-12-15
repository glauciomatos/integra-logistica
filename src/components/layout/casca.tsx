"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Boxes, Calculator, GraduationCap, House, LogOut, Menu, Settings, UserRound, X } from "lucide-react";
import type { SecaoMenu } from "@/lib/navegacao";
import { sair } from "@/lib/acoes/auth";
import { trocarEmpresa } from "@/lib/acoes/conta";
import { cn, iniciaisDoNome } from "@/lib/utils";
import { MenuLateral } from "./menu-lateral";
import { Busca } from "./busca";

type Props = {
  menu: SecaoMenu[];
  usuario: { nome: string; email: string };
  papel: string | null;
  empresa: { id: string; nome: string; demonstracao: boolean } | null;
  empresas: { id: string; nome: string }[];
  naoLidas: number;
  children: React.ReactNode;
};

export function Casca({ menu, usuario, papel, empresa, empresas, naoLidas, children }: Props) {
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const pathname = usePathname();
  const tem = (ambiente: string) => menu.some((s) => s.ambiente === ambiente);

  useEffect(() => {
    if (!gavetaAberta) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setGavetaAberta(false);
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [gavetaAberta]);

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-superficie focus:p-2">
        Pular para o conteúdo
      </a>

      {/* Menu lateral fixo (computador) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-menu-fundo lg:flex">
        <Marca />
        <MenuLateral menu={menu} />
      </aside>

      {/* Gaveta (celular e tablet) */}
      {gavetaAberta ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/50" onClick={() => setGavetaAberta(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-menu-fundo">
            <div className="flex items-center justify-between pr-3">
              <Marca />
              <button type="button" aria-label="Fechar menu" onClick={() => setGavetaAberta(false)} className="grid size-11 place-items-center rounded-lg text-menu-texto hover:bg-white/10">
                <X className="size-5" />
              </button>
            </div>
            <MenuLateral menu={menu} aoNavegar={() => setGavetaAberta(false)} />
          </aside>
        </div>
      ) : null}

      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-borda bg-superficie/95 px-4 backdrop-blur lg:px-6">
        <button type="button" aria-label="Abrir menu" onClick={() => setGavetaAberta(true)} className="grid size-11 place-items-center rounded-lg text-texto hover:bg-superficie-2 lg:hidden">
          <Menu className="size-5" />
        </button>
        <div className="hidden flex-1 md:block">
          <Busca menu={menu} />
        </div>
        <div className="flex-1 md:hidden" />
        <SeletorEmpresa empresa={empresa} empresas={empresas} />
        <Link href="/notificacoes" aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ""}`} className="relative grid size-11 place-items-center rounded-lg text-texto hover:bg-superficie-2">
          <Bell className="size-5" />
          {naoLidas > 0 ? (
            <span className="absolute right-1.5 top-1.5 grid min-w-5 place-items-center rounded-full bg-critico px-1 text-[10px] font-bold text-white">{naoLidas > 9 ? "9+" : naoLidas}</span>
          ) : null}
        </Link>
        <MenuUsuario usuario={usuario} papel={papel} />
      </header>

      {empresa?.demonstracao ? (
        <div className="border-b border-atencao bg-atencao-suave px-4 py-2 text-center text-xs font-medium text-texto lg:px-6">
          Você está na empresa de demonstração. Os dados aqui são fictícios.
        </div>
      ) : null}

      <main id="conteudo" className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 lg:px-6 lg:pb-10">
        {children}
      </main>

      {/* Navegação inferior (celular) */}
      <nav aria-label="Navegação rápida" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-borda bg-superficie/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ItemInferior href="/" rotulo="Início" icone={<House className="size-5" />} atual={pathname === "/"} />
        {tem("gestao") ? <ItemInferior href="/visao-geral#gestao" rotulo="Gestão" icone={<Boxes className="size-5" />} atual={pathname.startsWith("/gestao")} /> : null}
        {tem("ferramentas") ? <ItemInferior href="/visao-geral#ferramentas" rotulo="Ferramentas" icone={<Calculator className="size-5" />} atual={pathname.startsWith("/ferramentas")} /> : null}
        {tem("aprendizagem") ? <ItemInferior href="/visao-geral#aprendizagem" rotulo="Aprender" icone={<GraduationCap className="size-5" />} atual={pathname.startsWith("/aprendizagem")} /> : null}
        <button type="button" onClick={() => setGavetaAberta(true)} className="flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-texto-suave">
          <Menu className="size-5" />
          Menu
        </button>
      </nav>
    </div>
  );
}

function Marca() {
  return (
    <Link href="/" className="flex h-16 items-center gap-3 px-5">
      <span className="grid size-9 place-items-center rounded-lg bg-destaque text-sm font-bold text-white">IL</span>
      <span className="font-bold text-white">Integra Logística</span>
    </Link>
  );
}

function ItemInferior({ href, rotulo, icone, atual }: { href: string; rotulo: string; icone: React.ReactNode; atual: boolean }) {
  return (
    <Link href={href} aria-current={atual ? "page" : undefined} className={cn("flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]", atual ? "font-semibold text-destaque" : "text-texto-suave")}>
      {icone}
      {rotulo}
    </Link>
  );
}

function SeletorEmpresa({ empresa, empresas }: { empresa: Props["empresa"]; empresas: Props["empresas"] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  if (!empresa) return null;
  if (empresas.length <= 1) {
    return <span className="hidden max-w-48 truncate text-sm text-texto-suave sm:block" title={empresa.nome}>{empresa.nome}</span>;
  }
  return (
    <div className="hidden sm:block">
      <label htmlFor="empresa-ativa" className="sr-only">Empresa ativa</label>
      <select
        id="empresa-ativa"
        value={empresa.id}
        disabled={pendente}
        onChange={(e) => iniciar(async () => { await trocarEmpresa(e.target.value); router.refresh(); })}
        className="min-h-10 max-w-52 rounded-lg border border-borda bg-superficie px-2 text-sm"
      >
        {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
      </select>
    </div>
  );
}

function MenuUsuario({ usuario, papel }: { usuario: Props["usuario"]; papel: string | null }) {
  const [aberto, setAberto] = useState(false);
  const iniciais = iniciaisDoNome(usuario.nome);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-haspopup="menu"
        aria-label="Menu do usuário"
        className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 hover:bg-superficie-2"
      >
        <span className="grid size-9 place-items-center rounded-full bg-primaria text-sm font-bold text-primaria-texto">{iniciais}</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-sm font-semibold">{usuario.nome}</span>
          <span className="block text-xs text-texto-suave">{papel ?? "Sem perfil"}</span>
        </span>
      </button>
      {aberto ? (
        <>
          <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setAberto(false)} />
          <div role="menu" className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-borda bg-superficie shadow-lg">
            <div className="border-b border-borda px-4 py-3">
              <p className="text-sm font-semibold">{usuario.nome}</p>
              <p className="truncate text-xs text-texto-suave">{usuario.email}</p>
              <p className="mt-1 text-xs text-texto-suave">Perfil: {papel ?? "sem perfil"}</p>
            </div>
            <Link role="menuitem" href="/configuracoes" onClick={() => setAberto(false)} className="flex min-h-11 items-center gap-2 px-4 text-sm hover:bg-superficie-2">
              <Settings className="size-4" /> Preferências
            </Link>
            <Link role="menuitem" href="/conta" onClick={() => setAberto(false)} className="flex min-h-11 items-center gap-2 px-4 text-sm hover:bg-superficie-2">
              <UserRound className="size-4" /> Minha conta
            </Link>
            <form action={sair}>
              <button role="menuitem" type="submit" className="flex min-h-11 w-full items-center gap-2 px-4 text-sm text-critico hover:bg-critico-suave">
                <LogOut className="size-4" /> Sair
              </button>
            </form>
          </div>
        </>
      ) : null}
    </div>
  );
}
