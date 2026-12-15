// Regra de bloqueio temporário após tentativas de login sem sucesso (função pura, testada).
export const MAX_TENTATIVAS = 5;
export const MINUTOS_BLOQUEIO = 15;

export function calcularBloqueio(tentativasAntes: number, agora: Date) {
  const tentativas = tentativasAntes + 1;
  if (tentativas >= MAX_TENTATIVAS) {
    return { tentativas: 0, bloqueadoAte: new Date(agora.getTime() + MINUTOS_BLOQUEIO * 60_000) };
  }
  return { tentativas, bloqueadoAte: null as Date | null };
}

export function estaBloqueado(bloqueadoAte: Date | null | undefined, agora: Date) {
  return !!bloqueadoAte && bloqueadoAte.getTime() > agora.getTime();
}
