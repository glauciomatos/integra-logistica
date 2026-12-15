import "server-only";
import bcrypt from "bcryptjs";

const CUSTO = 12;

export function gerarHashSenha(senha: string) {
  return bcrypt.hash(senha, CUSTO);
}

export function conferirSenha(senha: string, hash: string) {
  return bcrypt.compare(senha, hash);
}

// Hash gerado uma vez por processo, usado para gastar o mesmo tempo quando o e-mail não existe
// (evita que alguém descubra quais e-mails estão cadastrados).
let hashFalso: Promise<string> | null = null;
export function obterHashFalso() {
  hashFalso ??= bcrypt.hash("senha-inexistente", CUSTO);
  return hashFalso;
}
