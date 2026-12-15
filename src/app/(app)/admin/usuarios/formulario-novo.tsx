"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { esquemaNovoUsuario } from "@/lib/validacao/esquemas";
import { REGRA_SENHA } from "@/lib/auth/senha-regra";
import { criarUsuario } from "@/lib/acoes/admin";
import { Botao } from "@/components/ui/botao";
import { Aviso } from "@/components/ui/aviso";
import { ErroCampo, Rotulo, Selecao } from "@/components/ui/campo";
import { CampoFormulario } from "@/components/ui/campo-formulario";

type Entrada = z.input<typeof esquemaNovoUsuario>;

export function FormularioNovoUsuario({ papeis }: { papeis: { id: string; nome: string }[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem?: string }>();
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<Entrada>({
    resolver: zodResolver(esquemaNovoUsuario),
    defaultValues: { papelId: "" },
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((d) =>
        iniciar(async () => {
          const r = await criarUsuario(d);
          if (r.erros) for (const [c, m] of Object.entries(r.erros)) setError(c as keyof Entrada, { message: m });
          if (r.ok) { reset(); router.refresh(); }
          setResultado(r);
        }),
      )}
    >
      {resultado?.mensagem ? <Aviso tom={resultado.ok ? "ok" : "critico"}>{resultado.mensagem}</Aviso> : null}
      <CampoFormulario id="nome" rotulo="Nome completo" autoComplete="off" erro={errors.nome?.message} {...register("nome")} />
      <CampoFormulario id="email-novo" rotulo="E-mail" type="email" autoComplete="off" erro={errors.email?.message} {...register("email")} />
      <CampoFormulario id="senha-inicial" rotulo="Senha inicial" type="password" autoComplete="new-password" ajuda={REGRA_SENHA.descricao} erro={errors.senha?.message} {...register("senha")} />
      <div>
        <Rotulo htmlFor="papelId">Perfil</Rotulo>
        <Selecao id="papelId" aria-invalid={!!errors.papelId} aria-describedby="erro-papelId" {...register("papelId")}>
          <option value="">Escolha um perfil</option>
          {papeis.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </Selecao>
        <ErroCampo id="erro-papelId" mensagem={errors.papelId?.message} />
      </div>
      <Botao type="submit" disabled={pendente}>{pendente ? "Salvando…" : "Cadastrar"}</Botao>
    </form>
  );
}
