import type { Metadata } from "next";
import Link from "next/link";
import { Activity, Bell, LayoutGrid, Star, Users, GraduationCap, Calculator, ArrowRight } from "lucide-react";
import { exigirContexto } from "@/lib/auth/contexto";
import { db } from "@/lib/db";
import { menuPermitido, TODOS_ITENS } from "@/lib/navegacao";
import { AMBIENTES, resumoAmbiente } from "@/lib/ambientes";
import { temPermissao } from "@/lib/acesso/permissoes";
import { contarAtividades, listarAtividades, veAtividadeDaEmpresa } from "@/lib/dados/atividades";
import { primeiroNome, saudacao } from "@/lib/utils";
import { Cartao, CabecalhoCartao } from "@/components/ui/cartao";
import { EstadoVazio } from "@/components/ui/estado-vazio";
import { Aviso } from "@/components/ui/aviso";
import { CartaoIndicador } from "@/components/dashboard/cartao-indicador";
import { ListaAtividades } from "@/components/dashboard/lista-atividades";
import { IconeMenu } from "@/components/layout/icone";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const ctx = await exigirContexto();
  const agora = new Date();
  const seteDias = new Date(agora.getTime() - 7 * 86400_000);
  const menu = menuPermitido(ctx.permissoes);
  const itensPermitidos = menu.flatMap((s) => s.itens);
  const disponiveis = itensPermitidos.filter((i) => i.disponibilidade.tipo === "disponivel");
  const podeVerUsuarios = temPermissao(ctx.permissoes, "admin:usuarios") && !!ctx.empresa;

  const [atividades, totalSemana, naoLidas, alertas, favoritos, usuariosAtivos] = await Promise.all([
    listarAtividades(ctx, 6),
    contarAtividades(ctx, seteDias),
    db.notificacao.count({ where: { usuarioId: ctx.usuario.id, lidaEm: null } }),
    db.notificacao.findMany({ where: { usuarioId: ctx.usuario.id, lidaEm: null }, orderBy: { criadoEm: "desc" }, take: 3 }),
    db.favorito.findMany({ where: { usuarioId: ctx.usuario.id }, orderBy: { criadoEm: "asc" } }),
    podeVerUsuarios ? db.vinculo.count({ where: { empresaId: ctx.empresa!.id, ativo: true, usuario: { ativo: true } } }) : Promise.resolve(null),
  ]);

  const itensFavoritos = favoritos
    .map((f) => itensPermitidos.find((i) => i.chave === f.chave))
    .filter((i): i is (typeof TODOS_ITENS)[number] => !!i);

  return (
    <div className="space-y-6">
      <section
        className="relative overflow-hidden rounded-3xl border border-borda px-6 py-7 text-menu-texto"
        style={{ background: "linear-gradient(125deg, var(--menu-fundo) 0%, var(--menu-fundo) 55%, color-mix(in srgb, var(--destaque) 28%, var(--menu-fundo)) 100%)" }}
      >
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-72 w-56 skew-x-[-30deg] border-x-[28px] border-white/5" />
        <p className="text-sm">{ctx.empresa?.nome ?? "Sem empresa vinculada"}</p>
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          {saudacao(agora)}, {primeiroNome(ctx.usuario.nome)}!
        </h1>
        <p className="mt-1 text-sm">Aqui está o resumo da plataforma hoje.</p>
      </section>

      <section aria-labelledby="titulo-ambientes">
        <h2 id="titulo-ambientes" className="sr-only">Ambientes</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {AMBIENTES.map((a) => {
            const r = resumoAmbiente(a.chave, menu);
            if (!r.acessivel) return null;
            return (
              <Link key={a.chave} href={`/visao-geral#${a.chave}`} className="group rounded-2xl border border-borda bg-superficie p-5 transition-colors hover:border-destaque">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-destaque-suave text-destaque"><IconeMenu nome={a.icone} className="size-5" /></span>
                  <h3 className="font-semibold">{a.titulo}</h3>
                </div>
                <p className="mt-3 text-sm text-texto-suave">{a.resumo}</p>
                <p className="mt-3 flex items-center gap-1 text-sm font-semibold text-destaque">
                  {r.disponiveis > 0 ? `${r.disponiveis} de ${r.total} módulos disponíveis` : `Primeiros módulos na etapa ${r.proximaEtapa}`}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="titulo-indicadores">
        <h2 id="titulo-indicadores" className="mb-3 text-base font-semibold">Indicadores de resumo</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <CartaoIndicador
            titulo={veAtividadeDaEmpresa(ctx) ? "Atividades da empresa (7 dias)" : "Suas atividades (7 dias)"}
            valor={totalSemana}
            icone={<Activity className="size-7" />}
            tom="destaque"
          />
          <CartaoIndicador titulo="Notificações não lidas" valor={naoLidas} icone={<Bell className="size-7" />} tom={naoLidas > 0 ? "atencao" : "ok"} />
          <CartaoIndicador
            titulo="Módulos disponíveis para você"
            valor={`${disponiveis.length} de ${itensPermitidos.length}`}
            complemento="Os demais chegam nas próximas etapas"
            icone={<LayoutGrid className="size-7" />}
            tom="primaria"
          />
          {usuariosAtivos !== null ? (
            <CartaoIndicador titulo="Usuários ativos na empresa" valor={usuariosAtivos} icone={<Users className="size-7" />} tom="ok" />
          ) : (
            <CartaoIndicador titulo="Seu perfil" valor={<span className="text-lg">{ctx.papel?.nome ?? "Sem perfil"}</span>} icone={<Users className="size-7" />} tom="ok" />
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao>
            <CabecalhoCartao
              titulo="Atividades recentes"
              icone={<Activity className="size-5" />}
              acao={<Link href="/atividades" className="text-sm font-semibold text-destaque hover:underline">Ver todas</Link>}
            />
            <ListaAtividades atividades={atividades} />
          </Cartao>

          <Cartao>
            <CabecalhoCartao titulo="Trilhas em andamento" icone={<GraduationCap className="size-5" />} />
            <EstadoVazio
              icone={<GraduationCap className="size-8" />}
              titulo="Nenhuma trilha iniciada"
              descricao="A trilha de Recebimento e Expedição chega na etapa 4. O seu progresso vai aparecer aqui."
            />
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao>
            <CabecalhoCartao titulo="Alertas" icone={<Bell className="size-5" />} />
            {alertas.length === 0 ? (
              <p className="text-sm text-texto-suave">Nenhum alerta pendente.</p>
            ) : (
              <div className="space-y-2">
                {alertas.map((n) => (
                  <Aviso key={n.id} tom={n.tipo === "critico" ? "critico" : n.tipo === "atencao" ? "atencao" : n.tipo === "sucesso" ? "ok" : "info"} titulo={n.titulo}>
                    {n.mensagem}
                  </Aviso>
                ))}
              </div>
            )}
          </Cartao>

          <Cartao role="region" aria-label="Favoritos">
            <CabecalhoCartao
              titulo="Favoritos"
              icone={<Star className="size-5" />}
              acao={<Link href="/visao-geral" className="text-sm font-semibold text-destaque hover:underline">Escolher</Link>}
            />
            {itensFavoritos.length === 0 ? (
              <p className="text-sm text-texto-suave">Marque com a estrela os módulos e ferramentas que você mais usa, na Visão geral.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-2">
                {itensFavoritos.map((i) => (
                  <li key={i.chave}>
                    <Link href={i.href} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-borda bg-superficie-2 p-2 text-center text-xs font-semibold hover:border-destaque">
                      <IconeMenu nome={i.icone} className="size-6 text-destaque" />
                      {i.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>

          {temPermissao(ctx.permissoes, "ferramentas:usar") ? (
            <Cartao>
              <CabecalhoCartao titulo="Atalhos para calculadoras" icone={<Calculator className="size-5" />} />
              <p className="text-sm text-texto-suave">As calculadoras chegam na etapa 2, com fórmula, premissas, exemplo e testes.</p>
            </Cartao>
          ) : null}

          {!ctx.empresa ? (
            <Aviso tom="atencao" titulo="Sem empresa vinculada">
              Peça ao administrador para vincular você a uma empresa para usar a gestão logística.
            </Aviso>
          ) : null}
        </div>
      </div>
    </div>
  );
}
