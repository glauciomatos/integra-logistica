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
import {
  AREAS_CONTEUDO,
  AVALIACOES,
  CASOS,
  CENARIOS_DOCA,
  EXERCICIOS,
  GLOSSARIO,
  LICOES,
  MATERIAIS,
  PROGRESSO_VAZIO,
  SIMULACOES,
  TRILHA,
  avaliacaoPorId,
  casoPorId,
  corrigir,
  desafioCorteCumprido,
  etapaConcluida,
  exerciciosPorId,
  licaoPorId,
  percentualExercicios,
  progressoTrilha,
  registrarResultado,
  respostaCerta,
  simularCorte,
  temposDoca,
  tituloEtapa,
  type AreaConteudo,
  type Bloco,
  type Correcao,
  type EtapaTrilha,
  type Progresso,
  type Questao,
  type Resposta,
} from "@/lib/aprendizagem";
import { formatarDuracao, formatarHora, lerHora, lerNumero } from "@/lib/calculadoras/numeros";
import { AREAS, INDICADORES, POLARIDADE, indicadorDoCalculo, indicadorPorSlug, type AreaIndicador, type Indicador } from "@/lib/indicadores";
import { PAPEIS_PADRAO, PERMISSOES, type ChavePapel, type ChavePermissao } from "@/lib/acesso/permissoes";
import { ICONES } from "./icones.gerado";
import { CHAVE_GESTAO, criarGestao } from "./gestao";

// ---------------------------------------------------------------- utilidades
const NOME_APP = "Integra Logística";
const CHAVE = "integra-logistica:v1";
const ETAPAS_CONCLUIDAS = 7;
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
  aprendizagem: Progresso;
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
  aprendizagem: PROGRESSO_VAZIO,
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
    aprendizagem: saneiaProgresso(e.aprendizagem),
  };
}
function saneiaResultados(v: unknown, ids: Set<string>) {
  const r: Progresso["avaliacoes"] = {};
  if (v && typeof v === "object")
    for (const [k, x] of Object.entries(v as Record<string, Record<string, unknown>>))
      if (ids.has(k) && x && typeof x === "object" && typeof x.melhor === "number" && x.melhor >= 0 && x.melhor <= 100)
        r[k] = { melhor: x.melhor, tentativas: typeof x.tentativas === "number" ? Math.max(0, Math.floor(x.tentativas)) : 1, ultima: texto(x.ultima, 40) ?? "" };
  return r;
}
function saneiaProgresso(v: unknown): Progresso {
  const p = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const lista = (x: unknown, validos: Set<string>) => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === "string" && validos.has(i)))] : []);
  const idsQuestoes = new Set(EXERCICIOS.flatMap((e) => e.questoes.map((q) => q.id)));
  return {
    lidas: lista(p.lidas, new Set(LICOES.map((l) => l.id))),
    acertos: lista(p.acertos, idsQuestoes),
    avaliacoes: saneiaResultados(p.avaliacoes, new Set(AVALIACOES.map((a) => a.id))),
    casos: saneiaResultados(p.casos, new Set(CASOS.map((c) => c.id))),
    simulacoes: lista(p.simulacoes, new Set(SIMULACOES.map((x) => x.id))),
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
const DISPONIVEL_HTML = new Set(["dashboard", "visao-geral", "atividades", "calculadoras", "indicadores", "perfis", "configuracoes-empresa", "biblioteca", "trilhas", "exercicios", "avaliacoes", "estudos-de-caso", "laboratorio", "estoques", "armazenagem", "recebimento", "expedicao", "compras", "checklists", "modelos", "rel-operacionais", "rel-gerenciais", "rel-indicadores", "exportacoes"]);
const REQUER_SERVIDOR = new Set(["usuarios", "conteudos"]);
function situacao(item: ItemMenu): { tipo: "ok" } | { tipo: "servidor" } | { tipo: "em-breve"; texto: string } {
  if (DISPONIVEL_HTML.has(item.chave)) return { tipo: "ok" };
  if (REQUER_SERVIDOR.has(item.chave)) return { tipo: "servidor" };
  const d = item.disponibilidade;
  return { tipo: "em-breve", texto: d.tipo === "em-breve" ? (d.fase === "Fase 2" ? "Fase 2" : `Etapa ${d.etapa}`) : "Versão com servidor" };
}
function menuVisivel(): SecaoMenu[] {
  return MENU.map((s) => ({ ...s, itens: s.itens.filter(permitido) })).filter((s) => s.itens.length > 0);
}
const TODOS = MENU.flatMap((s) => s.itens);

// ---------------------------------------------------------------- notificações (avisos do próprio app, sem dados fictícios)
const AVISOS = [
  { id: "etapa2", titulo: "Calculadoras disponíveis", texto: "As 16 calculadoras da etapa 2 já podem ser usadas, com fórmula, exemplo e conferência dos cálculos.", link: "#/ferramentas/calculadoras", icone: "Calculator" },
  { id: "backup", titulo: "Seus dados ficam neste aparelho", texto: "O histórico e os favoritos ficam salvos só neste navegador. Faça um backup em Configurações.", link: "#/configuracoes", icone: "Save" },
  { id: "gestao-etapa5", titulo: "Gestão logística disponível", texto: "Estoques, armazenagem, compras, recebimento com conferência cega, expedição até o romaneio, inventário, checklists e relatórios. Há uma demonstração com dados fictícios.", link: "#/gestao/estoques", icone: "Warehouse" },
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
      ${amb("Gestão logística", "Warehouse", "/gestao/estoques", "Estoques, armazenagem, compras, recebimento, expedição, inventário e relatórios.", "Disponível")}
      ${amb("Ferramentas técnicas", "Calculator", "/ferramentas/calculadoras", "16 calculadoras e 10 indicadores, com fórmula, exemplo e conferência.", "Disponível")}
      ${amb("Aprendizagem", "GraduationCap", "/aprendizagem/trilhas", "Biblioteca, trilha, exercícios, avaliações, estudos de caso e simulações.", "Disponível")}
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
      ${cartaoTrilhaResumo()}
    </section>
    ${permissoes().includes("gestao:ler") ? `<section class="cartao" aria-labelledby="t-gestao"><h2 id="t-gestao">${ic("Warehouse")} Operação hoje</h2>${gestao.resumoDashboard().html}</section>` : ""}
    <section class="cartao" aria-labelledby="t-and">
      <h2 id="t-and">${ic("ListChecks")} Andamento da plataforma</h2>
      <div style="display:flex;gap:16px;align-items:center">
        <div class="anel" style="--p:${perc}" role="img" aria-label="${ETAPAS_CONCLUIDAS} de ${TOTAL_ETAPAS} etapas concluídas"><span>${perc}%</span></div>
        <div><b>${ETAPAS_CONCLUIDAS} de ${TOTAL_ETAPAS} etapas concluídas</b><p class="suave pequeno">Estrutura, calculadoras, indicadores, aprendizagem, gestão, relatórios e versão instalável. Próximo passo: publicar, com a sua autorização.</p><a href="#/visao-geral">Ver o que vem a seguir</a></div>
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
    cabecalho("Atividades recentes", "Cálculos salvos e operações registradas neste aparelho, do mais novo para o mais antigo.", [["/", "Início"]], acoes) +
    `<section class="cartao"><h2>${ic("Calculator")} Cálculos salvos</h2>${estado.historico.length ? listaHistorico(estado.historico) : vazio("ClockFading", 'Nenhum cálculo salvo. Abra uma <a href="#/ferramentas/calculadoras">calculadora</a>, calcule e toque em “Salvar no histórico”.')}</section>` +
    (permissoes().includes("gestao:ler")
      ? `<section class="cartao" style="margin-top:16px"><h2>${ic("ShieldCheck")} Registro de operações da gestão</h2>${
          gestao.auditoria().length
            ? `<ul class="lista">${gestao
                .auditoria()
                .slice(0, 50)
                .map((a) => `<li>${ic("History")}<div style="flex:1;min-width:0"><b>${esc(a.acao)}</b> <span class="suave">${esc(a.detalhe)}</span><div class="suave pequeno">${esc(a.usuario)} · ${esc(dataHora(a.data))}</div></div></li>`)
                .join("")}</ul>`
            : vazio("ShieldCheck", "Nenhuma operação registrada.")
        }</section>`
      : "")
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
const COM_DADOS = new Set(["otd", "giro-de-estoque", "cobertura-de-estoque", "acuracidade-de-estoque", "taxa-de-ruptura", "ocupacao-de-armazenagem"]);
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
  ${COM_DADOS.has(i.slug) && permissoes().some((p) => p.startsWith("relatorios:gerenciais")) ? `<div class="aviso" style="margin-top:16px">${ic("ChartPie")}<span><b>Aplicar na prática:</b> veja este indicador calculado com os dados da operação no <a href="#/relatorios/gerenciais">relatório gerencial</a> e a evolução mês a mês em <a href="#/relatorios/indicadores">Evolução dos indicadores</a>.</span></div>` : ""}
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
    <section class="cartao" style="margin-top:16px"><h2>${ic("Info")} Sobre esta versão</h2><p class="suave">${NOME_APP} (nome provisório) · versão em arquivo único (etapas 1 a 7). Funciona sem internet; os dados ficam só neste navegador. A versão com servidor (login, banco de dados, várias empresas) continua guardada e será publicada quando o repositório estiver pronto.</p></section>`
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
    `<section class="cartao">${vazio(item.icone, servidor ? "Este módulo precisa da versão com servidor (login, banco de dados e várias pessoas usando a mesma base). Nesta versão em arquivo único, os dados ficam só neste aparelho." : `Este módulo ainda não foi construído (${esc(st.tipo === "em-breve" ? st.texto : "")}). Para não confundir, nada aqui simula dados.`)}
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
      case "biblioteca":
      case "trilhas":
      case "exercicios":
      case "avaliacoes":
      case "estudos-de-caso":
      case "laboratorio": {
        const r = paginaAprendizagem(item.chave, caminho.slice(item.href.length + 1), params);
        html = r.html;
        titulo = r.titulo ?? item.titulo;
        break;
      }
      case "estoques":
      case "armazenagem":
      case "recebimento":
      case "expedicao":
      case "compras":
      case "checklists":
      case "modelos":
      case "rel-operacionais":
      case "rel-gerenciais":
      case "rel-indicadores":
      case "exportacoes": {
        const r = gestao.pagina(item.chave, caminho.slice(item.href.length + 1), params) ?? { html: paginaEmBreve(item) };
        html = r.html;
        titulo = r.titulo ?? item.titulo;
        break;
      }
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
  atualizarSimCorte();
  atualizarSimDoca();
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
    const dados = JSON.stringify({ app: "integra-logistica", versao: 1, exportadoEm: new Date().toISOString(), dados: estado, gestao: gestao.obter() }, null, 2);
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
    gestao.apagarTudo();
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
    if (arquivo.size > 20_000_000) throw new Error("grande");
    const json = JSON.parse(await arquivo.text());
    if (json?.app !== "integra-logistica" || !json.dados) throw new Error("formato");
    estado = sanear(json.dados);
    if (json.gestao) gestao.substituir(json.gestao);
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
    ...(permissoes().includes("gestao:ler") ? gestao.itensBusca() : []),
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
  if (ev.key === CHAVE_GESTAO) {
    gestao.recarregar();
    render();
  }
});

