import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

export const NOME_COOKIE = process.env.SESSION_COOKIE_NAME || "plg_sessao";
const HORAS_SESSAO = 12;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function criarSessao(usuarioId: string, empresaAtivaId: string | null) {
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + HORAS_SESSAO * 3600_000);
  const h = await headers();
  await db.sessao.create({
    data: {
      tokenHash: hashToken(token),
      usuarioId,
      empresaAtivaId,
      expiraEm,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      agente: h.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
  (await cookies()).set(NOME_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEm,
  });
}

export async function lerSessao() {
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!token) return null;
  const sessao = await db.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { usuario: true },
  });
  if (!sessao || sessao.expiraEm < new Date() || !sessao.usuario.ativo) return null;
  return sessao;
}

export async function encerrarSessao() {
  const store = await cookies();
  const token = store.get(NOME_COOKIE)?.value;
  if (token) {
    await db.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(NOME_COOKIE);
}

export async function ipDaRequisicao() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
