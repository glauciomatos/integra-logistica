import type { ReactNode } from "react";
import { CircleCheck, Info, TriangleExclamationPoint, OctagonX } from "lucide-react";
import { cn } from "@/lib/utils";

const tons = {
  info: { cls: "border-destaque bg-destaque-suave text-texto", Icone: Info, cor: "text-destaque" },
  ok: { cls: "border-ok bg-ok-suave text-texto", Icone: CircleCheck, cor: "text-ok" },
  atencao: { cls: "border-atencao bg-atencao-suave text-texto", Icone: TriangleExclamationPoint, cor: "text-atencao" },
  critico: { cls: "border-critico bg-critico-suave text-texto", Icone: OctagonX, cor: "text-critico" },
};

export function Aviso({ tom = "info", titulo, children }: { tom?: keyof typeof tons; titulo?: string; children?: ReactNode }) {
  const { cls, Icone, cor } = tons[tom];
  return (
    <div role={tom === "critico" ? "alert" : "status"} className={cn("flex gap-3 rounded-xl border-l-4 p-4", cls)}>
      <Icone className={cn("mt-0.5 size-5 shrink-0", cor)} aria-hidden />
      <div className="text-sm">
        {titulo ? <p className="font-semibold">{titulo}</p> : null}
        {children}
      </div>
    </div>
  );
}