// ---------------------------------------------------------------- aprendizagem (etapa 4)
const BASE_APR = "/aprendizagem";
const ICONE_AREA: Record<AreaConteudo, string> = {
  fundamentos: "BookOpen",
  recebimento: "PackageCheck",
  expedicao: "Truck",
  materiais: "TriangleAlert",
  documentos: "FileText",
  seguranca: "ShieldCheck",
};
const ICONE_ETAPA: Record<EtapaTrilha["tipo"], string> = {
  licao: "BookOpen",
  exercicios: "PencilLine",
  avaliacao: "ClipboardCheck",
  caso: "Briefcase",
  simulacao: "FlaskConical",
};
const NOME_TIPO_ETAPA: Record<EtapaTrilha["tipo"], string> = {
  licao: "Lição",
  exercicios: "Exercícios",
  avaliacao: "Avaliação",
  caso: "Estudo de caso",
  simulacao: "Simulação",
};
const ETAPAS_TRILHA = TRILHA.modulos.flatMap((m) => m.etapas);

function hrefEtapa(e: EtapaTrilha) {
  const pasta = { licao: "biblioteca", exercicios: "exercicios", avaliacao: "avaliacoes", caso: "estudos-de-caso", simulacao: "laboratorio" }[e.tipo];
  return `${BASE_APR}/${pasta}/${e.id}`;
}
function proximaDepois(tipo: EtapaTrilha["tipo"], id: string) {
  const i = ETAPAS_TRILHA.findIndex((e) => e.tipo === tipo && e.id === id);
  return i >= 0 ? ETAPAS_TRILHA[i + 1] : undefined;
}
function linkProxima(tipo: EtapaTrilha["tipo"], id: string) {
  const prox = proximaDepois(tipo, id);
  return prox
    ? `<a class="botao secundario" href="#${hrefEtapa(prox)}">Próxima etapa da trilha: ${esc(tituloEtapa(prox))} ${ic("ArrowRight")}</a>`
    : `<a class="botao secundario" href="#${BASE_APR}/trilhas/${TRILHA.id}">Voltar à trilha</a>`;
}
function seloFeito(feito: boolean, rotulo = "Concluída") {
  return feito ? `<span class="selo ok">${ic("CircleCheck")} ${rotulo}</span>` : `<span class="selo">Pendente</span>`;
}
function seloFonte(m: keyof typeof MATERIAIS) {
  return `<span class="selo destaque" title="${esc(MATERIAIS[m])}">${ic("FileText")} Material ${m}</span>`;
}

function blocosHtml(blocos: Bloco[]) {
  return blocos
    .map((b) => {
      switch (b.tipo) {
        case "texto":
          return `${b.titulo ? `<h2>${esc(b.titulo)}</h2>` : ""}${b.paragrafos.map((p) => `<p>${esc(p)}</p>`).join("")}`;
        case "lista": {
          const tag = b.numerada ? "ol" : "ul";
          return `${b.titulo ? `<h2>${esc(b.titulo)}</h2>` : ""}<${tag} class="texto-lista">${b.itens.map((i) => `<li>${esc(i)}</li>`).join("")}</${tag}>`;
        }
        case "tabela":
          return `${b.titulo ? `<h2>${esc(b.titulo)}</h2>` : ""}<div class="rolagem"><table class="tabela"><thead><tr>${b.colunas.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.linhas
            .map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table></div>${b.nota ? `<p class="suave pequeno">${esc(b.nota)}</p>` : ""}`;
        case "destaque":
          return `<div class="aviso" style="margin:12px 0">${ic("Lightbulb")}<span>${esc(b.texto)}</span></div>`;
        case "conta":
          return `<div class="formula"><b>${esc(b.titulo)}</b><ol>${b.passos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol><p style="margin:8px 0 0"><b>${esc(b.conclusao)}</b></p></div>`;
      }
    })
    .join("");
}

