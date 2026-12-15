// Busca sem acento e sem diferenciar maiúsculas (função pura, testada).
export function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function filtrarBusca<T extends { titulo: string; descricao: string }>(itens: T[], termo: string): T[] {
  const t = normalizar(termo.trim());
  if (!t) return [];
  const palavras = t.split(/\s+/);
  return itens
    .map((i) => {
      const titulo = normalizar(i.titulo);
      const texto = titulo + " " + normalizar(i.descricao);
      if (!palavras.every((p) => texto.includes(p))) return null;
      const pontos = titulo.startsWith(t) ? 3 : palavras.every((p) => titulo.includes(p)) ? 2 : 1;
      return { i, pontos };
    })
    .filter((x): x is { i: T; pontos: number } => x !== null)
    .sort((a, b) => b.pontos - a.pontos)
    .map((x) => x.i);
}
