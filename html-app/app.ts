// App HTML de arquivo único (etapa 2). Roda offline, sem servidor; os dados ficam no navegador (localStorage).
// Reaproveita o motor de cálculo, o catálogo de navegação e os perfis da versão Next.js.
import {
  CALCULADORAS,
  TODAS_CALCULADORAS,
  CATEGORIAS,
  campoVisivel,
  conferir,
  formatarNumero,
  porSlug,
  validarEntrada,
  type Calculadora,
  type CategoriaCalculadora,
  type LinhaResultado,
  type ResultadoCalculo,
  type Tom,
  type ValoresBrutos,
} from "@/lib/calculadoras";
import { MENU, type ItemMenu, type SecaoMenu } from "@/lib/navegacao";
import { AREAS, INDICADORES, POLARIDADE, indicadorDoCalculo, indicadorPorSlug, type AreaIndicador, type Indicador } from "@/lib/indicadores";
import { PAPEIS_PADRAO, PERMISSOES, type ChavePapel, type ChavePermissao } from "@/lib/acesso/permissoes";
import { ICONES } from "./icones.gerado";

// ---------------------------------------------------------------- utilidades
const NOME_APP = "Integra Logística";
const CHAVE = "integra-logistica:v1";
const ETAPAS_CONCLUIDAS = 3;
const TOTAL_ETAPAS = 7;

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function ic(nome: string, extra = "") {
  return `<svg class="ic ${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] ?? ICONES.Circle ?? ""}</svg>`;
}
function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
function iniciais(nome: string) {
  return (
    nome
      .split(/\s+/)
      .filter((p) => /^\p{L}/u.test(p))
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "U"
  );
}
const fmtData = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
function dataHora(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : fmtData.format(d);
}
function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}
function valorTexto(l: LinhaResultado) {
  return typeof l.valor === "number" ? formatarNumero(l.valor, l.casas ?? 2) : l.valor;
}

// ---------------------------------------------------------------- estado local
type Registro = { id: string; slug: string; data: string; entrada: ValoresBrutos; resumo: string; tom: Tom };
type Estado = {
  versao: 1;
  tema: "marinho-claro" | "marinho-escuro" | "roxo-escuro" | "automatico";
  perfil: { nome: string; papel: ChavePapel };
  favoritos: string[];
  historico: Registro[];
  lidas: string[];
  rascunhos: Record<string, ValoresBrutos>;
};
const TEMAS: { id: Estado["tema"]; nome: string; cores: string[] }[] = [
  { id: "marinho-claro", nome: "Azul-marinho (claro)", cores: ["#0b2545", "#1f6fe0", "#f3f6fa", "#ffffff"] },
  { id: "marinho-escuro", nome: "Azul-marinho (escuro)", cores: ["#060e1a", "#4f8ff7", "#0f1d31", "#15263f"] },
  { id: "roxo-escuro", nome: "Roxo escuro", cores: ["#0b0b14", "#7954f6", "#191927", "#35d6a4"] },
  { id: "automatico", nome: "Automático (segue o aparelho)", cores: ["#0b2545", "#f3f6fa", "#091322", "#4f8ff7"] },
];
const PADRAO: Estado = {
  versao: 1,
  tema: "marinho-claro",
  perfil: { nome: "Usuário de demonstração", papel: "administrador" },
  favoritos: [],
  historico: [],
  lidas: [],
  rascunhos: {},
};
const LIMITE_HISTORICO = 200;

function texto(v: unknown, max: number) {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}
function brutosSeguros(v: unknown): ValoresBrutos {
  const r: ValoresBrutos = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v).slice(0, 30)) if (/^\w{1,30}$/.test(k) && typeof x === "string") r[k] = x.slice(0, 40);
  return r;
}
/** Aceita apenas o formato conhecido (usado ao carregar e ao importar backup). */
function sanear(bruto: unknown): Estado {
  const e = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const perfil = (e.perfil && typeof e.perfil === "object" ? e.perfil : {}) as Record<string, unknown>;
  const slugs = new Set(TODAS_CALCULADORAS.map((c) => c.slug));
  const tema = TEMAS.some((t) => t.id === e.tema) ? (e.tema as Estado["tema"]) : PADRAO.tema;
  const papel = (Object.keys(PAPEIS_PADRAO) as ChavePapel[]).includes(perfil.papel as ChavePapel) ? (perfil.papel as ChavePapel) : PADRAO.perfil.papel;
  const historico = Array.isArray(e.historico)
    ? e.historico
        .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && slugs.has((r as Record<string, unknown>).slug as string))
        .slice(0, LIMITE_HISTORICO)
        .map((r) => ({
          id: texto(r.id, 40) ?? String(Math.random()),
          slug: r.slug as string,
          data: texto(r.data, 40) ?? new Date().toISOString(),
          entrada: brutosSeguros(r.entrada),
          resumo: texto(r.resumo, 200) ?? "",
          tom: (["neutro", "ok", "atencao", "critico"].includes(r.tom as string) ? r.tom : "neutro") as Tom,
        }))
    : [];
  const rascunhos: Record<string, ValoresBrutos> = {};
  if (e.rascunhos && typeof e.rascunhos === "object") for (const [k, v] of Object.entries(e.rascunhos)) if (slugs.has(k)) rascunhos[k] = brutosSeguros(v);
  return {
    versao: 1,
    tema,
    perfil: { nome: (texto(perfil.nome, 60) ?? "").trim() || PADRAO.perfil.nome, papel },
    favoritos: Array.isArray(e.favoritos) ? [...new Set(e.favoritos.filter((s): s is string => typeof s === "string" && CALCULADORAS.some((c) => c.slug === s)))] : [],
    historico,
    lidas: Array.isArray(e.lidas) ? e.lidas.filter((s): s is string => typeof s === "string").slice(0, 50) : [],
    rascunhos,
  };
}
let armazenamentoOk = true;
function carregar(): Estado {
  try {
    const t = localStorage.getItem(CHAVE);
    return t ? sanear(JSON.parse(t)) : structuredClone(PADRAO);
  } catch {
    armazenamentoOk = false;
    return structuredClone(PADRAO);
  }
}
let estado = carregar();
function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
  } catch {
    armazenamentoOk = false;
  }
}

// ---------------------------------------------------------------- perfis e menu
function permissoes(): readonly ChavePermissao[] {
  return PAPEIS_PADRAO[estado.perfil.papel].permissoes;
}
function permitido(item: ItemMenu) {
  if (!item.permissao) return true;
  const lista = Array.isArray(item.permissao) ? item.permissao : [item.permissao];
  return lista.some((p) => permissoes().includes(p));
}
/** O que já funciona nesta versão HTML (sem servidor). */
const DISPONIVEL_HTML = new Set(["dashboard", "visao-geral", "atividades", "calculadoras", "indicadores", "perfis", "configuracoes-empresa"]);
const REQUER_SERVIDOR = new Set(["usuarios"]);
function situacao(item: ItemMenu): { tipo: "ok" } | { tipo: "servidor" } | { tipo: "em-breve"; texto: string } {
  if (DISPONIVEL_HTML.has(item.chave)) return { tipo: "ok" };
  if (REQUER_SERVIDOR.has(item.chave)) return { tipo: "servidor" };
  const d = item.disponibilidade;
  return { tipo: "em-breve", texto: d.tipo === "em-breve" ? `Etapa ${d.etapa}${d.fase === "Fase 2" ? " · Fase 2" : ""}` : "Versão com servidor" };
}
function menuVisivel(): SecaoMenu[] {
  return MENU.map((s) => ({ ...s, itens: s.itens.filter(permitido) })).filter((s) => s.itens.length > 0);
}
const TODOS = MENU.flatMap((s) => s.itens);

