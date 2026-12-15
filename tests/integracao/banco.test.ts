import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Usa o banco de teste preparado por "npm run test:integracao" (migrate deploy + seed).
// Os testes não apagam o banco: cada execução cria os próprios registros com um identificador único.
const url = process.env.DATABASE_URL;
if (!url?.includes("_test")) throw new Error("Os testes de integração só rodam em um banco cujo nome termina em _test.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const execucao = `teste-${Date.now()}`;
let empresaA: string;
let empresaB: string;

beforeAll(async () => {
  empresaA = (await db.empresa.findFirstOrThrow({ where: { demonstracao: true } })).id;
  empresaB = (await db.empresa.create({ data: { nome: `Empresa B (${execucao})` } })).id;
});

afterAll(async () => {
  await db.$disconnect();
});

describe("seed e perfis", () => {
  it("cria os quatro perfis padrão na empresa de demonstração", async () => {
    const papeis = await db.papel.findMany({ where: { empresaId: empresaA } });
    expect(papeis.map((p) => p.chave).sort()).toEqual(["administrador", "estudante", "gestor", "profissional"]);
  });

  it("não guarda senha em texto puro", async () => {
    const u = await db.usuario.findFirstOrThrow();
    expect(u.senhaHash).toMatch(/^\$2[aby]\$12\$/);
  });
});

describe("isolamento entre empresas", () => {
  it("consultas filtradas por empresa não enxergam registros de outra empresa", async () => {
    await db.registroAuditoria.create({ data: { empresaId: empresaB, acao: execucao, descricao: "Só da empresa B" } });
    const daA = await db.registroAuditoria.findMany({ where: { empresaId: empresaA, acao: execucao } });
    const daB = await db.registroAuditoria.findMany({ where: { empresaId: empresaB, acao: execucao } });
    expect(daA).toHaveLength(0);
    expect(daB).toHaveLength(1);
  });

  it("um usuário só tem um vínculo por empresa", async () => {
    const v = await db.vinculo.findFirstOrThrow({ where: { empresaId: empresaA } });
    await expect(db.vinculo.create({ data: { usuarioId: v.usuarioId, empresaId: empresaA, papelId: v.papelId } })).rejects.toThrow();
  });
});

describe("preservação de histórico", () => {
  it("não permite excluir empresa que tem vínculos e histórico", async () => {
    await expect(db.empresa.delete({ where: { id: empresaA } })).rejects.toThrow();
  });

  it("não permite excluir usuário com histórico de auditoria", async () => {
    const v = await db.vinculo.findFirstOrThrow({ where: { empresaId: empresaA } });
    await db.registroAuditoria.create({ data: { empresaId: empresaA, usuarioId: v.usuarioId, acao: execucao, descricao: "histórico" } });
    await expect(db.usuario.delete({ where: { id: v.usuarioId } })).rejects.toThrow();
  });

  it("não permite excluir permissão em uso por um perfil", async () => {
    const pp = await db.papelPermissao.findFirstOrThrow();
    await expect(db.permissao.delete({ where: { id: pp.permissaoId } })).rejects.toThrow();
  });
});
