import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sem conexão" };

export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-sm">
        <h1 className="text-2xl font-bold">Sem conexão com a internet</h1>
        <p className="mt-2 text-sm text-texto-suave">
          Esta página precisa de conexão para mostrar os dados da empresa. Verifique a internet e tente de novo.
        </p>
        {/* Recarga completa de propósito: a navegação do cliente não funciona sem conexão. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="mt-6 inline-block font-semibold text-destaque hover:underline">Tentar de novo</a>
      </div>
    </main>
  );
}
