"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { esquemaLogin, type DadosLogin } from "@/lib/validacao/esquemas";
import { entrar } from "@/lib/acoes/auth";
import { Botao } from "@/components/ui/botao";
import { Entrada, ErroCampo, Rotulo } from "@/components/ui/campo";
import { Aviso } from "@/components/ui/aviso";

export function FormularioLogin() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [mensagem, setMensagem] = useState<string>();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<DadosLogin>({
    resolver: zodResolver(esquemaLogin),
  });

  const enviar = (dados: DadosLogin) =>
    iniciar(async () => {
      setMensagem(undefined);
      const r = await entrar(dados);
      if (r.ok) {
        router.replace("/");
        router.refresh();
        return;
      }
      if (r.erros) for (const [campo, msg] of Object.entries(r.erros)) setError(campo as keyof DadosLogin, { message: msg });
      setMensagem(r.mensagem);
    });

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="mt-6 space-y-4">
      {mensagem ? <Aviso tom="critico">{mensagem}</Aviso> : null}
      <div>
        <Rotulo htmlFor="email">E-mail</Rotulo>
        <Entrada id="email" type="email" autoComplete="username" aria-invalid={!!errors.email} aria-describedby="erro-email" {...register("email")} />
        <ErroCampo id="erro-email" mensagem={errors.email?.message} />
      </div>
      <div>
        <Rotulo htmlFor="senha">Senha</Rotulo>
        <Entrada id="senha" type="password" autoComplete="current-password" aria-invalid={!!errors.senha} aria-describedby="erro-senha" {...register("senha")} />
        <ErroCampo id="erro-senha" mensagem={errors.senha?.message} />
      </div>
      <Botao type="submit" tamanho="grande" disabled={pendente}>
        {pendente ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