// --- questões
function questaoHtml(q: Questao, n: number, extra = "") {
  let corpo: string;
  switch (q.tipo) {
    case "escolha":
      corpo = `<div class="opcoes-q">${q.opcoes.map((o, i) => `<label class="opcao-q"><input type="radio" name="${q.id}" value="${i}" /><span>${esc(o)}</span></label>`).join("")}</div>`;
      break;
    case "multipla":
      corpo = `<p class="suave pequeno" style="margin:0 0 6px">Marque todas as corretas. Marcar uma opção errada desconta.</p><div class="opcoes-q">${q.opcoes
        .map((o, i) => `<label class="opcao-q"><input type="checkbox" name="${q.id}" value="${i}" /><span>${esc(o.texto)}</span></label>`)
        .join("")}</div>`;
      break;
    case "numero":
      corpo = `<div class="campo" style="max-width:320px;margin:0"><label class="sr" for="r-${q.id}">Sua resposta</label><div class="entrada"><input id="r-${q.id}" name="${q.id}" type="text" inputmode="decimal" maxlength="20" autocomplete="off" placeholder="Sua resposta" />${q.unidade ? `<span class="unidade">${esc(q.unidade)}</span>` : ""}</div></div>`;
      break;
    case "classificar":
      corpo = `<div class="classificar">${q.itens
        .map(
          (it, i) => `<label class="item-classificar"><span>${esc(it.texto)}</span><select name="${q.id}-${i}"><option value="-1">Escolha…</option>${q.categorias.map((c, j) => `<option value="${j}">${esc(c)}</option>`).join("")}</select></label>`,
        )
        .join("")}</div>`;
      break;
  }
  return `<fieldset class="questao" data-q="${q.id}"><legend><span class="num">${n}</span><span>${esc(q.enunciado)}</span></legend>${extra}${corpo}<div class="feedback" id="fb-${q.id}" aria-live="polite"></div></fieldset>`;
}
function lerResposta(q: Questao, raizEl: ParentNode): Resposta {
  switch (q.tipo) {
    case "escolha": {
      const m = raizEl.querySelector<HTMLInputElement>(`input[name="${q.id}"]:checked`);
      return m ? Number(m.value) : -1;
    }
    case "multipla":
      return [...raizEl.querySelectorAll<HTMLInputElement>(`input[name="${q.id}"]:checked`)].map((i) => Number(i.value));
    case "numero":
      return raizEl.querySelector<HTMLInputElement>(`input[name="${q.id}"]`)?.value ?? "";
    case "classificar":
      return q.itens.map((_, i) => Number(raizEl.querySelector<HTMLSelectElement>(`select[name="${q.id}-${i}"]`)?.value ?? -1));
  }
}
function feedbackHtml(q: Questao, c: Correcao) {
  if (!c.respondida) return `<div class="aviso atencao">${ic("Info")}<span>Responda antes de verificar.</span></div>`;
  if (c.correta) return `<div class="aviso ok">${ic("CircleCheck")}<span><b>Certo!</b> ${esc(q.explicacao)}</span></div>`;
  const parcial = c.nota > 0;
  return `<div class="aviso ${parcial ? "atencao" : "critico"}">${ic(parcial ? "CircleAlert" : "CircleX")}<span><b>${parcial ? `Parcialmente certo (${Math.round(c.nota * 100)}%).` : "Ainda não."}</b> Resposta certa: ${esc(respostaCerta(q))}. ${esc(q.explicacao)}</span></div>`;
}
function mostrarFeedback(q: Questao, c: Correcao) {
  const fb = document.getElementById(`fb-${q.id}`);
  if (fb) fb.innerHTML = feedbackHtml(q, c);
  fb?.closest(".questao")?.classList.toggle("errada", c.respondida && !c.correta);
  fb?.closest(".questao")?.classList.toggle("certa", c.correta);
}

// --- resumo do dashboard
function cartaoTrilhaResumo() {
  const p = progressoTrilha(estado.aprendizagem);
  const aprovadas = AVALIACOES.filter((a) => etapaConcluida({ tipo: "avaliacao", id: a.id }, estado.aprendizagem)).length;
  const prox = p.proxima
    ? `<a class="botao pequeno" href="#${hrefEtapa(p.proxima)}">${p.feitas ? "Continuar" : "Começar"}: ${esc(tituloEtapa(p.proxima))}</a>`
    : `<span class="selo ok">${ic("Award")} Trilha concluída</span>`;
  return `<div style="display:flex;gap:16px;align-items:center">
    <div class="anel" style="--p:${p.percentual}" role="img" aria-label="Trilha ${p.percentual}% concluída"><span>${p.percentual}%</span></div>
    <div style="min-width:0"><b><a href="#${BASE_APR}/trilhas/${TRILHA.id}">${esc(TRILHA.titulo)}</a></b>
    <p class="suave pequeno">${p.feitas} de ${p.total} etapas · ${estado.aprendizagem.lidas.length} de ${LICOES.length} lições lidas · ${aprovadas} de ${AVALIACOES.length} avaliações aprovadas</p>${prox}</div></div>`;
}

// --- páginas
function paginaAprendizagem(chave: string, sub: string, params: URLSearchParams): { html: string; titulo?: string } {
  switch (chave) {
    case "biblioteca":
      return sub ? paginaLicao(sub) : { html: paginaBiblioteca(params) };
    case "trilhas":
      return sub ? (sub === TRILHA.id ? { html: paginaTrilha(), titulo: TRILHA.titulo } : { html: paginaNaoEncontrada() }) : { html: paginaTrilhas() };
    case "exercicios":
      return sub ? paginaExercicio(sub) : { html: paginaListaExercicios() };
    case "avaliacoes":
      return sub ? paginaAvaliacao(sub) : { html: paginaListaAvaliacoes() };
    case "estudos-de-caso":
      return sub ? paginaCaso(sub) : { html: paginaListaCasos() };
    case "laboratorio":
      if (sub === "sim-corte") return { html: paginaSimCorte(), titulo: "Separação até o corte" };
      if (sub === "sim-doca") return { html: paginaSimDoca(), titulo: "Doca: manual ou automático?" };
      return sub ? { html: paginaNaoEncontrada() } : { html: paginaLaboratorio() };
  }
  return { html: paginaNaoEncontrada() };
}

const AVISO_FONTE = `<div class="aviso" style="margin-bottom:16px">${ic("Info")}<span>Conteúdo escrito a partir dos materiais da unidade curricular Recebimento e Expedição (M1 a M4). Empresas, notas e números dos exemplos são fictícios, como nos próprios materiais.</span></div>`;

function paginaBiblioteca(params: URLSearchParams) {
  const area = params.get("area") ?? "todas";
  const areasUsadas = (Object.keys(AREAS_CONTEUDO) as AreaConteudo[]).filter((a) => LICOES.some((l) => l.area === a));
  const chips = [["todas", "Todas"], ...areasUsadas.map((a) => [a, AREAS_CONTEUDO[a]])]
    .map(([v, r]) => `<a class="chip" role="button" href="#${BASE_APR}/biblioteca${v === "todas" ? "" : `?area=${v}`}" aria-pressed="${area === v}" style="display:inline-flex;align-items:center;text-decoration:none">${esc(r)}</a>`)
    .join("");
  const lista = LICOES.filter((l) => area === "todas" || l.area === area);
  const cards = lista
    .map((l) => {
      const lida = estado.aprendizagem.lidas.includes(l.id);
      return `<a class="cartao card-calc" href="#${BASE_APR}/biblioteca/${l.id}">
        <div class="topo-card"><span class="selo destaque">${ic(ICONE_AREA[l.area])} ${esc(AREAS_CONTEUDO[l.area])}</span>${lida ? `<span class="selo ok">${ic("Check")} Lida</span>` : ""}</div>
        <h2>${esc(l.titulo)}</h2><p class="suave">${esc(l.resumo)}</p>
        <span class="suave pequeno">${ic("Clock")} ${l.minutos} min · Material ${l.material}</span></a>`;
    })
    .join("");
  const glossario = GLOSSARIO.map((t) => `<li data-chave="${esc(normalizar(`${t.termo} ${t.definicao}`))}"><div><b>${esc(t.termo)}</b><div class="suave pequeno">${esc(t.definicao)}</div></div><span class="selo">${t.material}</span></li>`).join("");
  return (
    cabecalho("Biblioteca técnica", `${LICOES.length} lições e ${GLOSSARIO.length} termos do glossário, organizados por área.`, [["/", "Início"]], `<a class="botao secundario" href="#${BASE_APR}/trilhas/${TRILHA.id}">${ic("Route")} Ver a trilha</a>`) +
    AVISO_FONTE +
    `<div class="filtros" role="group" aria-label="Filtrar por área">${chips}</div>` +
    `<div class="grade g3">${cards}</div>` +
    `<section class="cartao" style="margin-top:16px" aria-labelledby="t-glos"><h2 id="t-glos">${ic("BookA")} Glossário</h2>
      <div class="campo" style="max-width:420px"><label for="filtro-glossario">Procurar termo</label><div class="entrada"><input id="filtro-glossario" type="search" autocomplete="off" placeholder="Ex.: DANFE, corte, ONU" /></div></div>
      <ul class="lista" id="lista-glossario">${glossario}</ul><p class="suave oculto" id="glossario-vazio">Nenhum termo encontrado.</p></section>`
  );
}

