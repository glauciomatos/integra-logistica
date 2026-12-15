import { describe, expect, it } from "vitest";
import { esquemaAlterarSenha, esquemaEmpresa, esquemaLogin, esquemaNovoUsuario, esquemaTema, textoLimpo } from "@/lib/validacao/esquemas";

describe("validação de formulários", () => {
  it("login normaliza o e-mail", () => {
    const r = esquemaLogin.parse({ email: "  Admin@Exemplo.COM ", senha: "x" });
    expect(r.email).toBe("admin@exemplo.com");
  });
  it("login rejeita e-mail inválido", () => expect(esquemaLogin.safeParse({ email: "abc", senha: "x" }).success).toBe(false));

  it("senha forte: 10+ caracteres, maiúscula, minúscula e número", () => {
    const base = { nome: "Ana Souza", email: "ana@ex.com", papelId: "p1" };
    expect(esquemaNovoUsuario.safeParse({ ...base, senha: "curta1A" }).success).toBe(false);
    expect(esquemaNovoUsuario.safeParse({ ...base, senha: "semnumeroAAAA" }).success).toBe(false);
    expect(esquemaNovoUsuario.safeParse({ ...base, senha: "sem-maiuscula1" }).success).toBe(false);
    expect(esquemaNovoUsuario.safeParse({ ...base, senha: "Valida12345" }).success).toBe(true);
  });

  it("sanitiza caracteres de controle e espaços", () => {
    expect(textoLimpo(50).parse("  Nome\u0000 com\u0007 lixo  ")).toBe("Nome com lixo");
  });

  it("limita tamanho de texto", () => expect(textoLimpo(5).safeParse("123456").success).toBe(false));

  it("CNPJ: aceita vazio ou 14 dígitos com máscara", () => {
    expect(esquemaEmpresa.parse({ nome: "Empresa X", documento: "12.345.678/0001-90" }).documento).toBe("12345678000190");
    expect(esquemaEmpresa.safeParse({ nome: "Empresa X", documento: "123" }).success).toBe(false);
    expect(esquemaEmpresa.safeParse({ nome: "Empresa X", documento: "" }).success).toBe(true);
  });

  it("alterar senha exige confirmação igual e senha nova diferente", () => {
    expect(esquemaAlterarSenha.safeParse({ atual: "Antiga12345", nova: "Nova123456A", confirmacao: "outra" }).success).toBe(false);
    expect(esquemaAlterarSenha.safeParse({ atual: "Igual123456", nova: "Igual123456", confirmacao: "Igual123456" }).success).toBe(false);
    expect(esquemaAlterarSenha.safeParse({ atual: "Antiga12345", nova: "Nova123456A", confirmacao: "Nova123456A" }).success).toBe(true);
  });

  it("tema só aceita as opções previstas", () => {
    expect(esquemaTema.safeParse("roxo-escuro").success).toBe(true);
    expect(esquemaTema.safeParse("verde").success).toBe(false);
  });
});
