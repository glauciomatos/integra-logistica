import type { ComponentProps } from "react";
import { Entrada, ErroCampo, Rotulo } from "./campo";

type Props = ComponentProps<"input"> & { id: string; rotulo: string; erro?: string; ajuda?: string };

/** Campo com rótulo, ajuda e mensagem de erro já ligados por aria-describedby. */
export function CampoFormulario({ id, rotulo, erro, ajuda, ...props }: Props) {
  const descr = [erro ? `erro-${id}` : null, ajuda ? `ajuda-${id}` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <Rotulo htmlFor={id}>{rotulo}</Rotulo>
      <Entrada id={id} aria-invalid={!!erro} aria-describedby={descr} {...props} />
      {ajuda ? <p id={`ajuda-${id}`} className="mt-1 text-xs text-texto-suave">{ajuda}</p> : null}
      <ErroCampo id={`erro-${id}`} mensagem={erro} />
    </div>
  );
}