/** Ligação da lição com a operação (gestão, checklists e modelos). */
const APLICAR: Record<string, [string, string, string][]> = {
  "duas-portas": [["/gestao/recebimento", "PackageCheck", "Recebimento na gestão"], ["/gestao/expedicao", "PackageOpen", "Expedição na gestão"]],
  "etapas-recebimento": [["/gestao/recebimento", "PackageCheck", "Registrar um recebimento com conferência cega"], ["/ferramentas/checklists/recebimento", "ListChecks", "Checklist de recebimento"], ["/gestao/armazenagem", "Warehouse", "Endereços do armazém"]],
  "etapas-expedicao": [["/gestao/expedicao", "PackageOpen", "Separar, conferir e emitir romaneio"], ["/ferramentas/checklists/expedicao", "ListChecks", "Checklist de expedição"]],
  documentos: [["/ferramentas/modelos/ficha-conferencia", "FileText", "Ficha de conferência"], ["/ferramentas/modelos/romaneio", "FileText", "Romaneio"]],
  "estados-e-risco": [["/gestao/estoques/produtos", "Boxes", "Cadastrar produto com classe de risco"]],
  "produtos-perigosos": [["/ferramentas/checklists/produtos-perigosos", "ListChecks", "Checklist de produtos perigosos"], ["/gestao/estoques/produtos", "Boxes", "Produtos com número ONU"]],
  "peso-e-posicao": [["/gestao/armazenagem", "Warehouse", "Conteúdo de cada endereço"]],
  "manual-automatico": [["/gestao/recebimento", "PackageCheck", "Recebimento na gestão"]],
  "documentos-fornecedor": [["/gestao/compras", "ShoppingCart", "Pedidos de compra"], ["/gestao/recebimento/novo", "PackageCheck", "Comparar nota × pedido"]],
  "seguranca-doca": [["/ferramentas/checklists/seguranca-doca", "ListChecks", "Checklist de segurança na doca"]],
};
function aplicarNaPratica(licao: string) {
  const links = (APLICAR[licao] ?? []).filter(([href]) => {
    const item = itemDaRota(href);
    return !item || permitido(item);
  });
  return links.length ? `<section class="cartao" aria-labelledby="t-aplicar"><h2 id="t-aplicar">${ic("Wrench")} Aplicar na prática</h2><ul class="lista">${links.map(([h, i, t]) => `<li>${ic(i)}<a href="#${h}">${esc(t)}</a></li>`).join("")}</ul></section>` : "";
}
function paginaLicao(id: string) {
  const l = licaoPorId(id);
  if (!l) return { html: paginaNaoEncontrada() };
  const lida = estado.aprendizagem.lidas.includes(l.id);
  const calcs = (l.calculadoras ?? []).map(porSlug).filter((c): c is Calculadora => !!c);
  const inds = (l.indicadores ?? []).map(indicadorPorSlug).filter((i): i is Indicador => !!i);
  const pratica =
    calcs.length || inds.length
      ? `<section class="cartao" aria-labelledby="t-pratica"><h2 id="t-pratica">${ic("Calculator")} Pratique nas ferramentas</h2><ul class="lista">${calcs
          .map((c) => `<li>${ic(ICONE_CAT[c.categoria])}<a href="#/ferramentas/calculadoras/${c.slug}">${esc(c.titulo)}</a></li>`)
          .join("")}${inds.map((i) => `<li>${ic("Gauge")}<a href="#/ferramentas/indicadores/${i.slug}">${esc(nomeIndicador(i))}</a></li>`).join("")}</ul></section>`
      : "";
  const html =
    cabecalho(l.titulo, l.resumo, [["/", "Início"], [`${BASE_APR}/biblioteca`, "Biblioteca"]]) +
    `<div class="filtros" style="align-items:center"><span class="selo destaque">${ic(ICONE_AREA[l.area])} ${esc(AREAS_CONTEUDO[l.area])}</span>${seloFonte(l.material)}<span class="selo">${ic("Clock")} ${l.minutos} min</span><span id="selo-lida">${lida ? `<span class="selo ok">${ic("Check")} Lida</span>` : ""}</span></div>
    <div class="calc-layout licao-layout"><article class="cartao texto-licao">${blocosHtml(l.blocos)}</article>
    <aside style="display:grid;gap:16px;align-content:start">
      <section class="cartao" aria-labelledby="t-chave"><h2 id="t-chave">${ic("Key")} Pontos-chave</h2><ul class="texto-lista">${l.pontosChave.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></section>
      ${pratica}
      ${aplicarNaPratica(l.id)}
      <section class="cartao"><button class="botao" style="width:100%" data-acao="marcar-lida" data-id="${l.id}" aria-pressed="${lida}">${ic(lida ? "Undo2" : "Check")} ${lida ? "Desmarcar leitura" : "Marcar como lida"}</button>
      <div style="margin-top:10px">${linkProxima("licao", l.id)}</div></section>
    </aside></div>`;
  return { html, titulo: l.titulo };
}

function paginaTrilhas() {
  const p = progressoTrilha(estado.aprendizagem);
  return (
    cabecalho("Trilhas de aprendizagem", "Sequências de lições, exercícios, simulações, avaliações e estudos de caso.", [["/", "Início"]]) +
    `<div class="grade g2"><a class="cartao card-calc" href="#${BASE_APR}/trilhas/${TRILHA.id}">
      <div class="topo-card"><span class="selo destaque">${ic("Route")} Nível ${esc(TRILHA.nivel)}</span>${p.concluida ? `<span class="selo ok">${ic("Award")} Concluída</span>` : `<span class="selo">${p.percentual}%</span>`}</div>
      <h2>${esc(TRILHA.titulo)}</h2><p class="suave">${esc(TRILHA.descricao)}</p>
      <div class="barra" role="img" aria-label="${p.percentual}% concluído"><span style="width:${p.percentual}%"></span></div>
      <span class="suave pequeno">${TRILHA.modulos.length} módulos · ${p.total} etapas · ${p.feitas} feitas</span></a>
      <section class="cartao"><h2>${ic("Info")} Sobre as trilhas</h2><p class="suave">Esta versão traz a trilha de Recebimento e Expedição, montada a partir dos materiais enviados. Outras áreas (estoques, transportes, compras) entram quando houver material de base para elas.</p></section></div>`
  );
}