// ---------------------------------------------------------------- notificações (avisos do próprio app, sem dados fictícios)
const AVISOS = [
  { id: "etapa2", titulo: "Calculadoras disponíveis", texto: "As 16 calculadoras da etapa 2 já podem ser usadas, com fórmula, exemplo e conferência dos cálculos.", link: "#/ferramentas/calculadoras", icone: "Calculator" },
  { id: "backup", titulo: "Seus dados ficam neste aparelho", texto: "O histórico e os favoritos ficam salvos só neste navegador. Faça um backup em Configurações.", link: "#/configuracoes", icone: "Save" },
  { id: "kpis-etapa3", titulo: "Biblioteca de indicadores disponível", texto: "10 indicadores com definição, fórmula, interpretação, ações corretivas e cálculo na própria ficha.", link: "#/ferramentas/indicadores", icone: "Gauge" },
];
const naoLidas = () => AVISOS.filter((a) => !estado.lidas.includes(a.id)).length;

// ---------------------------------------------------------------- rotas
type Rota = { caminho: string; params: URLSearchParams };
function rotaAtual(): Rota {
  const h = decodeURIComponent(location.hash.replace(/^#/, "")) || "/";
  const [caminho, q] = h.split("?");
  return { caminho: caminho || "/", params: new URLSearchParams(q ?? "") };
}
function itemDaRota(caminho: string) {
  return TODOS.filter((i) => i.href !== "/")
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => caminho === i.href || caminho.startsWith(i.href + "/"));
}

// ---------------------------------------------------------------- casca
const raiz = document.getElementById("app")!;

function casca() {
  const rota = rotaAtual();
  const atual = rota.caminho === "/" ? TODOS[0] : itemDaRota(rota.caminho);
  const menu = menuVisivel()
    .map(
      (s) => `<div class="menu-secao"><div class="menu-titulo">${esc(s.titulo)}</div>${s.itens
        .map((i) => {
          const st = situacao(i);
          const ativo = atual?.chave === i.chave ? ' aria-current="page"' : "";
          const selo = st.tipo === "ok" ? "" : `<span class="em-breve">${st.tipo === "servidor" ? "Servidor" : "Em breve"}</span>`;
          return `<a class="item" href="#${i.href}"${ativo}>${ic(i.icone)}<span>${esc(i.titulo)}</span>${selo}</a>`;
        })
        .join("")}</div>`,
    )
    .join("");
  const papel = PAPEIS_PADRAO[estado.perfil.papel];
  const n = naoLidas();
  const navInferior = [
    { href: "/", rotulo: "Início", icone: "House", chave: "dashboard" },
    { href: "/ferramentas/calculadoras", rotulo: "Calculadoras", icone: "Calculator", chave: "calculadoras" },
    { href: "/ferramentas/indicadores", rotulo: "Indicadores", icone: "Gauge", chave: "indicadores" },
    { href: "/atividades", rotulo: "Atividades", icone: "ClockFading", chave: "atividades" },
  ]
    .filter((x) => permitido(TODOS.find((i) => i.chave === x.chave)!))
    .map((x) => `<a href="#${x.href}"${atual?.chave === x.chave ? ' aria-current="page"' : ""}>${ic(x.icone)}<span>${x.rotulo}</span></a>`)
    .join("");
  raiz.innerHTML = `
  <div class="casca">
    <nav class="menu" id="menu" aria-label="Menu principal">
      <a class="marca" href="#/"><span class="marca-logo">${ic("Boxes")}</span><span><b>${NOME_APP}</b><small>Gestão · Ferramentas · Aprendizagem</small></span></a>
      ${menu}
      <p class="aviso-local">Versão em arquivo único: funciona sem internet e guarda os dados só neste aparelho.</p>
    </nav>
    <div class="principal">
      <header class="topo">
        <button class="botao-icone abrir-menu" data-acao="abrir-menu" aria-label="Abrir menu" aria-controls="menu">${ic("Menu")}</button>
        <div class="busca" role="search">
          ${ic("Search")}
          <label class="sr" for="busca">Buscar</label>
          <input id="busca" type="search" placeholder="Buscar calculadoras e módulos" autocomplete="off" aria-controls="busca-resultados" />
          <div class="busca-resultados oculto" id="busca-resultados" role="listbox" aria-label="Resultados da busca"></div>
        </div>
        <div class="topo-acoes">
          <button class="botao-icone" data-acao="notificacoes" aria-label="Notificações${n ? ` (${n} não lidas)` : ""}" aria-expanded="false" aria-controls="painel-notificacoes">${ic("Bell")}${n ? `<span class="contador">${n}</span>` : ""}</button>
          <a class="usuario" href="#/configuracoes" aria-label="Perfil e configurações"><span class="avatar" aria-hidden="true">${esc(iniciais(estado.perfil.nome))}</span><span><b>${esc(estado.perfil.nome)}</b><small>${esc(papel.nome)} · perfil local</small></span></a>
        </div>
        <div class="painel-notificacoes oculto" id="painel-notificacoes" role="dialog" aria-label="Notificações"></div>
      </header>
      <main class="conteudo" id="conteudo" tabindex="-1"></main>
    </div>
  </div>
  <div class="fundo-menu" data-acao="fechar-menu"></div>
  <nav class="nav-inferior" aria-label="Navegação rápida">${navInferior}<button data-acao="abrir-menu" aria-label="Abrir menu completo">${ic("Menu")}<span>Menu</span></button></nav>`;
}

function cabecalho(titulo: string, subtitulo: string, trilha?: [string, string][], acoes = "") {
  const t = trilha?.length ? `<div class="trilha-nav">${trilha.map(([h, r]) => `<a href="#${h}">${esc(r)}</a>`).join(" › ")}</div>` : "";
  return `<div class="cabecalho-pagina"><div>${t}<h1>${esc(titulo)}</h1><p class="suave">${esc(subtitulo)}</p></div>${acoes ? `<div class="acoes">${acoes}</div>` : ""}</div>`;
}
function vazio(icone: string, textoHtml: string) {
  return `<div class="vazio">${ic(icone)}<p>${textoHtml}</p></div>`;
}

// ---------------------------------------------------------------- páginas
function paginaDashboard() {
  const papel = PAPEIS_PADRAO[estado.perfil.papel];
  const itensMvp = TODOS.length;
  const prontos = TODOS.filter((i) => situacao(i).tipo === "ok").length;
  const amb = (titulo: string, icone: string, href: string, textoAmb: string, selo: string) =>
    `<a class="ambiente" href="#${href}"><b>${ic(icone)} ${titulo}</b><small>${textoAmb}</small><span class="selo" style="align-self:flex-start">${selo}</span></a>`;
  const ind = (rotulo: string, icone: string, valor: string | number, faixa: string, nota: string) =>
    `<div class="cartao indicador" style="--faixa:var(${faixa})"><div class="rotulo">${ic(icone)} ${rotulo}</div><div class="valor">${valor}</div><div class="suave pequeno">${nota}</div></div>`;
  const favs = estado.favoritos.map(porSlug).filter((c): c is Calculadora => !!c);
  const recentes = estado.historico.slice(0, 5);
  const podeFerramentas = permissoes().includes("ferramentas:usar");
  const atalhos = (Object.keys(CATEGORIAS) as CategoriaCalculadora[])
    .map((c) => `<a class="atalho" href="#/ferramentas/calculadoras?cat=${c}"><span class="ic-caixa">${ic(ICONE_CAT[c])}</span><b>${esc(CATEGORIAS[c].titulo)}</b><small>${CALCULADORAS.filter((x) => x.categoria === c).length} calculadoras</small></a>`)
    .join("") + `<a class="atalho" href="#/ferramentas/indicadores"><span class="ic-caixa">${ic("Gauge")}</span><b>Indicadores</b><small>${INDICADORES.length} fichas de KPI</small></a>`;
  const perc = Math.round((ETAPAS_CONCLUIDAS / TOTAL_ETAPAS) * 100);
  return `
  <section class="hero" aria-labelledby="ola">
    <h1 id="ola">${saudacao()}, ${esc(estado.perfil.nome.split(" ")[0])}</h1>
    <p>Perfil: ${esc(papel.nome)}. Escolha um ambiente para começar.</p>
    <div class="ambientes">
      ${amb("Gestão logística", "Warehouse", "/visao-geral", "Estoques, armazenagem, recebimento, expedição e transportes.", "Em construção · etapa 5")}
      ${amb("Ferramentas técnicas", "Calculator", "/ferramentas/calculadoras", "16 calculadoras e 10 indicadores, com fórmula, exemplo e conferência.", "Disponível")}
      ${amb("Aprendizagem", "GraduationCap", "/visao-geral", "Biblioteca, trilhas, exercícios e estudos de caso.", "Em construção · etapa 4")}
    </div>
  </section>
  <section aria-label="Indicadores de resumo" class="grade g4" style="margin-bottom:20px">
    ${ind("Calculadoras disponíveis", "Calculator", CALCULADORAS.length, "--destaque", "12 técnicas + 4 dos materiais")}
    ${ind("Indicadores na biblioteca", "Gauge", INDICADORES.length, "--ok", `Cálculos salvos: ${estado.historico.length}`)}
    ${ind("Ferramentas favoritas", "Star", estado.favoritos.length, "--atencao", "Marque com a estrela")}
    ${ind("Módulos prontos", "LayoutDashboard", `${prontos}/${itensMvp}`, "--primaria", "Nesta versão em arquivo único")}
  </section>
  <div class="grade g2">
    <section class="cartao" aria-labelledby="t-fav">
      <h2 id="t-fav">${ic("Star")} Ferramentas favoritas</h2>
      ${favs.length ? `<ul class="lista">${favs.map((c) => `<li>${ic(ICONE_CAT[c.categoria])}<div><a href="#/ferramentas/calculadoras/${c.slug}">${esc(c.titulo)}</a><div class="suave pequeno">${esc(c.resumo)}</div></div></li>`).join("")}</ul>` : vazio("Star", podeFerramentas ? 'Nenhuma favorita ainda. Abra uma <a href="#/ferramentas/calculadoras">calculadora</a> e toque na estrela.' : "Seu perfil não usa ferramentas.")}
    </section>
    <section class="cartao" aria-labelledby="t-ativ">
      <h2 id="t-ativ">${ic("ClockFading")} Atividades recentes</h2>
      ${recentes.length ? listaHistorico(recentes) + `<p style="margin-top:10px"><a href="#/atividades">Ver todas</a></p>` : vazio("ClockFading", "Nenhum cálculo salvo ainda. Use “Salvar no histórico” numa calculadora.")}
    </section>
    <section class="cartao" aria-labelledby="t-trilhas">
      <h2 id="t-trilhas">${ic("GraduationCap")} Trilhas em andamento</h2>
      ${vazio("GraduationCap", 'As trilhas de aprendizagem chegam na etapa 4. Enquanto isso, pratique com as <a href="#/ferramentas/calculadoras?cat=materiais">calculadoras baseadas nos materiais</a>.')}
    </section>
    <section class="cartao" aria-labelledby="t-and">
      <h2 id="t-and">${ic("ListChecks")} Andamento da plataforma</h2>
      <div style="display:flex;gap:16px;align-items:center">
        <div class="anel" style="--p:${perc}" role="img" aria-label="${ETAPAS_CONCLUIDAS} de ${TOTAL_ETAPAS} etapas concluídas"><span>${perc}%</span></div>
        <div><b>${ETAPAS_CONCLUIDAS} de ${TOTAL_ETAPAS} etapas concluídas</b><p class="suave pequeno">Etapa 1: estrutura central. Etapa 2: calculadoras. Etapa 3: indicadores. Próxima: aprendizagem.</p><a href="#/visao-geral">Ver o que vem a seguir</a></div>
      </div>
    </section>
  </div>
  ${podeFerramentas ? `<section class="cartao" style="margin-top:16px" aria-labelledby="t-atalhos"><h2 id="t-atalhos">${ic("Sparkles")} Atalhos</h2><div class="atalhos">${atalhos}</div></section>` : ""}`;
}

const ICONE_CAT: Record<CategoriaCalculadora, string> = {
  estoques: "Boxes",
  armazenagem: "Warehouse",
  "recebimento-expedicao": "PackageCheck",
  operacoes: "Gauge",
  transportes: "Truck",
};

/** Cálculos que só existem na biblioteca de indicadores abrem a ficha do indicador. */
function hrefCalculo(slug: string) {
  const ind = indicadorDoCalculo(slug);
  return ind && !CALCULADORAS.some((c) => c.slug === slug) ? `/ferramentas/indicadores/${ind.slug}` : `/ferramentas/calculadoras/${slug}`;
}

function listaHistorico(regs: Registro[]) {
  return `<ul class="lista">${regs
    .map((r) => {
      const c = porSlug(r.slug)!;
      const selo = r.tom === "neutro" ? "" : `<span class="selo ${r.tom}">${r.tom === "ok" ? "Dentro do esperado" : r.tom === "atencao" ? "Atenção" : "Crítico"}</span>`;
      return `<li>${ic(ICONE_CAT[c.categoria])}<div style="flex:1;min-width:0"><a href="#${hrefCalculo(c.slug)}?h=${encodeURIComponent(r.id)}">${esc(c.titulo)}</a><div class="suave pequeno">${esc(r.resumo)} · ${esc(dataHora(r.data))}</div></div>${selo}</li>`;
    })
    .join("")}</ul>`;
}

function paginaVisaoGeral() {
  const secoes = menuVisivel()
    .map((s) => {
      const itens = s.itens
        .map((i) => {
          const st = situacao(i);
          const selo = st.tipo === "ok" ? `<span class="selo ok">Disponível</span>` : st.tipo === "servidor" ? `<span class="selo">Versão com servidor</span>` : `<span class="selo atencao">${esc(st.texto)}</span>`;
          return `<li>${ic(i.icone)}<div style="flex:1"><a href="#${i.href}">${esc(i.titulo)}</a><div class="suave pequeno">${esc(i.descricao)}</div></div>${selo}</li>`;
        })
        .join("");
      return `<section class="cartao"><h2>${esc(s.titulo)}</h2><ul class="lista">${itens}</ul></section>`;
    })
    .join("");
  return (
    cabecalho("Visão geral", "Os ambientes da plataforma, o que já funciona e o que vem nas próximas etapas.") +
    `<div class="aviso" style="margin-bottom:16px">${ic("Info")}<span>Os três ambientes se ligam: o que se aprende na Aprendizagem é praticado nas Ferramentas e aplicado na Gestão. Os módulos “em breve” mostram apenas a descrição: nenhum dado é simulado.</span></div><div class="grade g2">${secoes}</div>`
  );
}

function paginaAtividades() {
  const acoes = estado.historico.length ? `<button class="botao perigo pequeno" data-acao="limpar-historico">${ic("Trash2")} Limpar histórico</button>` : "";
  return (
    cabecalho("Atividades recentes", "Cálculos que você salvou neste aparelho, do mais novo para o mais antigo.", [["/", "Início"]], acoes) +
    `<section class="cartao">${estado.historico.length ? listaHistorico(estado.historico) : vazio("ClockFading", 'Nenhuma atividade ainda. Abra uma <a href="#/ferramentas/calculadoras">calculadora</a>, calcule e toque em “Salvar no histórico”.')}</section>`
  );
}

function paginaCalculadoras(params: URLSearchParams) {
  const cat = params.get("cat") ?? "todas";
  const chips = [["todas", "Todas"], ...(Object.keys(CATEGORIAS) as CategoriaCalculadora[]).map((c) => [c, CATEGORIAS[c].titulo]), ["materiais", "Dos materiais"], ["favoritas", "Favoritas"]]
    .map(([v, r]) => `<a class="chip" role="button" href="#/ferramentas/calculadoras${v === "todas" ? "" : `?cat=${v}`}" aria-pressed="${cat === v}" style="display:inline-flex;align-items:center;text-decoration:none">${esc(r)}</a>`)
    .join("");
  const lista = CALCULADORAS.filter((c) =>
    cat === "todas" ? true : cat === "materiais" ? c.fonte.tipo === "material" : cat === "favoritas" ? estado.favoritos.includes(c.slug) : c.categoria === cat,
  );
  const cards = lista
    .map(
      (c) => `<a class="cartao card-calc" href="#/ferramentas/calculadoras/${c.slug}">
        <div class="topo-card"><span class="selo destaque">${ic(ICONE_CAT[c.categoria])} ${esc(CATEGORIAS[c.categoria].titulo)}</span>${estado.favoritos.includes(c.slug) ? `<span class="estrela" aria-pressed="true" aria-label="Favorita">${ic("Star")}</span>` : ""}</div>
        <h2>${esc(c.titulo)}</h2><p class="suave">${esc(c.resumo)}</p>
        <span class="selo ${c.fonte.tipo === "material" ? "ok" : ""}" style="align-self:flex-start">${c.fonte.tipo === "material" ? "Baseada nos materiais" : "Conteúdo complementar"}</span></a>`,
    )
    .join("");
  return (
    cabecalho("Calculadoras", "Cada calculadora mostra a fórmula, as premissas, um exemplo e a fonte. Os números são conferidos por testes automáticos.", [["/", "Início"]]) +
    `<div class="filtros" role="group" aria-label="Filtrar por área">${chips}</div>` +
    (cards ? `<div class="grade g3">${cards}</div>` : `<section class="cartao">${vazio("Star", "Nenhuma calculadora neste filtro.")}</section>`)
  );
}

// --- página da calculadora
let calcAtual: { calc: Calculadora; brutos: ValoresBrutos; tocados: Set<string>; forcar: boolean; ultimo?: ResultadoCalculo } | null = null;

function campoHtml(c: Calculadora, id: string) {
  const campo = c.campos.find((x) => x.id === id)!;
  const valor = calcAtual!.brutos[campo.id] ?? "";
  const ajudaId = `ajuda-${campo.id}`;
  const erroId = `erro-${campo.id}`;
  let controle: string;
  if (campo.tipo === "opcao") {
    controle = `<select id="f-${campo.id}" name="${campo.id}" aria-describedby="${erroId} ${ajudaId}">${campo.opcoes!.map((o) => `<option value="${esc(o.valor)}"${o.valor === valor ? " selected" : ""}>${esc(o.rotulo)}</option>`).join("")}</select>`;
  } else {
    const modo = campo.tipo === "hora" ? 'inputmode="numeric" placeholder="HH:MM"' : 'inputmode="decimal"';
    controle = `<input id="f-${campo.id}" name="${campo.id}" type="text" ${modo} value="${esc(valor)}" maxlength="20" autocomplete="off" aria-describedby="${erroId} ${ajudaId}" />`;
  }
  return `<div class="campo" data-campo="${campo.id}">
    <label for="f-${campo.id}">${esc(campo.rotulo)}${campo.opcional ? "" : ' <span aria-hidden="true" class="suave">*</span>'}</label>
    <div class="entrada">${controle}${campo.unidade ? `<span class="unidade">${esc(campo.unidade)}</span>` : ""}</div>
    <div class="erro" id="${erroId}" role="alert"></div>
    ${campo.ajuda ? `<div class="ajuda" id="${ajudaId}">${esc(campo.ajuda)}</div>` : `<span id="${ajudaId}"></span>`}
  </div>`;
}

function camposHtml(c: Calculadora) {
  return c.campos.filter((f) => campoVisivel(f, calcAtual!.brutos)).map((f) => campoHtml(c, f.id)).join("");
}

function iniciarCalculo(c: Calculadora, params: URLSearchParams) {
  const doHistorico = params.get("h") ? estado.historico.find((r) => r.id === params.get("h") && r.slug === c.slug) : undefined;
  const brutos: ValoresBrutos = {};
  for (const f of c.campos) if (f.tipo === "opcao") brutos[f.id] = f.opcoes![0]!.valor;
  Object.assign(brutos, doHistorico?.entrada ?? estado.rascunhos[c.slug] ?? {});
  calcAtual = { calc: c, brutos, tocados: new Set(Object.keys(brutos).filter((k) => brutos[k] !== "")), forcar: false };
  return doHistorico ? `<div class="aviso" style="margin-bottom:12px">${ic("ClockFading")}<span>Valores carregados do histórico de ${esc(dataHora(doHistorico.data))}.</span></div>` : "";
}
function formulaHtml(linhas: string[], titulo = "Fórmula utilizada") {
  return `<section class="formula" aria-labelledby="t-formula"><h2 id="t-formula" class="pequeno suave" style="text-transform:uppercase;letter-spacing:.06em">${esc(titulo)}</h2><ol>${linhas.map((f) => `<li>${esc(f)}</li>`).join("")}</ol></section>`;
}
function formularioHtml(c: Calculadora) {
  return `<div class="calc-layout">
    <section class="cartao" aria-labelledby="t-dados">
      <h2 id="t-dados">${ic("Calculator")} Dados de entrada</h2>
      <form id="form-calc" novalidate>
        <div id="campos">${camposHtml(c)}</div>
        <p class="suave pequeno">* Campo obrigatório. Use vírgula ou ponto para decimais.</p>
        <div class="acoes">
          <button class="botao" type="submit">${ic("Calculator")} Calcular</button>
          <button class="botao secundario" type="button" data-acao="exemplo">${ic("BookOpen")} Carregar exemplo</button>
          <button class="botao secundario" type="button" data-acao="limpar">${ic("RotateCcw")} Limpar</button>
        </div>
      </form>
    </section>
    <section class="cartao resultado" id="resultado" aria-live="polite" aria-labelledby="t-res"></section>
  </div>`;
}
function secaoConferir() {
  return `<details class="secao" id="secao-conferir"><summary>${ic("CircleCheck")} Conferir os cálculos</summary><div class="corpo"><p>Roda os casos de teste deste cálculo (os mesmos dos testes automáticos) e compara com os valores esperados.</p><button class="botao secundario pequeno" data-acao="conferir">${ic("CircleCheck")} Conferir agora</button><div id="conferencia" aria-live="polite"></div></div></details>`;
}
function secaoHistorico(slug: string) {
  return `<details class="secao"><summary>${ic("ClockFading")} Histórico deste cálculo</summary><div class="corpo" id="hist-calc">${historicoCalc(slug)}</div></details>`;
}

function paginaCalculadora(slug: string, params: URLSearchParams) {
  const c = CALCULADORAS.find((x) => x.slug === slug);
  if (!c) return paginaNaoEncontrada();
  const avisoHist = iniciarCalculo(c, params);
  const fav = estado.favoritos.includes(slug);
  const ind = indicadorDoCalculo(slug);
  const exemploRotulo = c.fonte.tipo === "material" ? "Exercício do material didático (empresas fictícias)" : "Exemplo fictício, para demonstração";
  const fonte =
    c.fonte.tipo === "material"
      ? `<p><span class="selo ok">Baseada nos materiais</span></p><p>${esc(c.fonte.descricao)}</p><ul>${c.fonte.materiais.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>`
      : `<p><span class="selo">Conteúdo complementar</span></p><p>Os materiais enviados não trazem esta fórmula. Ela vem da literatura clássica de logística:</p><ul>${c.fonte.referencias.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`;
  return `
  ${cabecalho(c.titulo, c.resumo, [["/", "Início"], ["/ferramentas/calculadoras", "Calculadoras"]], `<button class="botao secundario pequeno estrela" data-acao="favoritar" aria-pressed="${fav}">${ic("Star")} ${fav ? "Favorita" : "Favoritar"}</button>`)}
  ${avisoHist}
  ${ind ? `<div class="aviso" style="margin-bottom:12px">${ic("Gauge")}<span>Este cálculo também é um indicador. <a href="#/ferramentas/indicadores/${ind.slug}">Ver a ficha do indicador ${esc(ind.sigla ?? ind.nome)}</a>: objetivo, frequência, interpretação e ações corretivas.</span></div>` : ""}
  ${formulaHtml(c.formula)}
  ${formularioHtml(c)}
  <details class="secao" open><summary>${ic("BookOpen")} Explicação técnica</summary><div class="corpo"><p>${esc(c.explicacao)}</p></div></details>
  <details class="secao" open><summary>${ic("Info")} Premissas adotadas</summary><div class="corpo"><ul>${c.premissas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div></details>
  <details class="secao"><summary>${ic("Sparkles")} Exemplo prático</summary><div class="corpo"><p><span class="selo atencao">${exemploRotulo}</span></p><p>${esc(c.exemplo.descricao)}</p><button class="botao secundario pequeno" data-acao="exemplo">${ic("BookOpen")} Usar este exemplo</button></div></details>
  <details class="secao"><summary>${ic("Library")} Fonte</summary><div class="corpo">${fonte}</div></details>
  ${secaoConferir()}
  ${secaoHistorico(slug)}`;
}

// --- biblioteca de indicadores
function seloPolaridade(i: Indicador) {
  return `<span class="selo ${i.polaridade === "faixa" ? "atencao" : "destaque"}">${i.polaridade === "maior" ? "↑ " : i.polaridade === "menor" ? "↓ " : "↕ "}${esc(POLARIDADE[i.polaridade])}</span>`;
}
function nomeIndicador(i: Indicador) {
  return i.sigla ? `${i.sigla} · ${i.nome}` : i.nome;
}
function paginaIndicadores(params: URLSearchParams) {
  const area = params.get("area") ?? "todas";
  const chips = [["todas", "Todos"], ...(Object.entries(AREAS) as [AreaIndicador, string][])]
    .map(([v, r]) => `<a class="chip" role="button" href="#/ferramentas/indicadores${v === "todas" ? "" : `?area=${v}`}" aria-pressed="${area === v}" style="display:inline-flex;align-items:center;text-decoration:none">${esc(r)}</a>`)
    .join("");
  const cards = INDICADORES.filter((i) => area === "todas" || i.area === area)
    .map(
      (i) => `<a class="cartao card-calc card-kpi" href="#/ferramentas/indicadores/${i.slug}">
      <div class="topo-card"><span class="selo">${esc(AREAS[i.area])}</span>${i.sigla ? `<b class="sigla">${esc(i.sigla)}</b>` : ""}</div>
      <h2>${esc(i.nome)}</h2><p class="suave">${esc(i.definicao)}</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:auto">${seloPolaridade(i)}<span class="selo">${esc(i.unidade)}</span></div></a>`,
    )
    .join("");
  return (
    cabecalho("Indicadores", "Biblioteca de KPIs logísticos: o que medem, como calcular, como interpretar e o que fazer quando estão ruins.", [["/", "Início"]]) +
    `<div class="filtros" role="group" aria-label="Filtrar por área">${chips}</div><div class="grade g3">${cards}</div>`
  );
}
function paginaIndicador(slug: string, params: URLSearchParams) {
  const i = indicadorPorSlug(slug);
  const c = i ? porSlug(i.calculo) : undefined;
  if (!i || !c) return paginaNaoEncontrada();
  const avisoHist = iniciarCalculo(c, params);
  const ficha = (titulo: string, icone: string, corpo: string) => `<div class="cartao"><h2 class="pequeno suave" style="display:flex;gap:6px;align-items:center;text-transform:uppercase;letter-spacing:.05em;font-size:.75rem">${ic(icone)} ${titulo}</h2><div style="margin-top:6px">${corpo}</div></div>`;
  const naLista = CALCULADORAS.some((x) => x.slug === c.slug);
  const relacionados = i.relacionados.map(indicadorPorSlug).filter((x): x is Indicador => !!x);
  return `
  ${cabecalho(nomeIndicador(i), i.definicao, [["/", "Início"], ["/ferramentas/indicadores", "Indicadores"]])}
  ${avisoHist}
  <div style="display:flex;flex-wrap:wrap;gap:6px;margin:-8px 0 16px"><span class="selo">${esc(AREAS[i.area])}</span>${seloPolaridade(i)}</div>
  <div class="grade g4" style="margin-bottom:16px">
    ${ficha("Objetivo", "Sparkles", `<p>${esc(i.objetivo)}</p>`)}
    ${ficha("Unidade de medida", "Gauge", `<p><b>${esc(i.unidade)}</b></p>`)}
    ${ficha("Frequência de medição", "CalendarRange", `<p>${esc(i.frequencia)}</p>`)}
    ${ficha("Dados necessários", "ListChecks", `<ul style="margin:0;padding-left:18px">${i.dados.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>`)}
  </div>
  ${formulaHtml([i.formula], "Fórmula")}
  <h2 style="margin:20px 0 10px">Calcular este indicador</h2>
  ${naLista ? `<p class="suave" style="margin-bottom:10px">Usa a calculadora <a href="#/ferramentas/calculadoras/${c.slug}">${esc(c.titulo)}</a>, com premissas e explicação completas.</p>` : ""}
  ${formularioHtml(c)}
  <div class="grade g2" style="margin-top:16px">
    <section class="cartao" aria-labelledby="t-exemplo"><h2 id="t-exemplo">${ic("BookOpen")} Exemplo</h2><p><span class="selo atencao">Exemplo fictício, para demonstração</span></p><p>${esc(i.exemplo)}</p></section>
    <section class="cartao" aria-labelledby="t-interp"><h2 id="t-interp">${ic("Info")} Interpretação</h2><ul>${i.interpretacao.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
    <section class="cartao" aria-labelledby="t-acoes"><h2 id="t-acoes">${ic("ListChecks")} Possíveis ações corretivas</h2><ul>${i.acoes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
    <section class="cartao" aria-labelledby="t-rel"><h2 id="t-rel">${ic("Workflow")} Indicadores relacionados</h2><ul class="lista">${relacionados.map((r) => `<li>${ic("Gauge")}<a href="#/ferramentas/indicadores/${r.slug}">${esc(nomeIndicador(r))}</a></li>`).join("")}</ul></section>
  </div>
  ${i.materiais ? `<div class="aviso" style="margin-top:16px">${ic("GraduationCap")}<span><b>Ligação com os materiais:</b> ${esc(i.materiais)}</span></div>` : ""}
  <details class="secao"><summary>${ic("Info")} Premissas do cálculo</summary><div class="corpo"><ul>${c.premissas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div></details>
  <details class="secao"><summary>${ic("Library")} Fonte</summary><div class="corpo"><p><span class="selo">Conteúdo complementar</span></p><p>Os materiais enviados não trazem este indicador com fórmula. A ficha segue a literatura clássica de logística:</p><ul>${i.referencias.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div></details>
  ${secaoConferir()}
  ${secaoHistorico(c.slug)}`;
}

function historicoCalc(slug: string) {
  const regs = estado.historico.filter((r) => r.slug === slug).slice(0, 10);
  return regs.length ? listaHistorico(regs) : `<p class="suave">Nenhum cálculo salvo para esta calculadora.</p>`;
}

function atualizarCalculo() {
  if (!calcAtual) return;
  const { calc, brutos, tocados, forcar } = calcAtual;
  const validacao = validarEntrada(calc, brutos);
  const r = validacao.ok ? calc.calcular(validacao.valores) : validacao;
  calcAtual.ultimo = r;
  // erros por campo: só nos tocados (ou em todos depois de "Calcular")
  for (const f of calc.campos) {
    const caixa = document.querySelector<HTMLElement>(`[data-campo="${f.id}"]`);
    if (!caixa) continue;
    const msg = !r.ok && (forcar || tocados.has(f.id)) ? r.erros[f.id] : undefined;
    caixa.classList.toggle("com-erro", !!msg);
    caixa.querySelector(".erro")!.textContent = msg ?? "";
    caixa.querySelector("input,select")?.setAttribute("aria-invalid", msg ? "true" : "false");
  }
  const alvo = document.getElementById("resultado");
  if (!alvo) return;
  alvo.className = `cartao resultado tom-${r.ok ? r.tom : "neutro"}`;
  // Só troca o HTML se mudou: recriar o botão "Salvar" no meio de um clique (evento change) perderia o clique.
  const trocar = (html: string) => {
    if (alvo.dataset.ultimo !== html) {
      alvo.innerHTML = html;
      alvo.dataset.ultimo = html;
    }
  };
  if (!r.ok) {
    const faltam = calc.campos.filter((f) => campoVisivel(f, brutos) && !f.opcional && !(brutos[f.id] ?? "").trim()).length;
    trocar(`<h2 id="t-res">${ic("Gauge")} Resultado</h2>${vazio("Calculator", faltam ? `Preencha ${faltam === 1 ? "o campo obrigatório que falta" : `os ${faltam} campos obrigatórios`} para ver o resultado.` : "Corrija os campos destacados para ver o resultado.")}`);
    return;
  }
  const selo = r.tom === "neutro" ? "" : `<span class="selo ${r.tom}">${r.tom === "ok" ? "Dentro do esperado" : r.tom === "atencao" ? "Atenção" : "Crítico"}</span>`;
  trocar(`<div class="faixa"></div><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:12px"><h2 id="t-res">${ic("Gauge")} Resultado</h2>${selo}</div>
    <div class="linhas">${r.linhas.map((l) => `<div class="linha-res${l.destaque ? " destaque" : ""}" data-rotulo="${esc(l.rotulo)}"><div class="r">${esc(l.rotulo)}</div><div class="v">${esc(valorTexto(l))}</div>${l.unidade ? `<div class="u">${esc(l.unidade)}</div>` : ""}</div>`).join("")}</div>
    <ul class="interpretacao">${r.interpretacao.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    ${r.passos?.length ? `<div class="passos" aria-label="Contas passo a passo">${r.passos.map((p) => `<div>${esc(p)}</div>`).join("")}</div>` : ""}
    <div class="acoes" style="margin-top:14px"><button class="botao" data-acao="salvar-historico">${ic("Save")} Salvar no histórico</button></div>`);
}

function paginaPerfis() {
  const papeis = Object.entries(PAPEIS_PADRAO) as [ChavePapel, (typeof PAPEIS_PADRAO)[ChavePapel]][];
  const chaves = Object.keys(PERMISSOES) as ChavePermissao[];
  const cab = papeis.map(([, p]) => `<th scope="col">${esc(p.nome)}</th>`).join("");
  const linhas = chaves
    .map((k) => `<tr><th scope="row" style="font-weight:400;color:var(--texto)">${esc(PERMISSOES[k].descricao)}<div class="suave pequeno">${esc(PERMISSOES[k].grupo)}</div></th>${papeis.map(([, p]) => `<td>${p.permissoes.includes(k) ? `<span class="selo ok" aria-label="Sim">Sim</span>` : `<span class="suave" aria-label="Não">—</span>`}</td>`).join("")}</tr>`)
    .join("");
  return (
    cabecalho("Perfis e permissões", "O que cada perfil padrão pode ver e fazer.", [["/", "Início"]]) +
    `<div class="aviso atencao" style="margin-bottom:16px">${ic("ShieldCheck")}<span>Nesta versão em arquivo único, trocar de perfil em Configurações só muda o que aparece no menu. O controle de acesso de verdade (login, senha e permissões no servidor) está na versão com servidor e será usado quando a plataforma for publicada.</span></div>
    <section class="cartao" style="overflow-x:auto"><table class="tabela"><thead><tr><th scope="col">Permissão</th>${cab}</tr></thead><tbody>${linhas}</tbody></table></section>`
  );
}

let confirmarApagar = false;
function paginaConfiguracoes() {
  const temas = TEMAS.map(
    (t) => `<button class="opcao-tema" data-acao="tema" data-tema-id="${t.id}" aria-pressed="${estado.tema === t.id}"><span class="amostra">${t.cores.map((c) => `<i style="background:${c}"></i>`).join("")}</span><b>${esc(t.nome)}</b></button>`,
  ).join("");
  const papeis = (Object.entries(PAPEIS_PADRAO) as [ChavePapel, { nome: string; descricao: string }][])
    .map(([k, p]) => `<option value="${k}"${estado.perfil.papel === k ? " selected" : ""}>${esc(p.nome)}</option>`)
    .join("");
  return (
    cabecalho("Configurações", "Aparência, perfil de demonstração e cópia de segurança dos seus dados.", [["/", "Início"]]) +
    `${armazenamentoOk ? "" : `<div class="aviso critico" style="margin-bottom:16px">${ic("TriangleAlert")}<span>Este navegador bloqueou o armazenamento local: o que você fizer não será guardado depois de fechar a página.</span></div>`}
    <div class="grade g2">
      <section class="cartao" aria-labelledby="t-tema"><h2 id="t-tema">${ic("Sparkles")} Tema</h2><div class="opcoes-tema">${temas}</div></section>
      <section class="cartao" aria-labelledby="t-perfil"><h2 id="t-perfil">${ic("UserRound")} Perfil de demonstração</h2>
        <form id="form-perfil" novalidate>
          <div class="campo" data-campo="nome"><label for="p-nome">Seu nome</label><div class="entrada"><input id="p-nome" name="nome" maxlength="60" value="${esc(estado.perfil.nome)}" autocomplete="name" aria-describedby="erro-nome" /></div><div class="erro" id="erro-nome" role="alert"></div></div>
          <div class="campo"><label for="p-papel">Perfil</label><div class="entrada"><select id="p-papel" name="papel">${papeis}</select></div><div class="ajuda">Muda apenas o menu exibido neste aparelho. Não é controle de acesso.</div></div>
          <button class="botao" type="submit">${ic("Save")} Salvar perfil</button>
        </form>
      </section>
      <section class="cartao" aria-labelledby="t-backup"><h2 id="t-backup">${ic("Download")} Cópia de segurança</h2>
        <p class="suave">Os dados ficam só neste navegador. Exporte um arquivo para guardar ou levar para outro aparelho.</p>
        <div class="acoes"><button class="botao" data-acao="exportar">${ic("Download")} Exportar dados</button><label class="botao secundario" for="importar" style="cursor:pointer">${ic("Upload")} Importar dados</label><input id="importar" type="file" accept="application/json,.json" class="sr" /></div>
        <p class="pequeno suave" id="msg-backup" role="status" style="margin-top:8px"></p>
      </section>
      <section class="cartao" aria-labelledby="t-apagar"><h2 id="t-apagar">${ic("Trash2")} Apagar dados deste aparelho</h2>
        <p class="suave">Remove histórico, favoritos, rascunhos e preferências. Não pode ser desfeito.</p>
        <div class="acoes">${confirmarApagar ? `<button class="botao perigo" data-acao="apagar-confirmado">${ic("Trash2")} Confirmar: apagar tudo</button><button class="botao secundario" data-acao="apagar-cancelar">Cancelar</button>` : `<button class="botao perigo" data-acao="apagar">${ic("Trash2")} Apagar dados</button>`}</div>
      </section>
    </div>
    <section class="cartao" style="margin-top:16px"><h2>${ic("Info")} Sobre esta versão</h2><p class="suave">${NOME_APP} (nome provisório) · versão em arquivo único da etapa 2. Funciona sem internet. A versão com servidor (login, banco de dados, várias empresas) continua guardada e será publicada quando o repositório estiver pronto.</p></section>`
  );
}

function paginaNotificacoes() {
  return cabecalho("Notificações", "Avisos da plataforma.", [["/", "Início"]], `<button class="botao secundario pequeno" data-acao="ler-todas">${ic("CircleCheck")} Marcar todas como lidas</button>`) + `<section class="cartao">${listaAvisos()}</section>`;
}
function listaAvisos() {
  return AVISOS.map(
    (a) => `<a class="notificacao ${estado.lidas.includes(a.id) ? "" : "nao-lida"}" href="${a.link}" data-aviso="${a.id}" style="color:var(--texto);text-decoration:none">${ic(a.icone)}<span><b>${esc(a.titulo)}</b><br><span class="suave pequeno">${esc(a.texto)}</span></span></a>`,
  ).join("");
}

function paginaEmBreve(item: ItemMenu) {
  const st = situacao(item);
  const servidor = st.tipo === "servidor";
  return (
    cabecalho(item.titulo, item.descricao, [["/", "Início"], ["/visao-geral", "Visão geral"]]) +
    `<section class="cartao">${vazio(item.icone, servidor ? "Este módulo precisa da versão com servidor (login e banco de dados). Ele já existe lá e será liberado quando a plataforma for publicada." : `Este módulo ainda não foi construído (${esc(st.tipo === "em-breve" ? st.texto : "")}). Para não confundir, nada aqui simula dados.`)}
    <div class="acoes" style="justify-content:center"><a class="botao" href="#/ferramentas/calculadoras">${ic("Calculator")} Ir para as calculadoras</a><a class="botao secundario" href="#/visao-geral">Ver o planejamento</a></div></section>`
  );
}
function paginaSemAcesso(item: ItemMenu) {
  return cabecalho(item.titulo, "Indisponível para o seu perfil.", [["/", "Início"]]) + `<section class="cartao">${vazio("ShieldCheck", `O perfil “${esc(PAPEIS_PADRAO[estado.perfil.papel].nome)}” não usa este módulo. Troque o perfil de demonstração em <a href="#/configuracoes">Configurações</a>.`)}</section>`;
}
function paginaNaoEncontrada() {
  return cabecalho("Página não encontrada", "O endereço não existe.") + `<section class="cartao">${vazio("Search", '<a href="#/">Voltar ao início</a>')}</section>`;
}

// ---------------------------------------------------------------- renderização
function aplicarTema() {
  document.documentElement.dataset.tema = estado.tema;
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", estado.tema === "roxo-escuro" ? "#0b0b14" : estado.tema === "marinho-escuro" ? "#060e1a" : "#0b2545");
}

function render() {
  aplicarTema();
  const { caminho, params } = rotaAtual();
  calcAtual = null;
  casca();
  document.body.classList.remove("menu-aberto");
  const alvo = document.getElementById("conteudo")!;
  const item = caminho === "/" ? undefined : itemDaRota(caminho);
  let html: string;
  let titulo = "Dashboard";
  if (caminho === "/") html = paginaDashboard();
  else if (caminho === "/configuracoes" || caminho === "/conta") {
    html = paginaConfiguracoes();
    titulo = "Configurações";
  } else if (caminho === "/notificacoes") {
    html = paginaNotificacoes();
    titulo = "Notificações";
  } else if (!item) {
    html = paginaNaoEncontrada();
    titulo = "Não encontrada";
  } else if (!permitido(item)) {
    html = paginaSemAcesso(item);
    titulo = item.titulo;
  } else {
    titulo = item.titulo;
    switch (item.chave) {
      case "visao-geral": html = paginaVisaoGeral(); break;
      case "atividades": html = paginaAtividades(); break;
      case "perfis": html = paginaPerfis(); break;
      case "configuracoes-empresa": html = paginaConfiguracoes(); break;
      case "indicadores": {
        const slug = caminho.slice(item.href.length + 1);
        if (slug) {
          html = paginaIndicador(slug, params);
          const ind = indicadorPorSlug(slug);
          titulo = ind ? nomeIndicador(ind) : titulo;
        } else html = paginaIndicadores(params);
        break;
      }
      case "calculadoras": {
        const slug = caminho.slice(item.href.length + 1);
        if (slug) {
          html = paginaCalculadora(slug, params);
          titulo = CALCULADORAS.find((x) => x.slug === slug)?.titulo ?? titulo;
        } else html = paginaCalculadoras(params);
        break;
      }
      default: html = paginaEmBreve(item);
    }
  }
  alvo.innerHTML = html;
  document.title = `${titulo} · ${NOME_APP}`;
  if (calcAtual) atualizarCalculo();
}

// ---------------------------------------------------------------- interações
let toastTimer = 0;
function aviso(msg: string) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute("role", "status");
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), 2600);
}

