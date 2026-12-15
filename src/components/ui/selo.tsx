import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const estiloSelo = cva("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", {
  variants: {
    tom: {
      neutro: "bg-superficie-2 text-texto-suave",
      destaque: "bg-destaque-suave text-destaque",
      ok: "bg-ok-suave text-ok",
      atencao: "bg-atencao-suave text-atencao",
      critico: "bg-critico-suave text-critico",
    },
  },
  defaultVariants: { tom: "neutro" },
});

export function Selo({ className, tom, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof estiloSelo>) {
  return <span className={cn(estiloSelo({ tom }), className)} {...props} />;
}
