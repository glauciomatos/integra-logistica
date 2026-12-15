// Utilitários numéricos das calculadoras (puros, testados).

/**
 * Lê número digitado no padrão brasileiro ou internacional.
 * "1.234,56" → 1234.56 · "0,85" → 0.85 · "0.85" → 0.85 · "1234" → 1234 · "" → undefined
 */
export function lerNumero(texto: string | undefined): number | undefined | null {
  if (texto === undefined) return undefined;
  const t = texto.trim().replace(/\s/g, "");
  if (t === "") return undefined;
  let normal = t;
  if (t.includes(",")) normal = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normal = t.replace(/\./g, ""); // "1.200" = mil e duzentos
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return null;
  return Number(normal);
}

/** "08:30" → 510 minutos. */
export function lerHora(texto: string | undefined): number | undefined | null {
  if (!texto || texto.trim() === "") return undefined;
  const m = /^(\d{1,2}):(\d{2})$/.exec(texto.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** 510 → "08:30"; passa de 24 h mostra "+1 dia". */
export function formatarHora(minutos: number) {
  const total = Math.round(minutos);
  const dias = Math.floor(total / 1440);
  const resto = ((total % 1440) + 1440) % 1440;
  const h = String(Math.floor(resto / 60)).padStart(2, "0");
  const m = String(resto % 60).padStart(2, "0");
  return dias > 0 ? `${h}:${m} (+${dias} dia${dias > 1 ? "s" : ""})` : `${h}:${m}`;
}

/** 260 → "4 h 20 min"; 40 → "40 min"; 1,13 → "1 min 8 s" quando segundos=true. */
export function formatarDuracao(minutos: number, segundos = false) {
  if (segundos && minutos < 60) {
    const totalS = Math.round(minutos * 60);
    const m = Math.floor(totalS / 60), s = totalS % 60;
    if (m === 0) return `${s} s`;
    return s ? `${m} min ${s} s` : `${m} min`;
  }
  const total = Math.round(minutos);
  const h = Math.floor(total / 60), m = total % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

const formatadores = new Map<number, Intl.NumberFormat>();
export function formatarNumero(n: number, casas = 2) {
  if (!formatadores.has(casas)) formatadores.set(casas, new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: casas }));
  return formatadores.get(casas)!.format(n);
}

export function arredondar(n: number, casas = 2) {
  const f = 10 ** casas;
  return Math.round((n + Number.EPSILON) * f) / f;
}

/**
 * Inversa da distribuição normal padrão (quantil), algoritmo de Peter J. Acklam.
 * Erro relativo < 1,15e-9. Usada para obter o fator z a partir do nível de serviço.
 */
export function normalInversa(p: number): number {
  if (!(p > 0 && p < 1)) throw new RangeError("p deve estar entre 0 e 1");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const pBaixo = 0.02425;
  if (p < pBaixo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - pBaixo) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
