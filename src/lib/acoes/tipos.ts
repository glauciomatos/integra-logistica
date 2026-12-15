export type ResultadoAcao = {
  ok: boolean;
  mensagem?: string;
  erros?: Record<string, string>;
};

export function errosDoZod(issues: { path: PropertyKey[]; message: string }[]) {
  const erros: Record<string, string> = {};
  for (const i of issues) {
    const campo = String(i.path[0] ?? "geral");
    erros[campo] ??= i.message;
  }
  return erros;
}
