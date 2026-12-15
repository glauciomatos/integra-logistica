import { exigirContexto } from "@/lib/auth/contexto";
import { menuPermitido } from "@/lib/navegacao";
import { db } from "@/lib/db";
import { Casca } from "@/components/layout/casca";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const ctx = await exigirContexto();
  const naoLidas = await db.notificacao.count({ where: { usuarioId: ctx.usuario.id, lidaEm: null } });
  return (
    <Casca
      menu={menuPermitido(ctx.permissoes)}
      usuario={{ nome: ctx.usuario.nome, email: ctx.usuario.email }}
      papel={ctx.papel?.nome ?? null}
      empresa={ctx.empresa}
      empresas={ctx.empresas}
      naoLidas={naoLidas}
    >
      {children}
    </Casca>
  );
}