function paginaTrilha() {
  const p = progressoTrilha(estado.aprendizagem);
  const modulos = TRILHA.modulos
    .map((m, i) => {
      const pm = p.modulos[i]!;
      const etapas = m.etapas
        .map((e) => {
          const feito = etapaConcluida(e, estado.aprendizagem);
          let detalhe = "";
          if (e.tipo === "exercicios") detalhe = `${Math.round(percentualExercicios(e.id, estado.aprendizagem) * 100)}% de acertos`;
          if (e.tipo === "avaliacao" && estado.aprendizagem.avaliacoes[e.id]) detalhe = `Melhor nota: ${formatarNumero(estado.aprendizagem.avaliacoes[e.id]!.melhor, 1)}`;
          if (e.tipo === "caso" && estado.aprendizagem.casos[e.id]) detalhe = `Melhor nota: ${formatarNumero(estado.aprendizagem.casos[e.id]!.melhor, 1)}`;
          const atual = p.proxima === e;
          return `<li class="${atual ? "etapa-atual" : ""}"><span class="ic-etapa ${feito ? "feita" : ""}">${ic(feito ? "Check" : ICONE_ETAPA[e.tipo])}</span><div style="flex:1;min-width:0"><a href="#${hrefEtapa(e)}">${esc(tituloEtapa(e))}</a><div class="suave pequeno">${NOME_TIPO_ETAPA[e.tipo]}${detalhe ? ` · ${esc(detalhe)}` : ""}</div></div>${atual ? `<span class="selo destaque">Próxima</span>` : seloFeito(feito)}</li>`;
        })
        .join("");
      return `<section class="cartao" aria-labelledby="mod-${m.id}"><div class="topo-card"><h2 id="mod-${m.id}">${esc(m.titulo)}</h2><span class="selo ${pm.concluido ? "ok" : ""}">${pm.feitas}/${pm.total}</span></div><p class="suave">${esc(m.objetivo)} <span class="pequeno">(Material ${m.material})</span></p><ul class="lista etapas">${etapas}</ul></section>`;
    })
    .join("");
  const continuar = p.proxima ? `<a class="botao" href="#${hrefEtapa(p.proxima)}">${ic("Play")} ${p.feitas ? "Continuar" : "Começar"}</a>` : "";
  return (
    cabecalho(TRILHA.titulo, TRILHA.descricao, [["/", "Início"], [`${BASE_APR}/trilhas`, "Trilhas"]], continuar) +
    `<div class="grade g2" style="margin-bottom:16px">
      <section class="cartao" aria-labelledby="t-prog"><h2 id="t-prog">${ic("ChartPie")} Seu progresso</h2><div style="display:flex;gap:16px;align-items:center"><div class="anel" style="--p:${p.percentual}" role="img" aria-label="${p.percentual}% concluído"><span>${p.percentual}%</span></div><div><b>${p.feitas} de ${p.total} etapas</b><p class="suave pequeno">${p.concluida ? "Parabéns: você cumpriu todos os critérios da trilha." : `Próxima: ${esc(tituloEtapa(p.proxima!))}`}</p></div></div></section>
      <section class="cartao" aria-labelledby="t-crit"><h2 id="t-crit">${ic("ListChecks")} Para concluir</h2><ul class="texto-lista">${TRILHA.criterios.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>
    </div><div class="grade g2">${modulos}</div>`
  );
}

function paginaListaExercicios() {
  const cards = EXERCICIOS.map((c) => {
    const perc = Math.round(percentualExercicios(c.id, estado.aprendizagem) * 100);
    return `<a class="cartao card-calc" href="#${BASE_APR}/exercicios/${c.id}"><div class="topo-card"><span class="selo destaque">${ic("PencilLine")} ${c.questoes.length} questões</span>${perc >= 70 ? `<span class="selo ok">${ic("Check")} Meta atingida</span>` : ""}</div><h2>${esc(c.titulo)}</h2><p class="suave">${esc(c.modulo)}</p><div class="barra" role="img" aria-label="${perc}% de acertos"><span style="width:${perc}%"></span></div><span class="suave pequeno">${perc}% de acertos · meta 70%</span></a>`;
  }).join("");
  return cabecalho("Exercícios", "Listas para praticar, com correção na hora e explicação. Acertos ficam salvos neste aparelho.", [["/", "Início"]]) + `<div class="grade g3">${cards}</div>`;
}

function contadorExercicios(id: string) {
  const c = exerciciosPorId(id)!;
  const n = c.questoes.filter((q) => estado.aprendizagem.acertos.includes(q.id)).length;
  const meta = Math.ceil(c.questoes.length * 0.7 - 1e-9);
  return `<span class="selo ${n >= meta ? "ok" : ""}">${n} de ${c.questoes.length} acertadas · meta ${meta}</span>`;
}

function paginaExercicio(id: string) {
  const c = exerciciosPorId(id);
  if (!c) return { html: paginaNaoEncontrada() };
  const questoes = c.questoes
    .map((q, i) => {
      const antes = estado.aprendizagem.acertos.includes(q.id) ? `<span class="selo ok" style="margin-bottom:8px">${ic("Check")} Você já acertou esta</span>` : "";
      return `<form class="cartao" data-form="exercicio" data-conjunto="${c.id}" data-q="${q.id}" novalidate>${questaoHtml(q, i + 1, antes)}<button class="botao pequeno" type="submit">Verificar</button></form>`;
    })
    .join("");
  const html =
    cabecalho(c.titulo, `${c.modulo}. Responda e toque em “Verificar” em cada questão.`, [["/", "Início"], [`${BASE_APR}/exercicios`, "Exercícios"]]) +
    `<div class="filtros" style="align-items:center" id="contador-ex">${contadorExercicios(c.id)}</div><div class="pilha">${questoes}</div><div style="margin-top:16px">${linkProxima("exercicios", c.id)}</div>`;
  return { html, titulo: c.titulo };
}

function paginaListaAvaliacoes() {
  const linhas = AVALIACOES.map((a) => {
    const r = estado.aprendizagem.avaliacoes[a.id];
    const ok = (r?.melhor ?? 0) >= a.notaMinima;
    return `<li>${ic("ClipboardCheck")}<div style="flex:1;min-width:0"><a href="#${BASE_APR}/avaliacoes/${a.id}">${esc(a.titulo)}</a><div class="suave pequeno">${esc(a.modulo)} · ${a.questoes.length} questões · mínimo ${a.notaMinima}${r ? ` · ${r.tentativas} tentativa(s)` : ""}</div></div>${r ? `<span class="selo ${ok ? "ok" : "atencao"}">${ok ? "Aprovado" : "Abaixo da nota"} · ${formatarNumero(r.melhor, 1)}</span>` : `<span class="selo">Não feita</span>`}</li>`;
  }).join("");
  return (
    cabecalho("Avaliações", "Uma avaliação por módulo da trilha. Vale a melhor nota; você pode refazer quantas vezes quiser.", [["/", "Início"]]) +
    `<section class="cartao"><ul class="lista">${linhas}</ul></section>`
  );
}

function paginaAvaliacao(id: string) {
  const a = avaliacaoPorId(id);
  if (!a) return { html: paginaNaoEncontrada() };
  const r = estado.aprendizagem.avaliacoes[a.id];
  const html =
    cabecalho(a.titulo, `${a.descricao} Nota mínima: ${a.notaMinima}.`, [["/", "Início"], [`${BASE_APR}/avaliacoes`, "Avaliações"]]) +
    (r ? `<div class="aviso" style="margin-bottom:16px">${ic("History")}<span>Sua melhor nota até agora: <b>${formatarNumero(r.melhor, 1)}</b> em ${r.tentativas} tentativa(s).</span></div>` : "") +
    `<form id="form-avaliacao" data-form="avaliacao" data-id="${a.id}" novalidate><div class="pilha">${a.questoes.map((q, i) => `<div class="cartao">${questaoHtml(q, i + 1)}</div>`).join("")}</div>
    <div id="resultado-av" aria-live="polite"></div>
    <div class="acoes" style="margin-top:16px"><button class="botao" type="submit">${ic("Send")} Entregar avaliação</button><button class="botao secundario" type="button" data-acao="refazer">${ic("RotateCcw")} Limpar respostas</button></div></form>
    <div style="margin-top:16px">${linkProxima("avaliacao", a.id)}</div>`;
  return { html, titulo: a.titulo };
}

function paginaListaCasos() {
  const cards = CASOS.map((c) => {
    const r = estado.aprendizagem.casos[c.id];
    const ok = (r?.melhor ?? 0) >= c.notaMinima;
    return `<a class="cartao card-calc" href="#${BASE_APR}/estudos-de-caso/${c.id}"><div class="topo-card"><span class="selo destaque">${ic("Briefcase")} ${esc(c.segmento)}</span>${r ? `<span class="selo ${ok ? "ok" : "atencao"}">${formatarNumero(r.melhor, 1)} pts</span>` : ""}</div><h2>${esc(c.titulo)}</h2><p class="suave">${esc(c.resumo)}</p><span class="suave pequeno">${c.itens.length} questões · 100 pontos · mínimo ${c.notaMinima} · Material ${c.material}</span></a>`;
  }).join("");
  return cabecalho("Estudos de caso", "Situações completas de recebimento, adaptadas do estudo de caso dos materiais, com gabarito e pontuação por rubrica.", [["/", "Início"]]) + AVISO_FONTE + `<div class="grade g2">${cards}</div>`;
}

