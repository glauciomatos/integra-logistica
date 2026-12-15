"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { esquemaEmpresa } from "@/lib/validacao/esquemas";
import { atualizarEmpresa } from "@/lib/acoes/admin";
import { Botao } from "@/components/ui/botao";
import { Aviso } from "@/components/ui/aviso";
import { CampoFormulario } from "@/components/ui/campo-formulario";

type Entrada = z.input<typeof esquemaEmpresa>;

export function FormularioEmpresa({ nome, documento }: { nome: string; documento: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem?: string }>();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Entrada>({
    resolver: zodResolver(esquemaEmpresa),
    defaultValues: { nome, documento },
  });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((d) =>
        iniciar(async () => {
          const r = await atualizarEmpresa(d);
          if (r.erros) for (const [c, m] of Object.entries(r.erros)) setError(c as keyof Entrada, { message: m });
          setResultado(r);
          if (r.ok) router.refresh();
        }),
      )}
    >
      {resultado?.mensagem ? <Aviso tom={resultado.ok ? "ok" : "critico"}>{resultado.mensagem}</Aviso> : null}
      <CampoFormulario id="nome-empresa" rotulo="Nome da empresa" erro={errors.nome?.message} {...register("nome")} />
      <CampoFormulario id="documento" rotulo="CNPJ (opcional)" inputMode="numeric" ajuda="Somente números ou no formato 00.000.000/0000-00." erro={errors.documento?.message} {...register("documento")} />
      <Botao type="submit" disabled={pendente}>{pendente ? "Salvando…" : "Salvar"}</Botao>
    </form>
  );
}
