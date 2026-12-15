import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Cartao } from "@/components/ui/cartao";

export const metadata: Metadata = { title: "Acesso negado" };

export default function AcessoNegado() {
  return (
    <Cartao className="mx-auto mt-10 flex max-w-lg flex-col items-center py-12 text-center">
      <ShieldCheck className="size-10 text-critico" aria-hidden />
      <h1 className="mt-3 text-xl font-semibold">Você não tem permissão para acessar esta página</h1>
      <p className="mt-2 text-sm text-texto-suave">Se precisar desse acesso, fale com o administrador da sua empresa.</p>
      <Link href="/" className="mt-6 text-sm font-semibold text-destaque hover:underline">Voltar ao dashboard</Link>
    </Cartao>
  );
}