function paginaCaso(id: string) {
  const c = casoPorId(id);
  if (!c) return { html: paginaNaoEncontrada() };
  const secoes: string[] = [];
  let n = 0;
  for (const secao of [...new Set(c.itens.map((i) => i.secao))]) {
    const itens = c.itens.filter((i) => i.secao === secao);
    const pts = itens.reduce((s, i) => s + i.pontos, 0);
    secoes.push(
      `<section class="cartao"><div class="topo-card"><h2>${esc(secao)}</h2><span class="selo">${formatarNumero(pts, 0)} pontos</span></div>${itens
        .map((i) => questaoHtml(i.questao, ++n, `<span class="selo" style="margin-bottom:8px">${formatarNumero(i.pontos, 1)} pts</span>`))
        .join("")}</section>`,
    );
  }
  const r = estado.aprendizagem.casos[c.id];
  const html =
    cabecalho(c.titulo, c.resumo, [["/", "Início"], [`${BASE_APR}/estudos-de-caso`, "Estudos de caso"]]) +
    `<div class="filtros" style="align-items:center">${seloFonte(c.material)}<span class="selo">Mínimo ${c.notaMinima} de 100</span>${r ? `<span class="selo">Melhor: ${formatarNumero(r.melhor, 1)}</span>` : ""}</div>
    <article class="cartao texto-licao" style="margin-bottom:16px">${blocosHtml(c.contexto)}</article>
    <form id="form-caso" data-form="caso" data-id="${c.id}" novalidate><div class="pilha">${secoes.join("")}</div>
    <div id="resultado-caso" aria-live="polite"></div>
    <div class="acoes" style="margin-top:16px"><button class="botao" type="submit">${ic("Send")} Entregar estudo de caso</button><button class="botao secundario" type="button" data-acao="refazer">${ic("RotateCcw")} Limpar respostas</button></div></form>
    <div style="margin-top:16px">${linkProxima("caso", c.id)}</div>`;
  return { html, titulo: c.titulo };
}

function paginaLaboratorio() {
  const cards = SIMULACOES.map((s) => {
    const feita = estado.aprendizagem.simulacoes.includes(s.id);
    return `<a class="cartao card-calc" href="#${BASE_APR}/laboratorio/${s.id}"><div class="topo-card"><span class="selo destaque">${ic("FlaskConical")} Simulação</span>${feita ? `<span class="selo ok">${ic("Check")} Desafio cumprido</span>` : ""}</div><h2>${esc(s.titulo)}</h2><p class="suave">${esc(s.resumo)}</p><span class="suave pequeno">Material ${s.material}</span></a>`;
  }).join("");
  return (
    cabecalho("Laboratório de simulações", "Mude os números e veja o efeito na operação. Os dados são de exemplo (fictícios).", [["/", "Início"]]) +
    `<div class="grade g2">${cards}</div>`
  );
}

// --- simulação: separação até o corte
const simCorte = { pedidos: "1200", pessoas: "6", ritmo: "30", inicio: "08:00", pausa: "60", corte: "15:00" };
function campoSim(id: keyof typeof simCorte, rotulo: string, unidade: string, modo = 'inputmode="decimal"', ajuda = "") {
  return `<div class="campo"><label for="s-${id}">${esc(rotulo)}</label><div class="entrada"><input id="s-${id}" name="${id}" type="text" ${modo} value="${esc(simCorte[id])}" maxlength="8" autocomplete="off" />${unidade ? `<span class="unidade">${esc(unidade)}</span>` : ""}</div>${ajuda ? `<div class="ajuda">${esc(ajuda)}</div>` : ""}</div>`;
}
function paginaSimCorte() {
  const feita = estado.aprendizagem.simulacoes.includes("sim-corte");
  return (
    cabecalho("Separação até o corte do caminhão", "No e-commerce, o pedido precisa estar separado e conferido antes do corte. Ajuste a operação e veja se dá tempo.", [["/", "Início"], [`${BASE_APR}/laboratorio`, "Laboratório"]]) +
    `<div class="formula"><b>Como a simulação calcula</b><ol><li>Ritmo da equipe = pessoas × pedidos por pessoa por hora</li><li>Tempo de separação = pedidos ÷ ritmo da equipe</li><li>Término = início + tempo de separação + pausa</li><li>Folga = corte − término</li></ol></div>
    <div class="calc-layout"><section class="cartao"><h2>${ic("SlidersHorizontal")} Operação do dia</h2><form id="form-corte" novalidate>
      ${campoSim("pedidos", "Pedidos para separar", "pedidos")}
      ${campoSim("pessoas", "Pessoas na separação", "pessoas")}
      ${campoSim("ritmo", "Ritmo de cada pessoa", "pedidos/h")}
      ${campoSim("inicio", "Início da separação", "", 'inputmode="numeric" placeholder="HH:MM"')}
      ${campoSim("pausa", "Pausa de almoço da equipe", "min")}
      ${campoSim("corte", "Corte do caminhão", "", 'inputmode="numeric" placeholder="HH:MM"')}
    </form><p class="suave pequeno">Premissas: ritmo constante por pessoa, sem filas, retrabalho ou falta de produto; a equipe toda pausa junta. Dados de exemplo.</p></section>
    <section class="cartao resultado" id="res-corte" aria-live="polite"></section></div>
    <section class="cartao" style="margin-top:16px" aria-labelledby="t-desafio"><h2 id="t-desafio">${ic("Trophy")} Desafio</h2><p>Separe <b>pelo menos 1.200 pedidos</b>, mantenha <b>pelo menos 60 min de almoço</b> e termine com <b>pelo menos 30 min de folga</b> antes do corte.</p><div id="desafio-corte">${feita ? `<span class="selo ok">${ic("Award")} Desafio cumprido</span>` : ""}</div></section>
    <div style="margin-top:16px">${linkProxima("simulacao", "sim-corte")}</div>`
  );
}
function atualizarSimCorte() {
  const alvo = document.getElementById("res-corte");
  if (!alvo) return;
  const n = (s: string) => lerNumero(s);
  const entrada = { pedidos: n(simCorte.pedidos), pessoas: n(simCorte.pessoas), ritmoPessoa: n(simCorte.ritmo), inicio: simCorte.inicio, pausa: n(simCorte.pausa), corte: simCorte.corte };
  const numeros = [entrada.pedidos, entrada.pessoas, entrada.ritmoPessoa, entrada.pausa];
  if (numeros.some((x) => typeof x !== "number" || x < 0) || typeof lerHora(simCorte.inicio) !== "number" || typeof lerHora(simCorte.corte) !== "number") {
    alvo.innerHTML = `<h2>Resultado</h2><div class="aviso atencao">${ic("Info")}<span>Preencha todos os campos com números válidos e horários no formato HH:MM.</span></div>`;
    return;
  }
  const e = { ...entrada, pedidos: entrada.pedidos as number, pessoas: entrada.pessoas as number, ritmoPessoa: entrada.ritmoPessoa as number, pausa: entrada.pausa as number };
  const r = simularCorte(e);
  if (!r) {
    alvo.innerHTML = `<h2>Resultado</h2><div class="aviso atencao">${ic("Info")}<span>Pedidos, pessoas e ritmo precisam ser maiores que zero.</span></div>`;
    return;
  }
  const tom = r.folga < 0 ? "critico" : r.folga < 30 ? "atencao" : "ok";
  const inicioEscala = Math.min(r.inicio, r.corte);
  const fimEscala = Math.max(r.fim, r.corte);
  const vao = Math.max(1, fimEscala - inicioEscala);
  const pos = (m: number) => `${(((m - inicioEscala) / vao) * 100).toFixed(1)}%`;
  const folgaTexto = r.folga >= 0 ? `Sobram ${formatarDuracao(r.folga)} antes do corte` : `Passa ${formatarDuracao(-r.folga)} do corte: pedidos ficam para o dia seguinte`;
  alvo.className = `cartao resultado tom-${tom}`;
  alvo.innerHTML = `<h2>Resultado</h2><div class="faixa"></div>
    <div class="linhas"><div class="linha-res destaque"><div class="r">Folga até o corte</div><div class="v">${r.folga >= 0 ? "" : "−"}${formatarDuracao(Math.abs(r.folga))}</div><div class="u">${esc(folgaTexto)}</div></div>
    <div class="linha-res"><div class="r">Ritmo da equipe</div><div class="v">${formatarNumero(r.ritmoEquipe, 0)}</div><div class="u">pedidos/h</div></div>
    <div class="linha-res"><div class="r">Tempo de separação</div><div class="v">${formatarDuracao(r.minutosTrabalho)}</div><div class="u">sem a pausa</div></div>
    <div class="linha-res"><div class="r">Término</div><div class="v">${formatarHora(r.fim)}</div><div class="u">com a pausa</div></div></div>
    <div class="linha-tempo" role="img" aria-label="Separação das ${formatarHora(r.inicio)} às ${formatarHora(r.fim)}; corte às ${formatarHora(r.corte)}">
      <span class="trabalho tom-${tom}" style="left:${pos(r.inicio)};width:calc(${pos(r.fim)} - ${pos(r.inicio)})"></span>
      <span class="marca-corte" style="left:${pos(r.corte)}"><small>Corte ${formatarHora(r.corte)}</small></span></div>
    <div class="suave pequeno" style="display:flex;justify-content:space-between"><span>Início ${formatarHora(r.inicio)}</span><span>Término ${formatarHora(r.fim)}</span></div>`;
  const cumprido = desafioCorteCumprido(e);
  const caixa = document.getElementById("desafio-corte")!;
  const crit = (ok: boolean, t: string) => `<li>${ok ? "✓" : "○"} ${t}</li>`;
  caixa.innerHTML = `<ul class="texto-lista" style="list-style:none;padding:0">${crit(e.pedidos >= 1200, "1.200 pedidos ou mais")}${crit(e.pausa >= 60, "60 min de almoço ou mais")}${crit(r.folga >= 30, "30 min de folga ou mais")}</ul>${
    cumprido || estado.aprendizagem.simulacoes.includes("sim-corte") ? `<span class="selo ok">${ic("Award")} Desafio cumprido</span>` : ""
  }`;
  if (cumprido && !estado.aprendizagem.simulacoes.includes("sim-corte")) {
    estado.aprendizagem.simulacoes = [...estado.aprendizagem.simulacoes, "sim-corte"];
    salvar();
    aviso("Desafio cumprido! Simulação registrada na trilha.");
  }
}

