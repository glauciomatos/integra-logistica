"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { esquemaAlterarSenha, type DadosAlterarSenha } from "@/lib/validacao/esquemas";
import { REGRA_SENHA } from "@/lib/auth/senha-regra";
import { alterarSenha } from "@/lib/acoes/conta";
import { Botao } from "@/components/ui/botao";
import { Aviso } from "@/components/ui/aviso";
import { CampoFormulario } from "@/components/ui/campo-formulario";

export function FormularioSenha() {
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem?: string }>();
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<DadosAlterarSenha>({ resolver: zodResolver(esquemaAlterarSenha) });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((d) =>
        iniciar(async () => {
          const r = await alterarSenha(d);
          if (r.erros) for (const [c, m] of Object.entries(r.erros)) setError(c as keyof DadosAlterarSenha, { message: m });
          if (r.ok) reset();
          setResultado(r);
        }),
      )}
    >
      {resultado?.mensagem ? <Aviso tom={resultado.ok ? "ok" : "critico"}>{resultado.mensagem}</Aviso> : null}
      <CampoFormulario id="atual" rotulo="Senha atual" type="password" autoComplete="current-password" erro={errors.atual?.message} {...register("atual")} />
      <CampoFormulario id="nova" rotulo="Nova senha" type="password" autoComplete="new-password" ajuda={REGRA_SENHA.descricao} erro={errors.nova?.message} {...register("nova")} />
      <CampoFormulario id="confirmacao" rotulo="Confirme a nova senha" type="password" autoComplete="new-password" erro={errors.confirmacao?.message} {...register("confirmacao")} />
      <Botao type="submit" disabled={pendente}>{pendente ? "Salvando…" : "Alterar senha"}</Botao>
    </form>
  );
}
