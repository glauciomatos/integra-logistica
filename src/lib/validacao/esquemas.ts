// Esquemas Zod compartilhados entre formulário (navegador) e servidor.
import { z } from "zod";
import { REGRA_SENHA } from "@/lib/auth/senha-regra";

/** Remove caracteres de controle e espaços nas pontas (sanitização de texto livre). */
export const textoLimpo = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().max(max, `Use no máximo ${max} caracteres.`));

export const esquemaLogin = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha.").max(200),
});

export const esquemaSenha = z
  .string()
  .max(200)
  .refine(REGRA_SENHA.teste, REGRA_SENHA.descricao);

export const esquemaNovoUsuario = z.object({
  nome: textoLimpo(120).pipe(z.string().min(3, "Informe o nome completo.")),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(200),
  senha: esquemaSenha,
  papelId: z.string().min(1, "Escolha um perfil."),
});

export const esquemaEmpresa = z.object({
  nome: textoLimpo(120).pipe(z.string().min(3, "Informe o nome da empresa.")),
  documento: z
    .string()
    .trim()
    .transform((s) => s.replace(/\D/g, ""))
    .refine((s) => s === "" || s.length === 14, "CNPJ deve ter 14 dígitos.")
    .optional(),
});

export const TEMAS = ["automatico", "marinho-claro", "marinho-escuro", "roxo-escuro"] as const;
export const esquemaTema = z.enum(TEMAS);

export type DadosLogin = z.infer<typeof esquemaLogin>;
export type DadosNovoUsuario = z.infer<typeof esquemaNovoUsuario>;
export type DadosEmpresa = z.infer<typeof esquemaEmpresa>;

export const esquemaAlterarSenha = z
  .object({
    atual: z.string().min(1, "Informe a senha atual.").max(200),
    nova: esquemaSenha,
    confirmacao: z.string().max(200),
  })
  .refine((d) => d.nova === d.confirmacao, { path: ["confirmacao"], message: "A confirmação não confere com a nova senha." })
  .refine((d) => d.nova !== d.atual, { path: ["nova"], message: "A nova senha deve ser diferente da atual." });

export type DadosAlterarSenha = z.infer<typeof esquemaAlterarSenha>;