// --- simulação: doca manual × automático
const docaEscolhas: Record<string, "manual" | "automatico"> = {};
const simDoca = { volumes: "600", manual: "30", auto: "4" };
function cenarioDocaHtml(id: string) {
  const c = CENARIOS_DOCA.find((x) => x.id === id)!;
  const esc1 = docaEscolhas[c.id];
  const botao = (v: "manual" | "automatico", r: string) => `<button class="botao ${esc1 === v ? "" : "secundario"} pequeno" type="button" data-acao="doca" data-cenario="${c.id}" data-escolha="${v}" aria-pressed="${esc1 === v}">${r}</button>`;
  const fb = esc1
    ? `<div class="aviso ${esc1 === c.correta ? "ok" : "critico"}" style="margin-top:10px">${ic(esc1 === c.correta ? "CircleCheck" : "CircleX")}<span><b>${esc1 === c.correta ? "Boa escolha." : `Melhor: ${c.correta === "manual" ? "manual" : "automático"}.`}</b> ${esc(c.explicacao)}</span></div>`
    : "";
  return `<p>${esc(c.descricao)}</p><div class="filtros" style="margin:0"><span class="selo">${c.volumes} volumes</span>${c.perigosa ? `<span class="selo critico">Carga perigosa</span>` : ""}${c.padronizada ? `<span class="selo ok">Embalagem padronizada</span>` : `<span class="selo">Embalagens variadas</span>`}</div><div class="acoes" style="margin-top:10px">${botao("manual", "Manual")}${botao("automatico", "Automático")}</div>${fb}`;
}
function paginaSimDoca() {
  const feita = estado.aprendizagem.simulacoes.includes("sim-doca");
  return (
    cabecalho("Doca: manual ou automático?", "Para cada carga, escolha o modo de recebimento. Depois compare os tempos com seus próprios números.", [["/", "Início"], [`${BASE_APR}/laboratorio`, "Laboratório"]]) +
    `<div class="grade g3">${CENARIOS_DOCA.map((c, i) => `<section class="cartao" id="cen-${c.id}" aria-label="Carga ${i + 1}"><h2>${ic("Container")} Carga ${i + 1}</h2><div class="corpo-cenario">${cenarioDocaHtml(c.id)}</div></section>`).join("")}</div>
    <div id="doca-status" style="margin:12px 0">${feita ? `<span class="selo ok">${ic("Award")} Desafio cumprido</span>` : `<span class="suave pequeno">Acerte as três cargas para cumprir o desafio.</span>`}</div>
    <div class="calc-layout"><section class="cartao"><h2>${ic("Timer")} Compare os tempos</h2><div class="formula"><b>Fórmula</b><ol><li>Tempo = volumes × segundos por volume ÷ 60</li></ol></div><form id="form-doca" novalidate>
      <div class="campo"><label for="d-volumes">Volumes da carga</label><div class="entrada"><input id="d-volumes" name="volumes" inputmode="decimal" value="${esc(simDoca.volumes)}" maxlength="8" autocomplete="off" /><span class="unidade">volumes</span></div></div>
      <div class="campo"><label for="d-manual">Tempo por volume no manual</label><div class="entrada"><input id="d-manual" name="manual" inputmode="decimal" value="${esc(simDoca.manual)}" maxlength="8" autocomplete="off" /><span class="unidade">s</span></div></div>
      <div class="campo"><label for="d-auto">Tempo por volume no automático</label><div class="entrada"><input id="d-auto" name="auto" inputmode="decimal" value="${esc(simDoca.auto)}" maxlength="8" autocomplete="off" /><span class="unidade">s</span></div></div>
    </form><p class="suave pequeno">Valores iniciais de exemplo: 30 s por volume no manual e 4 s na esteira, os mesmos usados nas explicações das cargas. Troque pelos tempos medidos na sua doca.</p></section>
    <section class="cartao resultado" id="res-doca" aria-live="polite"></section></div>
    <div style="margin-top:16px">${linkProxima("simulacao", "sim-doca")}</div>`
  );
}
function atualizarSimDoca() {
  const alvo = document.getElementById("res-doca");
  if (!alvo) return;
  const v = lerNumero(simDoca.volumes), m = lerNumero(simDoca.manual), a = lerNumero(simDoca.auto);
  if (typeof v !== "number" || typeof m !== "number" || typeof a !== "number" || v <= 0 || m <= 0 || a <= 0) {
    alvo.innerHTML = `<h2>Resultado</h2><div class="aviso atencao">${ic("Info")}<span>Informe volumes e tempos maiores que zero.</span></div>`;
    return;
  }
  const t = temposDoca(v, m, a);
  alvo.innerHTML = `<h2>Resultado</h2><div class="linhas"><div class="linha-res destaque"><div class="r">Diferença</div><div class="v">${formatarDuracao(Math.abs(t.diferenca), true)}</div><div class="u">${t.diferenca >= 0 ? "a menos no automático" : "a menos no manual"}</div></div>
    <div class="linha-res"><div class="r">Manual</div><div class="v">${formatarDuracao(t.manual, true)}</div></div><div class="linha-res"><div class="r">Automático</div><div class="v">${formatarDuracao(t.auto, true)}</div></div></div>
    <p class="suave pequeno" style="margin-top:10px">O tempo não decide sozinho: carga perigosa, avaria à vista e embalagem fora do padrão pedem conferência humana, como mostram as cargas acima.</p>`;
}

