import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const estiloBotao = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 min-h-11 px-4 text-sm",
  {
    variants: {
      variante: {
        primaria: "bg-primaria text-primaria-texto hover:opacity-90",
        destaque: "bg-destaque text-destaque-texto hover:opacity-90",
        secundaria: "border border-borda bg-superficie text-texto hover:bg-superficie-2",
        fantasma: "text-texto hover:bg-superficie-2",
        perigo: "border border-critico bg-superficie text-critico hover:bg-critico-suave",
      },
      tamanho: { normal: "", grande: "min-h-12 px-5 text-base w-full", icone: "min-h-11 w-11 px-0" },
    },
    defaultVariants: { variante: "primaria", tamanho: "normal" },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof estiloBotao>;

export function Botao({ className, variante, tamanho, type = "button", ...props }: Props) {
  return <button type={type} className={cn(estiloBotao({ variante, tamanho }), className)} {...props} />;
}
