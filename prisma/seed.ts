// Seed: permissões, empresa de demonstração (fictícia), perfis padrão e usuários de demonstração.
// Senhas vêm de variáveis de ambiente; nada de credencial no código.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { PAPEIS_PADRAO, PERMISSOES, type ChavePapel } from "../src/lib/acesso/permissoes";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const senha = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !senha) throw new Error("Defina SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD no .env");

  for (const [chave, p] of Object.entries(PERMISSOES)) {
    await db.permissao.upsert({
      where: { chave },
      update: { descricao: p.descricao, grupo: p.grupo },
      create: { chave, descricao: p.descricao, grupo: p.grupo },
    });
  }
  const permissoes = await db.permissao.findMany();
  const idPorChave = new Map(permissoes.map((p) => [p.chave, p.id]));

  const empresa =
    (await db.empresa.findFirst({ where: { demonstracao: true } })) ??
    (await db.empresa.create({ data: { nome: "Empresa de demonstração (fictícia)", demonstracao: true } }));

  const papelPorChave = new Map<string, string>();
  for (const [chave, def] of Object.entries(PAPEIS_PADRAO) as [ChavePapel, (typeof PAPEIS_PADRAO)[ChavePapel]][]) {
    const papel = await db.papel.upsert({
      where: { empresaId_chave: { empresaId: empresa.id, chave } },
      update: {},
      create: { chave, nome: def.nome, descricao: def.descricao, sistema: true, empresaId: empresa.id },
    });
    // Só preenche permissões de papéis recém-criados, para não desfazer ajustes do administrador.
    const existentes = await db.papelPermissao.count({ where: { papelId: papel.id } });
    if (existentes === 0) {
      await db.papelPermissao.createMany({
        data: def.permissoes.map((p) => ({ papelId: papel.id, permissaoId: idPorChave.get(p)! })),
      });
    }
    papelPorChave.set(chave, papel.id);
  }

  const dominio = email.split("@")[1];
  const usuarios: { email: string; nome: string; papel: ChavePapel }[] = [
    { email, nome: "Administrador (demonstração)", papel: "administrador" },
    { email: `gestor@${dominio}`, nome: "Gestor (demonstração)", papel: "gestor" },
    { email: `profissional@${dominio}`, nome: "Profissional (demonstração)", papel: "profissional" },
    { email: `estudante@${dominio}`, nome: "Estudante (demonstração)", papel: "estudante" },
  ];
  const hash = await bcrypt.hash(senha, 12);
  for (const u of usuarios) {
    const usuario = await db.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: { email: u.email, nome: u.nome, senhaHash: hash },
    });
    await db.vinculo.upsert({
      where: { usuarioId_empresaId: { usuarioId: usuario.id, empresaId: empresa.id } },
      update: {},
      create: { usuarioId: usuario.id, empresaId: empresa.id, papelId: papelPorChave.get(u.papel)! },
    });
  }
  console.log(`Seed concluído: empresa "${empresa.nome}", ${usuarios.length} usuários de demonstração.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
