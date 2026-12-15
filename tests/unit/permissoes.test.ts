import { describe, expect, it } from "vitest";
import { PAPEIS_PADRAO, PERMISSOES, TODAS_PERMISSOES, temPermissao } from "@/lib/acesso/permissoes";
import { podeAlterarPermissao, podeAlterarVinculo } from "@/lib/acesso/regras-admin";

describe("perfis padrão", () => {
  it("administrador tem todas as permissões", () => {
    expect(new Set(PAPEIS_PADRAO.administrador.permissoes)).toEqual(new Set(TODAS_PERMISSOES));
  });

  it("estudante não acessa gestão empresarial, relatórios nem administração", () => {
    const p = PAPEIS_PADRAO.estudante.permissoes;
    expect(p.some((x) => x.startsWith("gestao:") || x.startsWith("relatorios:") || x.startsWith("admin:"))).toBe(false);
    expect(p).toContain("aprendizagem:usar");
  });

  it("profissional registra operações mas não aprova ajustes nem vê relatórios gerenciais", () => {
    const p = PAPEIS_PADRAO.profissional.permissoes;
    expect(p).toContain("gestao:registrar");
    expect(p).not.toContain("gestao:aprovar");
    expect(p).not.toContain("relatorios:gerenciais");
  });

  it("gestor vê relatórios gerenciais e não administra usuários", () => {
    const p = PAPEIS_PADRAO.gestor.permissoes;
    expect(p).toContain("relatorios:gerenciais");
    expect(p).not.toContain("admin:usuarios");
  });

  it("todo perfil usa apenas permissões do catálogo", () => {
    for (const papel of Object.values(PAPEIS_PADRAO)) for (const p of papel.permissoes) expect(PERMISSOES).toHaveProperty(p);
  });
});

describe("temPermissao", () => {
  it("sem exigência, libera", () => expect(temPermissao([], undefined)).toBe(true));
  it("exige a permissão informada", () => {
    expect(temPermissao(["ferramentas:usar"], "gestao:ler")).toBe(false);
    expect(temPermissao(["gestao:ler"], "gestao:ler")).toBe(true);
  });
  it("lista: basta uma", () => expect(temPermissao(["relatorios:gerenciais"], ["relatorios:operacionais", "relatorios:gerenciais"])).toBe(true));
});

describe("proteções administrativas", () => {
  it("administrador não perde gestão de usuários e perfis", () => {
    expect(podeAlterarPermissao("administrador", "admin:usuarios", false)).toBe(false);
    expect(podeAlterarPermissao("administrador", "admin:perfis", false)).toBe(false);
    expect(podeAlterarPermissao("administrador", "gestao:ler", false)).toBe(true);
    expect(podeAlterarPermissao("gestor", "admin:usuarios", false)).toBe(true);
  });
  it("conceder é sempre permitido", () => expect(podeAlterarPermissao("administrador", "admin:usuarios", true)).toBe(true));
  it("ninguém altera o próprio vínculo", () => {
    expect(podeAlterarVinculo("u1", "u1")).toBe(false);
    expect(podeAlterarVinculo("u2", "u1")).toBe(true);
  });
});