// --- interações da aprendizagem
Object.assign(acoes, {
  "marcar-lida": (el: HTMLElement) => {
    const id = el.dataset.id!;
    if (!licaoPorId(id)) return;
    const lidas = estado.aprendizagem.lidas;
    const tinha = lidas.includes(id);
    estado.aprendizagem.lidas = tinha ? lidas.filter((x) => x !== id) : [...lidas, id];
    salvar();
    render();
    aviso(tinha ? "Leitura desmarcada" : "Lição marcada como lida");
  },
  refazer: (el: HTMLElement) => {
    const form = el.closest("form");
    if (!form) return;
    form.reset();
    form.querySelectorAll(".feedback").forEach((f) => (f.innerHTML = ""));
    form.querySelectorAll(".questao").forEach((f) => f.classList.remove("certa", "errada"));
    form.querySelectorAll("#resultado-av, #resultado-caso").forEach((f) => (f.innerHTML = ""));
    form.querySelector<HTMLElement>("input, select")?.focus();
  },
  doca: (el: HTMLElement) => {
    const id = el.dataset.cenario!;
    const escolha = el.dataset.escolha as "manual" | "automatico";
    if (!CENARIOS_DOCA.some((c) => c.id === id)) return;
    docaEscolhas[id] = escolha;
    const corpo = document.querySelector(`#cen-${id} .corpo-cenario`);
    if (corpo) corpo.innerHTML = cenarioDocaHtml(id);
    document.querySelector<HTMLElement>(`#cen-${id} [data-escolha="${escolha}"]`)?.focus();
    const tudoCerto = CENARIOS_DOCA.every((c) => docaEscolhas[c.id] === c.correta);
    if (tudoCerto && !estado.aprendizagem.simulacoes.includes("sim-doca")) {
      estado.aprendizagem.simulacoes = [...estado.aprendizagem.simulacoes, "sim-doca"];
      salvar();
      aviso("Desafio cumprido! Simulação registrada na trilha.");
    }
    if (tudoCerto || estado.aprendizagem.simulacoes.includes("sim-doca")) document.getElementById("doca-status")!.innerHTML = `<span class="selo ok">${ic("Award")} Desafio cumprido</span>`;
  },
});

document.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.id === "filtro-glossario") {
    const t = normalizar(el.value.trim());
    let visiveis = 0;
    document.querySelectorAll<HTMLElement>("#lista-glossario li").forEach((li) => {
      const ok = !t || t.split(/\s+/).every((p) => li.dataset.chave!.includes(p));
      li.classList.toggle("oculto", !ok);
      if (ok) visiveis++;
    });
    document.getElementById("glossario-vazio")?.classList.toggle("oculto", visiveis > 0);
  }
  if (el.closest("#form-corte") && el.name in simCorte) {
    simCorte[el.name as keyof typeof simCorte] = el.value;
    atualizarSimCorte();
  }
  if (el.closest("#form-doca") && el.name in simDoca) {
    simDoca[el.name as keyof typeof simDoca] = el.value;
    atualizarSimDoca();
  }
});

document.addEventListener("submit", (ev) => {
  const form = ev.target as HTMLFormElement;
  const tipo = form.dataset.form;
  if (!tipo) return;
  if (tipo === "exercicio") {
    const q = exerciciosPorId(form.dataset.conjunto!)?.questoes.find((x) => x.id === form.dataset.q);
    if (!q) return;
    const c = corrigir(q, lerResposta(q, form));
    mostrarFeedback(q, c);
    if (c.correta && !estado.aprendizagem.acertos.includes(q.id)) {
      estado.aprendizagem.acertos = [...estado.aprendizagem.acertos, q.id];
      salvar();
      document.getElementById("contador-ex")!.innerHTML = contadorExercicios(form.dataset.conjunto!);
    }
    return;
  }
  const questoes: Questao[] =
    tipo === "avaliacao" ? (avaliacaoPorId(form.dataset.id!)?.questoes ?? []) : (casoPorId(form.dataset.id!)?.itens.map((i) => i.questao) ?? []);
  if (!questoes.length) return;
  const respostas = Object.fromEntries(questoes.map((q) => [q.id, lerResposta(q, form)]));
  const correcoes = questoes.map((q) => corrigir(q, respostas[q.id]));
  const faltam = questoes.filter((_, i) => !correcoes[i]!.respondida);
  const caixa = form.querySelector<HTMLElement>(tipo === "avaliacao" ? "#resultado-av" : "#resultado-caso")!;
  if (faltam.length) {
    caixa.innerHTML = `<div class="aviso atencao" style="margin-top:16px">${ic("Info")}<span>Faltam ${faltam.length} questão(ões) sem resposta. Responda todas antes de entregar.</span></div>`;
    form.querySelector<HTMLElement>(`[data-q="${faltam[0]!.id}"] input, [data-q="${faltam[0]!.id}"] select`)?.focus();
    return;
  }
  questoes.forEach((q, i) => mostrarFeedback(q, correcoes[i]!));
  const agora = new Date().toISOString();
  let nota: number;
  let minimo: number;
  let detalhe = "";
  if (tipo === "avaliacao") {
    const a = avaliacaoPorId(form.dataset.id!)!;
    nota = Math.round((correcoes.reduce((s, c) => s + c.nota, 0) / questoes.length) * 1000) / 10;
    minimo = a.notaMinima;
    estado.aprendizagem.avaliacoes[a.id] = registrarResultado(estado.aprendizagem.avaliacoes[a.id], nota, agora);
    detalhe = `${correcoes.filter((c) => c.correta).length} de ${questoes.length} questões totalmente certas.`;
  } else {
    const c = casoPorId(form.dataset.id!)!;
    const porSecao = new Map<string, { obtido: number; total: number }>();
    c.itens.forEach((it, i) => {
      const s = porSecao.get(it.secao) ?? { obtido: 0, total: 0 };
      s.obtido += correcoes[i]!.nota * it.pontos;
      s.total += it.pontos;
      porSecao.set(it.secao, s);
    });
    nota = Math.round([...porSecao.values()].reduce((s, x) => s + x.obtido, 0) * 10) / 10;
    minimo = c.notaMinima;
    estado.aprendizagem.casos[c.id] = registrarResultado(estado.aprendizagem.casos[c.id], nota, agora);
    detalhe = `<table class="tabela" style="margin-top:8px"><thead><tr><th>Seção</th><th>Pontos</th></tr></thead><tbody>${[...porSecao.entries()]
      .map(([s, x]) => `<tr><td>${esc(s)}</td><td>${formatarNumero(x.obtido, 1)} de ${formatarNumero(x.total, 1)}</td></tr>`)
      .join("")}</tbody></table>`;
  }
  salvar();
  const ok = nota >= minimo;
  caixa.innerHTML = `<section class="cartao resultado-final tom-${ok ? "ok" : "atencao"}" style="margin-top:16px"><h2>${ic(ok ? "Award" : "RotateCcw")} ${ok ? "Aprovado" : "Ainda não chegou ao mínimo"}</h2>
    <p class="nota-final"><b>${formatarNumero(nota, 1)}</b> <span class="suave">de 100 · mínimo ${minimo}</span></p><div>${detalhe}</div>
    <p class="suave pequeno">${ok ? "Resultado salvo na trilha." : "Veja as explicações em cada questão e tente de novo. Vale a melhor nota."}</p></section>`;
  caixa.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

// ---------------------------------------------------------------- gestão, checklists, modelos e relatórios (etapas 5 e 6)
const gestao = criarGestao({
  esc,
  ic,
  cabecalho,
  vazio,
  aviso,
  render: () => render(),
  pode: (p) => permissoes().includes(p),
  usuario: () => estado.perfil.nome,
  novoId: idNovo,
});
Object.assign(acoes, gestao.acoes);
document.addEventListener("submit", (ev) => {
  gestao.aoEnviar(ev.target as HTMLFormElement);
});
document.addEventListener("change", (ev) => {
  gestao.aoMudar(ev.target as HTMLElement);
});

render();
