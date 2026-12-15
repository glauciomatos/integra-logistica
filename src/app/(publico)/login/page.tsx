import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Boxes, Calculator, GraduationCap } from "lucide-react";
import { obterContexto } from "@/lib/auth/contexto";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaLogin() {
  if (await obterContexto()) redirect("/");
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-menu-fundo p-10 text-menu-texto lg:flex">
        <Marca />
        <div>
          <h1 className="text-3xl font-bold text-white">Gestão, ferramentas e aprendizagem em logística, no mesmo lugar.</h1>
          <ul className="mt-8 space-y-4">
            <li className="flex gap-3"><Boxes className="size-6 text-white" aria-hidden /> Controle da operação: estoque, recebimento e expedição.</li>
            <li className="flex gap-3"><Calculator className="size-6 text-white" aria-hidden /> Calculadoras e indicadores com fórmula e explicação.</li>
            <li className="flex gap-3"><GraduationCap className="size-6 text-white" aria-hidden /> Trilhas, exercícios e estudos de caso ligados à prática.</li>
          </ul>
        </div>
        <p className="text-xs text-menu-titulo">Integra Logística</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Marca escura /></div>
          <h2 className="text-2xl font-bold">Entrar</h2>
          <p className="mt-1 text-sm text-texto-suave">Use o e-mail e a senha cadastrados pelo administrador.</p>
          <FormularioLogin />
        </div>
      </section>
    </main>
  );
}

function Marca({ escura = false }: { escura?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-10 place-items-center rounded-xl bg-destaque font-bold text-white">IL</div>
      <span className={escura ? "text-lg font-bold text-texto" : "text-lg font-bold text-white"}>Integra Logística</span>
    </div>
  );
}