function guardarRascunho() {
  if (!calcAtual) return;
  estado.rascunhos[calcAtual.calc.slug] = { ...calcAtual.brutos };
  salvar();
}

function resumoResultado(r: Extract<ResultadoCalculo, { ok: true }>) {
  const d = r.linhas.find((l) => l.destaque) ?? r.linhas[0]!;
  return `${d.rotulo}: ${valorTexto(d)}${d.unidade ? ` ${d.unidade}` : ""}`;
}

function idNovo() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const acoes: Record<string, (el: HTMLElement) => void> = {
  "abrir-menu": () => document.body.classList.add("menu-aberto"),
  "fechar-menu": () => document.body.classList.remove("menu-aberto"),
  notificacoes: (el) => {
    const p = document.getElementById("painel-notificacoes")!;
    const abrir = p.classList.contains("oculto");
    p.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 6px 8px"><b>Notificações</b><button class="botao secundario pequeno" data-acao="ler-todas">Marcar como lidas</button></div>${listaAvisos()}<p style="padding:6px"><a href="#/notificacoes">Ver todas</a></p>`;
    p.classList.toggle("oculto", !abrir);
    el.setAttribute("aria-expanded", String(abrir));
  },
  "ler-todas": () => {
    estado.lidas = AVISOS.map((a) => a.id);
    salvar();
    render();
  },
  favoritar: () => {
    if (!calcAtual) return;
    const s = calcAtual.calc.slug;
    const tinha = estado.favoritos.includes(s);
    estado.favoritos = tinha ? estado.favoritos.filter((x) => x !== s) : [...estado.favoritos, s];
    salvar();
    const b = document.querySelector<HTMLElement>('[data-acao="favoritar"]')!;
    b.setAttribute("aria-pressed", String(!tinha));
    b.innerHTML = `${ic("Star")} ${tinha ? "Favoritar" : "Favorita"}`;
    aviso(tinha ? "Removida das favoritas" : "Adicionada às favoritas");
  },
  exemplo: () => {
    if (!calcAtual) return;
    calcAtual.brutos = { ...calcAtual.brutos, ...calcAtual.calc.exemplo.entrada };
    for (const f of calcAtual.calc.campos) if (!(f.id in calcAtual.calc.exemplo.entrada) && f.tipo !== "opcao") calcAtual.brutos[f.id] = "";
    calcAtual.tocados = new Set(Object.keys(calcAtual.brutos));
    document.getElementById("campos")!.innerHTML = camposHtml(calcAtual.calc);
    guardarRascunho();
    atualizarCalculo();
    document.getElementById("t-dados")?.scrollIntoView({ behavior: "smooth", block: "start" });
    aviso("Exemplo carregado");
  },
  limpar: () => {
    if (!calcAtual) return;
    const b: ValoresBrutos = {};
    for (const f of calcAtual.calc.campos) if (f.tipo === "opcao") b[f.id] = f.opcoes![0]!.valor;
    calcAtual.brutos = b;
    calcAtual.tocados = new Set();
    calcAtual.forcar = false;
    document.getElementById("campos")!.innerHTML = camposHtml(calcAtual.calc);
    delete estado.rascunhos[calcAtual.calc.slug];
    salvar();
    atualizarCalculo();
  },
  "salvar-historico": () => {
    if (!calcAtual?.ultimo?.ok) return;
    const r = calcAtual.ultimo;
    const visiveis: ValoresBrutos = {};
    for (const f of calcAtual.calc.campos) if (campoVisivel(f, calcAtual.brutos) && calcAtual.brutos[f.id]) visiveis[f.id] = calcAtual.brutos[f.id]!;
    estado.historico = [{ id: idNovo(), slug: calcAtual.calc.slug, data: new Date().toISOString(), entrada: visiveis, resumo: resumoResultado(r), tom: r.tom }, ...estado.historico].slice(0, LIMITE_HISTORICO);
    salvar();
    document.getElementById("hist-calc")!.innerHTML = historicoCalc(calcAtual.calc.slug);
    aviso("Cálculo salvo no histórico");
  },
  conferir: () => {
    if (!calcAtual) return;
    const res = conferir(calcAtual.calc);
    const tudo = res.every((r) => r.ok);
    document.getElementById("conferencia")!.innerHTML = `
      <div class="aviso ${tudo ? "" : "critico"}" style="margin:12px 0">${ic(tudo ? "CircleCheck" : "CircleX")}<span><b>${tudo ? "Todos os casos conferem." : "Há casos que não conferem."}</b> ${res.length} caso(s) verificado(s).</span></div>
      ${res
        .map(
          (r) => `<h3 style="margin:10px 0 6px">${r.ok ? "✓" : "✗"} ${esc(r.caso)}</h3><div style="overflow-x:auto"><table class="tabela"><thead><tr><th>Resultado</th><th>Esperado</th><th>Calculado</th><th>Situação</th></tr></thead><tbody>${r.detalhes
            .map((d) => `<tr><td>${esc(d.rotulo)}</td><td>${esc(typeof d.esperado === "number" ? formatarNumero(d.esperado) : d.esperado)}</td><td>${esc(d.obtido === undefined ? "—" : typeof d.obtido === "number" ? formatarNumero(d.obtido) : d.obtido)}</td><td>${d.ok ? '<span class="selo ok">Confere</span>' : '<span class="selo critico">Diferente</span>'}</td></tr>`)
            .join("")}</tbody></table></div>`,
        )
        .join("")}`;
  },
  tema: (el) => {
    estado.tema = el.dataset.temaId as Estado["tema"];
    salvar();
    render();
    aviso("Tema aplicado");
  },
  "limpar-historico": (el) => {
    if (el.dataset.confirmar !== "1") {
      el.dataset.confirmar = "1";
      el.innerHTML = `${ic("Trash2")} Confirmar: limpar histórico`;
      return;
    }
    estado.historico = [];
    salvar();
    render();
    aviso("Histórico apagado");
  },
  exportar: () => {
    const dados = JSON.stringify({ app: "integra-logistica", versao: 1, exportadoEm: new Date().toISOString(), dados: estado }, null, 2);
    const url = URL.createObjectURL(new Blob([dados], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `integra-logistica-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    document.getElementById("msg-backup")!.textContent = "Arquivo de backup gerado.";
  },
  apagar: () => {
    confirmarApagar = true;
    render();
  },
  "apagar-cancelar": () => {
    confirmarApagar = false;
    render();
  },
  "apagar-confirmado": () => {
    confirmarApagar = false;
    estado = structuredClone(PADRAO);
    try {
      localStorage.removeItem(CHAVE);
    } catch {
      /* armazenamento indisponível */
    }
    render();
    aviso("Dados apagados deste aparelho");
  },
};

document.addEventListener("click", (ev) => {
  const alvo = ev.target as HTMLElement;
  const el = alvo.closest<HTMLElement>("[data-acao]");
  if (el && acoes[el.dataset.acao!]) {
    ev.preventDefault();
    acoes[el.dataset.acao!]!(el);
    return;
  }
  const avisoEl = alvo.closest<HTMLElement>("[data-aviso]");
  if (avisoEl && !estado.lidas.includes(avisoEl.dataset.aviso!)) {
    estado.lidas.push(avisoEl.dataset.aviso!);
    salvar();
  }
  if (!alvo.closest(".painel-notificacoes") && !alvo.closest('[data-acao="notificacoes"]')) document.getElementById("painel-notificacoes")?.classList.add("oculto");
  if (!alvo.closest(".busca")) document.getElementById("busca-resultados")?.classList.add("oculto");
});

document.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.id === "busca") return buscar(el.value);
  if (calcAtual && el.closest("#form-calc") && el.name) {
    calcAtual.brutos[el.name] = el.value;
    guardarRascunho();
    atualizarCalculo();
  }
});
document.addEventListener("change", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (calcAtual && el.closest("#form-calc") && el.name) {
    calcAtual.brutos[el.name] = el.value;
    calcAtual.tocados.add(el.name);
    if (el.tagName === "SELECT") {
      document.getElementById("campos")!.innerHTML = camposHtml(calcAtual.calc);
      document.getElementById(`f-${el.name}`)?.focus();
    }
    guardarRascunho();
    atualizarCalculo();
  }
  if (el.id === "importar" && el.files?.[0]) importar(el.files[0]);
});
document.addEventListener("focusout", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (calcAtual && el.closest?.("#form-calc") && el.name && !calcAtual.tocados.has(el.name)) {
    calcAtual.tocados.add(el.name);
    atualizarCalculo();
  }
});
document.addEventListener("submit", (ev) => {
  const form = ev.target as HTMLFormElement;
  ev.preventDefault();
  if (form.id === "form-calc" && calcAtual) {
    calcAtual.forcar = true;
    atualizarCalculo();
    if (!calcAtual.ultimo?.ok) document.querySelector<HTMLElement>(".campo.com-erro input, .campo.com-erro select")?.focus();
    else document.getElementById("resultado")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  if (form.id === "form-perfil") {
    const nome = (form.elements.namedItem("nome") as HTMLInputElement).value.trim();
    const papel = (form.elements.namedItem("papel") as HTMLSelectElement).value as ChavePapel;
    const erro = document.getElementById("erro-nome")!;
    if (nome.length < 2) {
      erro.textContent = "Informe um nome com pelo menos 2 letras.";
      form.querySelector(".campo")!.classList.add("com-erro");
      return;
    }
    if (!(papel in PAPEIS_PADRAO)) return;
    estado.perfil = { nome: nome.slice(0, 60), papel };
    salvar();
    render();
    aviso("Perfil salvo");
  }
});

async function importar(arquivo: File) {
  const msg = () => document.getElementById("msg-backup")!;
  try {
    if (arquivo.size > 2_000_000) throw new Error("grande");
    const json = JSON.parse(await arquivo.text());
    if (json?.app !== "integra-logistica" || !json.dados) throw new Error("formato");
    estado = sanear(json.dados);
    salvar();
    render();
    aviso("Dados importados");
  } catch {
    msg().textContent = "Arquivo inválido: use um backup exportado por este app.";
  }
}

// --- busca
let indiceBusca = 0;
function buscar(termo: string) {
  const caixa = document.getElementById("busca-resultados")!;
  const t = normalizar(termo.trim());
  if (!t) return caixa.classList.add("oculto");
  const itens = [
    ...(permissoes().includes("ferramentas:usar") ? CALCULADORAS.map((c) => ({ href: `/ferramentas/calculadoras/${c.slug}`, titulo: c.titulo, sub: `Calculadora · ${CATEGORIAS[c.categoria].titulo}`, icone: ICONE_CAT[c.categoria], chave: normalizar(`${c.titulo} ${c.resumo} ${CATEGORIAS[c.categoria].titulo}`) })) : []),
    ...(permissoes().includes("ferramentas:usar") ? INDICADORES.map((i) => ({ href: `/ferramentas/indicadores/${i.slug}`, titulo: nomeIndicador(i), sub: `Indicador · ${AREAS[i.area]}`, icone: "Gauge", chave: normalizar(`${i.sigla ?? ""} ${i.nome} ${i.definicao} indicador kpi`) })) : []),
    ...menuVisivel().flatMap((s) => s.itens.map((i) => ({ href: i.href, titulo: i.titulo, sub: s.titulo, icone: i.icone, chave: normalizar(`${i.titulo} ${i.descricao} ${s.titulo}`) }))),
  ]
    .filter((x) => t.split(/\s+/).every((p) => x.chave.includes(p)))
    .slice(0, 8);
  indiceBusca = 0;
  caixa.innerHTML = itens.length
    ? itens.map((x, i) => `<a href="#${x.href}" role="option"${i === 0 ? ' class="ativo"' : ""}>${ic(x.icone)}<span><b>${esc(x.titulo)}</b><br><small class="suave">${esc(x.sub)}</small></span></a>`).join("")
    : `<p class="suave" style="padding:10px">Nada encontrado para “${esc(termo)}”.</p>`;
  caixa.classList.remove("oculto");
}
document.addEventListener("keydown", (ev) => {
  const el = ev.target as HTMLElement;
  if (ev.key === "/" && !["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)) {
    ev.preventDefault();
    document.getElementById("busca")?.focus();
    return;
  }
  if (ev.key === "Escape") {
    document.body.classList.remove("menu-aberto");
    document.getElementById("painel-notificacoes")?.classList.add("oculto");
    document.getElementById("busca-resultados")?.classList.add("oculto");
  }
  if (el.id === "busca") {
    const links = [...document.querySelectorAll<HTMLAnchorElement>("#busca-resultados a")];
    if (!links.length) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      indiceBusca = (indiceBusca + (ev.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      links.forEach((a, i) => a.classList.toggle("ativo", i === indiceBusca));
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      location.hash = links[indiceBusca]!.getAttribute("href")!;
    }
  }
});

window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
  document.getElementById("conteudo")?.focus({ preventScroll: true });
});
window.addEventListener("storage", (ev) => {
  if (ev.key === CHAVE) {
    estado = carregar();
    render();
  }
});

render();
