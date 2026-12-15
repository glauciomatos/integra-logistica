import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full min-h-11 rounded-lg border border-borda bg-superficie px-3 text-base text-texto placeholder:text-texto-suave aria-[invalid=true]:border-critico";

export function Entrada({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(base, className)} {...props} />;
}

export function Selecao({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(base, className)} {...props} />;
}

export function Rotulo({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold text-texto">
      {children}
    </label>
  );
}

export function ErroCampo({ id, mensagem }: { id: string; mensagem?: string }) {
  if (!mensagem) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-sm text-critico">
      {mensagem}
    </p>
  );
}
