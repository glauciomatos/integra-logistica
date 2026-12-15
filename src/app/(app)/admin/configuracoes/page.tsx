import type { Metadata } from "next";
import { exigirEmpresa } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { TituloPagina } from "@/components/layout/titulo-pagina";
import { Cartao, CabecalhoCartao } from "@/components/ui/cartao";
import { Aviso } from "@/components/ui/aviso";
import { FormularioEmpresa } from "./formulario-empresa";

export const metadata: Metadata = { title: "Configurações da empresa" };

export default async function ConfiguracoesEmpresa() {
  const ctx = await exigirEmpresa("admin:configuracoes");
  const empresa = await db.empresa.findUniqueOrThrow({ where: { id: ctx.empresa.id } });
  const assistenteConfigurado = Boolean(process.env.AI_API_KEY);
  return (
    <>
      <TituloPagina titulo="Configurações" descricao="Dados da empresa e integrações." />
      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <Cartao>
          <CabecalhoCartao titulo="Dados da empresa" />
          <FormularioEmpresa nome={empresa.nome} documento={empresa.documento ?? ""} />
        </Cartao>
        <Cartao>
          <CabecalhoCartao titulo="Integrações" />
          <div className="space-y-3">
            <Aviso tom={assistenteConfigurado ? "ok" : "atencao"} titulo="Assistente Inteligente de Logística">
              {assistenteConfigurado
                ? "Chave configurada no servidor. A funcionalidade será ativada em uma etapa futura."
                : "Pendente de configuração. Nenhuma API de IA foi configurada; a funcionalidade não está ativa."}
            </Aviso>
            <Aviso tom="atencao" titulo="Consulta de NF-e">
              Pendente. A plataforma valida o formato da chave de acesso, mas não consulta a nota em serviços externos.
            </Aviso>
          </div>
        </Cartao>
      </div>
    </>
  );
}
