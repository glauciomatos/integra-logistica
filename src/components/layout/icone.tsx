import * as Icones from "lucide-react";
import type { LucideProps } from "lucide-react";

/** Renderiza um ícone Lucide pelo nome registrado no catálogo de navegação. */
export function IconeMenu({ nome, ...props }: { nome: string } & LucideProps) {
  const Componente = (Icones as unknown as Record<string, React.ComponentType<LucideProps>>)[nome] ?? Icones.Circle;
  return <Componente aria-hidden {...props} />;
}
