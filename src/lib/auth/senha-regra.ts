export const REGRA_SENHA = {
  minimo: 10,
  descricao: "Mínimo de 10 caracteres, com letra maiúscula, minúscula e número.",
  teste: (s: string) => s.length >= 10 && /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s),
};
