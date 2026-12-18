// Telas da gestão logística (etapa 5), checklists, modelos de documentos (etapa 5) e relatórios (etapa 6).
// As regras ficam em src/lib/gestao (puras e testadas); aqui só há interface.
import { formatarNumero } from "@/lib/calculadoras";
import { lerNumero } from "@/lib/calculadoras/numeros";
import type { ChavePermissao } from "@/lib/acesso/permissoes";
import {
  BASE_VAZIA,
  CHECKLISTS,
  abrirInventario,
  acuracidadeInventario,
  alertasReposicao,
  alternarEndereco,
  cancelarPedidoCompra,
  cancelarPedidoSaida,
  checklistPorId,
  concluirInventario,
  concluirRecebimento,
  conferirPedido,
  conteudoEndereco,
  criarPedidoCompra,
  criarPedidoSaida,
  criarRecebimento,
  dataLocal,
  disponivel,
  emitirRomaneio,
  enderecoPorId,
  gerarDemo,
  giroPorProduto,
  noPrazo,
  nomeProduto,
  ocupacao,
  paraCSV,
  periodoValido,
  produtoPorId,
  registrarChecklist,
  registrarContagemInventario,
  registrarConferencia,
  registrarMovimento,
  registrarOcorrencia,
  removerProduto,
  resolverOcorrencia,
  resumoDoPeriodo,
  resumoTransportes,
  taxaDevolucao,
  salvarCategoria,
  salvarEndereco,
  salvarFornecedor,
  salvarProduto,
  saldoNoEndereco,
  saldoProduto,
  saldos,
  sanearBase,
  separarPedido,
  serieMensal,
  tabelaDevolucoes,
  tabelaEntregas,
  tabelaExpedicoes,
  tabelaMovimentos,
  tabelaOcorrencias,
  tabelaPosicao,
  tabelaRecebimentos,
  type Base,
  type Contexto,
  type ItemQtd,
  type Periodo,
  type Resultado,
  type Tabela,
  type TipoMovimento,
  type TipoOcorrencia,
} from "@/lib/gestao";

import { criarFase2 } from "./gestao-fase2";

export type Nucleo = {
  esc: (s: unknown) => string;
  ic: (nome: string, extra?: string) => string;
  cabecalho: (titulo: string, subtitulo: string, trilha?: [string, string][], acoes?: string) => string;
  vazio: (icone: string, html: string) => string;
  aviso: (msg: string) => void;
  render: () => void;
  pode: (p: ChavePermissao) => boolean;
  usuario: () => string;
  novoId: () => string;
};

export const CHAVE_GESTAO = "integra-logistica:gestao:v1";

export function criarGestao(n: Nucleo) {
  const { esc, ic, cabecalho, vazio, aviso } = n;

  // ---------------------------------------------------------------- armazenamento
  let base: Base = carregar();
  function carregar(): Base {
    try {
      const t = localStorage.getItem(CHAVE_GESTAO);
      return t ? sanearBase(JSON.parse(t)) : structuredClone(BASE_VAZIA);
    } catch {
      return structuredClone(BASE_VAZIA);
    }
  }
  function gravar() {
    try {
      localStorage.setItem(CHAVE_GESTAO, JSON.stringify(base));
    } catch {
      aviso("Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.");
    }
  }
  const ctx = (): Contexto => ({ agora: new Date().toISOString(), usuario: n.usuario(), novoId: n.novoId, podeRegistrar: n.pode("gestao:registrar"), podeAprovar: n.pode("gestao:aprovar") });

  // ---------------------------------------------------------------- utilidades de tela
  const num = (v: number | undefined, casas = 3) => (v === undefined ? "—" : formatarNumero(v, casas));
  const dt = (iso?: string) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
  const prazoTxt = (p: string) => new Date(p).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const opt = (v: string, r: string, sel?: string) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(r)}</option>`;
  const prodAtivos = () => base.produtos.filter((p) => p.ativo);
  const endAtivos = () => base.enderecos.filter((e) => e.ativo);
  const optsProdutos = (sel?: string) => opt("", "Escolha o produto…") + prodAtivos().map((p) => opt(p.id, `${p.codigo} · ${p.descricao}`, sel)).join("");
  const optsEnderecos = (sel?: string, vazioTxt = "Escolha o endereço…") => opt("", vazioTxt) + endAtivos().map((e) => opt(e.id, e.codigo, sel)).join("");
  const optsFornecedores = (sel?: string) => opt("", "Escolha o fornecedor…") + base.fornecedores.filter((f) => f.ativo).map((f) => opt(f.id, f.nome, sel)).join("");
  const nomeForn = (id: string) => base.fornecedores.find((f) => f.id === id)?.nome ?? "—";
  const cod = (id?: string) => (id ? (enderecoPorId(base, id)?.codigo ?? "—") : "—");

  function campo(nome: string, rotulo: string, controle: string, ajuda = "", unidade = "") {
    return `<div class="campo" data-campo="${nome}"><label for="g-${nome}">${esc(rotulo)}</label><div class="entrada">${controle}${unidade ? `<span class="unidade">${esc(unidade)}</span>` : ""}</div><div class="erro" role="alert"></div>${ajuda ? `<div class="ajuda">${esc(ajuda)}</div>` : ""}</div>`;
  }
  const entrada = (nome: string, extra = "", valor = "") => `<input id="g-${nome}" name="${nome}" type="text" autocomplete="off" value="${esc(valor)}" ${extra} />`;
  const selecao = (nome: string, opcoes: string) => `<select id="g-${nome}" name="${nome}">${opcoes}</select>`;
  const botaoEnviar = (texto: string, icone = "Check") => `<button class="botao" type="submit">${ic(icone)} ${esc(texto)}</button>`;
  const erroForm = `<div class="aviso critico oculto erro-form" role="alert" style="margin:10px 0"></div>`;

  function tabela(colunas: string[], linhas: string[][], vazioTxt = "Nada registrado.") {
    if (!linhas.length) return `<p class="suave">${esc(vazioTxt)}</p>`;
    return `<div class="rolagem"><table class="tabela"><thead><tr>${colunas.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function abas(baseHref: string, atual: string, lista: [string, string][]) {
    return `<nav class="filtros" aria-label="Seções">${lista.map(([s, r]) => `<a class="chip" role="button" href="#${baseHref}${s ? `/${s}` : ""}" aria-pressed="${atual === s}" style="display:inline-flex;align-items:center;text-decoration:none">${esc(r)}</a>`).join("")}</nav>`;
  }
  const selo = (txt: string, tom = "") => `<span class="selo ${tom}">${esc(txt)}</span>`;
  const SITUACAO: Record<string, [string, string]> = {
    aberto: ["Aberto", "destaque"],
    parcial: ["Parcial", "atencao"],
    recebido: ["Recebido", "ok"],
    cancelado: ["Cancelado", ""],
    "aguardando-conferencia": ["Aguardando conferência", "atencao"],
    conferido: ["Conferido", "destaque"],
    concluido: ["Concluído", "ok"],
    separado: ["Separado", "destaque"],
    expedido: ["Expedido", "ok"],
    aberta: ["Aberta", "atencao"],
    resolvida: ["Resolvida", "ok"],
  };
  const seloSit = (s: string) => selo(SITUACAO[s]?.[0] ?? s, SITUACAO[s]?.[1] ?? "");

  function faixaDemo() {
    if (!base.demo) return "";
    return `<div class="aviso atencao faixa-demo" role="note" style="margin-bottom:16px">${ic("FlaskConical")}<span><b>Dados de demonstração (fictícios).</b> Empresas, notas e quantidades foram criados para treino, inspirados no cenário offshore dos materiais. ${
      n.pode("gestao:aprovar") ? `<button class="botao secundario pequeno" data-acao="g-apagar" style="margin-left:6px">${ic("Trash2")} Apagar e começar do zero</button>` : ""
    }</span></div>`;
  }
  function semPermissaoRegistro() {
    return n.pode("gestao:registrar") ? "" : `<div class="aviso" style="margin-bottom:16px">${ic("Lock")}<span>Seu perfil pode consultar, mas não registrar operações.</span></div>`;
  }
  function inicioVazio(titulo: string) {
    const podeDemo = n.pode("gestao:registrar");
    return (
      cabecalho(titulo, "Ainda não há dados de gestão neste aparelho.", [["/", "Início"]]) +
      `<section class="cartao" style="max-width:720px"><h2>${ic("Rocket")} Como começar</h2>
      <p>Você pode cadastrar os seus dados do zero (categorias, produtos, endereços e fornecedores) ou carregar uma <b>demonstração com dados fictícios</b>, inspirada no cenário offshore dos materiais, para explorar recebimento, expedição, inventário e relatórios.</p>
      ${podeDemo ? `<div class="acoes"><button class="botao" data-acao="g-demo">${ic("FlaskConical")} Carregar demonstração</button><a class="botao secundario" href="#/gestao/estoques/categorias">${ic("Plus")} Começar do zero</a></div>` : `<p class="suave">Seu perfil não registra operações. Peça a um gestor para cadastrar os dados.</p>`}
      </section>`
    );
  }
  const vazioBase = () => !base.produtos.length && !base.categorias.length && !base.enderecos.length;

  // ---------------------------------------------------------------- dashboard
  function resumoDashboard() {
    const mapa = saldos(base);
    const alertas = alertasReposicao(base, mapa);
    const aguard = base.recebimentos.filter((r) => r.situacao !== "concluido").length;
    const abertos = base.pedidosSaida.filter((p) => p.situacao === "aberto" || p.situacao === "separado" || p.situacao === "conferido").length;
    const oc = base.ocorrencias.filter((o) => o.situacao === "aberta").length;
    const f2 = fase2.pendencias();
    if (vazioBase()) return { vazio: true, html: n.vazio("Warehouse", 'Sem dados de gestão ainda. <a href="#/gestao/estoques">Começar</a>.'), alertas: 0 };
    const item = (href: string, icone: string, rot: string, v: number, tom: string) => `<li>${ic(icone)}<a href="#${href}" style="flex:1">${rot}</a><span class="selo ${v ? tom : ""}">${v}</span></li>`;
    return {
      vazio: false,
      alertas: alertas.length,
      html: `${base.demo ? `<p class="pequeno"><span class="selo atencao">Demonstração</span></p>` : ""}<ul class="lista">${item("/gestao/estoques", "TriangleAlert", "Itens no estoque mínimo ou abaixo", alertas.length, "critico")}${item("/gestao/recebimento", "PackageCheck", "Recebimentos em andamento", aguard, "atencao")}${item("/gestao/expedicao", "PackageOpen", "Pedidos a expedir", abertos, "destaque")}${item("/gestao/recebimento/ocorrencias", "CircleAlert", "Ocorrências abertas", oc, "atencao")}${f2.emTransito ? item("/gestao/transportes", "Truck", f2.entregasAtrasadas ? `Entregas em trânsito (${f2.entregasAtrasadas} atrasada${f2.entregasAtrasadas > 1 ? "s" : ""})` : "Entregas em trânsito", f2.emTransito, f2.entregasAtrasadas ? "critico" : "destaque") : ""}${f2.acoesAtrasadas ? item("/gestao/planejamento/acoes", "ListTodo", "Ações do plano atrasadas", f2.acoesAtrasadas, "critico") : ""}${f2.gargalos ? item("/gestao/planejamento/capacidade", "TriangleAlert", "Dias com gargalo previsto (7 dias)", f2.gargalos, "critico") : ""}</ul>`,
    };
  }

  // ---------------------------------------------------------------- ESTOQUES
  function paginaEstoques(sub: string, params: URLSearchParams) {
    if (vazioBase() && sub !== "categorias") return { html: inicioVazio("Estoques") };
    const [s1, s2] = sub.split("/");
    const topo = (titulo: string, subt: string, acoes = "") => cabecalho(titulo, subt, [["/", "Início"], ["/gestao/estoques", "Estoques"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/estoques", a, [["", "Saldos e alertas"], ["movimentacoes", "Movimentações"], ["produtos", "Produtos"], ["categorias", "Categorias"]]);
    if (s1 === "produto" && s2) return fichaProduto(s2);
    if (s1 === "produtos") return { html: topo("Produtos", "Cadastro com estoque mínimo e, quando for o caso, número ONU e classe de risco.") + tabs("produtos") + telaProdutos(params) };
    if (s1 === "categorias") return { html: (vazioBase() ? cabecalho("Categorias", "Comece criando as categorias dos produtos.", [["/", "Início"], ["/gestao/estoques", "Estoques"]]) : topo("Categorias", "Agrupe os produtos para filtrar e analisar.")) + tabs("categorias") + telaCategorias() };
    if (s1 === "movimentacoes") return { html: topo("Movimentações", "Entradas, saídas, transferências e ajustes. Cada movimento fica no histórico e não pode ser apagado.") + tabs("movimentacoes") + telaMovimentacoes(params) };
    const mapa = saldos(base);
    const alertas = alertasReposicao(base, mapa);
    const busca = (params.get("q") ?? "").toLowerCase();
    const linhas = base.produtos
      .filter((p) => p.ativo && (!busca || `${p.codigo} ${p.descricao}`.toLowerCase().includes(busca)))
      .map((p) => {
        const s = saldoProduto(base, p.id, mapa);
        const d = disponivel(base, p.id, undefined, mapa);
        const st = p.estoqueMinimo > 0 && s <= p.estoqueMinimo ? (s <= 0 ? selo("Sem estoque", "critico") : selo("Repor", "atencao")) : selo("Ok", "ok");
        return [`<a href="#/gestao/estoques/produto/${p.id}"><b>${esc(p.codigo)}</b></a>`, esc(p.descricao), `${num(s)} ${esc(p.unidade)}`, num(d), num(p.estoqueMinimo), p.perigoso ? selo(`ONU ${p.perigoso.onu} · classe ${p.perigoso.classe}`, "critico") : "", st];
      });
    const ocup = ocupacao(base, mapa);
    const html =
      topo("Estoques", "Saldo de cada produto, sempre calculado pelo histórico de movimentações.", n.pode("gestao:registrar") ? `<a class="botao" href="#/gestao/estoques/movimentacoes">${ic("ArrowLeftRight")} Registrar movimentação</a>` : "") +
      tabs("") +
      `<section class="grade g4" style="margin-bottom:16px">
        <div class="cartao indicador" style="--faixa:var(--primaria)"><div class="rotulo">${ic("Boxes")} Produtos ativos</div><div class="valor">${prodAtivos().length}</div></div>
        <div class="cartao indicador" style="--faixa:var(${alertas.length ? "--critico" : "--ok"})"><div class="rotulo">${ic("TriangleAlert")} No mínimo ou abaixo</div><div class="valor">${alertas.length}</div></div>
        <div class="cartao indicador" style="--faixa:var(--destaque)"><div class="rotulo">${ic("Warehouse")} Ocupação</div><div class="valor">${formatarNumero(ocup.percentual, 1)}%</div><div class="suave pequeno">${ocup.ocupados} de ${ocup.total} endereços</div></div>
        <div class="cartao indicador" style="--faixa:var(--atencao)"><div class="rotulo">${ic("ArrowLeftRight")} Movimentações</div><div class="valor">${base.movimentos.length}</div></div>
      </section>
      ${alertas.length ? `<section class="cartao" style="margin-bottom:16px" aria-labelledby="t-alertas"><h2 id="t-alertas">${ic("BellRing")} Alertas de reposição</h2><ul class="lista">${alertas.map((a) => `<li>${ic(a.nivel === "critico" ? "CircleX" : "TriangleAlert")}<div style="flex:1"><a href="#/gestao/estoques/produto/${a.produto.id}">${esc(a.produto.codigo)} · ${esc(a.produto.descricao)}</a><div class="suave pequeno">Saldo ${num(a.saldo)} ${esc(a.produto.unidade)} · mínimo ${num(a.minimo)}</div></div>${selo(a.nivel === "critico" ? "Sem estoque" : "Repor", a.nivel)}</li>`).join("")}</ul>${n.pode("gestao:registrar") ? `<p style="margin-top:10px"><a href="#/gestao/compras/novo">Criar pedido de compra</a></p>` : ""}</section>` : ""}
      <section class="cartao" aria-labelledby="t-saldos"><div class="topo-card"><h2 id="t-saldos">${ic("Boxes")} Saldos</h2><form data-gform="busca-estoque" class="busca-local"><input name="q" type="search" placeholder="Procurar código ou descrição" value="${esc(params.get("q") ?? "")}" aria-label="Procurar produto" /></form></div>
      ${tabela(["Código", "Produto", "Saldo", "Disponível", "Mínimo", "Risco", "Situação"], linhas, "Nenhum produto ativo.")}
      <p class="suave pequeno">Disponível = saldo − quantidade já separada para pedidos que ainda não saíram.</p></section>`;
    return { html };
  }

  function telaCategorias() {
    const linhas = base.categorias.map((c) => [esc(c.nome), String(base.produtos.filter((p) => p.categoriaId === c.id).length)]);
    return `<div class="grade g2"><section class="cartao"><h2>${ic("Plus")} Nova categoria</h2>${
      n.pode("gestao:registrar") ? `<form data-gform="categoria" novalidate>${campo("nome", "Nome da categoria", entrada("nome", 'maxlength="60"'))}${erroForm}${botaoEnviar("Salvar categoria")}</form>` : `<p class="suave">Seu perfil não cadastra.</p>`
    }${base.categorias.length && !base.produtos.length ? `<p style="margin-top:12px">Próximo passo: <a href="#/gestao/estoques/produtos">cadastrar produtos</a>.</p>` : ""}</section>
    <section class="cartao"><h2>${ic("Tags")} Categorias</h2>${tabela(["Categoria", "Produtos"], linhas, "Nenhuma categoria ainda.")}</section></div>`;
  }

  function telaProdutos(params: URLSearchParams) {
    const editando = params.get("editar") ? produtoPorId(base, params.get("editar")!) : undefined;
    const p = editando;
    const optsCat = opt("", "Escolha…") + base.categorias.filter((c) => c.ativo).map((c) => opt(c.id, c.nome, p?.categoriaId)).join("");
    const form = n.pode("gestao:registrar")
      ? base.categorias.length
        ? `<form data-gform="produto" ${p ? `data-id="${p.id}"` : ""} novalidate>
        ${campo("codigo", "Código (SKU)", entrada("codigo", 'maxlength="30" style="text-transform:uppercase"', p?.codigo))}
        ${campo("descricao", "Descrição", entrada("descricao", 'maxlength="120"', p?.descricao))}
        ${campo("categoriaId", "Categoria", selecao("categoriaId", optsCat))}
        <div class="grade g2">${campo("unidade", "Unidade", entrada("unidade", 'maxlength="10" placeholder="un, cx, kg, L"', p?.unidade))}${campo("estoqueMinimo", "Estoque mínimo", entrada("estoqueMinimo", 'inputmode="decimal"', p ? String(p.estoqueMinimo).replace(".", ",") : "0"), "Gera alerta de reposição quando o saldo chega a este número.")}</div>
        ${campo("pesoKg", "Peso unitário (opcional)", entrada("pesoKg", 'inputmode="decimal"', p?.pesoKg !== undefined ? String(p.pesoKg).replace(".", ",") : ""), "", "kg")}
        <div class="grade g2">${campo("onu", "Número ONU (se perigoso)", entrada("onu", 'inputmode="numeric" maxlength="4" placeholder="Ex.: 1202"', p?.perigoso?.onu))}${campo("classe", "Classe de risco", entrada("classe", 'maxlength="4" placeholder="Ex.: 3"', p?.perigoso?.classe))}</div>
        ${erroForm}<div class="acoes">${botaoEnviar(p ? "Salvar alterações" : "Cadastrar produto")}${p ? `<a class="botao secundario" href="#/gestao/estoques/produtos">Cancelar</a>` : ""}</div></form>`
        : `<p>Cadastre antes uma <a href="#/gestao/estoques/categorias">categoria</a>.</p>`
      : `<p class="suave">Seu perfil não cadastra.</p>`;
    const linhas = base.produtos.map((x) => [
      `<a href="#/gestao/estoques/produto/${x.id}"><b>${esc(x.codigo)}</b></a>`,
      esc(x.descricao),
      esc(base.categorias.find((c) => c.id === x.categoriaId)?.nome ?? "—"),
      esc(x.unidade),
      x.ativo ? selo("Ativo", "ok") : selo("Inativo"),
      n.pode("gestao:registrar") ? `<a class="botao secundario pequeno" href="#/gestao/estoques/produtos?editar=${x.id}">Editar</a> <button class="botao secundario pequeno" data-acao="g-remover-produto" data-id="${x.id}">${x.ativo ? "Inativar/excluir" : "Reativar"}</button>` : "",
    ]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic(p ? "Pencil" : "Plus")} ${p ? `Editar ${esc(p.codigo)}` : "Novo produto"}</h2>${form}</section>
      <section class="cartao"><h2>${ic("Boxes")} Produtos (${base.produtos.length})</h2>${tabela(["Código", "Descrição", "Categoria", "Un.", "Situação", ""], linhas, "Nenhum produto ainda.")}<p class="suave pequeno">Produto com histórico não é excluído: ele é inativado e o histórico continua no relatório.</p></section></div>`;
  }

  function fichaProduto(id: string) {
    const p = produtoPorId(base, id);
    if (!p) return { html: cabecalho("Produto não encontrado", "Ele pode ter sido excluído.", [["/gestao/estoques", "Estoques"]]) };
    const mapa = saldos(base);
    const porEnd = base.enderecos.map((e) => ({ e, q: saldoNoEndereco(base, p.id, e.id, mapa) })).filter((x) => x.q !== 0);
    let corrente = 0;
    const kardex = base.movimentos
      .filter((m) => m.produtoId === p.id)
      .map((m) => {
        const delta = m.tipo === "entrada" || m.tipo === "ajuste-mais" ? m.quantidade : m.tipo === "transferencia" ? 0 : -m.quantidade;
        corrente += delta;
        return [String(m.numero), dt(m.data), esc(TIPOS_MOV[m.tipo]), delta > 0 ? `+${num(delta)}` : delta < 0 ? `−${num(-delta)}` : `${num(m.quantidade)} (${esc(cod(m.de))} → ${esc(cod(m.para))})`, num(corrente), esc(m.origem.documento ?? ""), esc(m.motivo)];
      })
      .reverse();
    const html =
      cabecalho(`${p.codigo} · ${p.descricao}`, `Unidade: ${p.unidade} · mínimo ${num(p.estoqueMinimo)}${p.pesoKg ? ` · ${num(p.pesoKg)} kg cada` : ""}`, [["/", "Início"], ["/gestao/estoques", "Estoques"]]) +
      faixaDemo() +
      `<div class="filtros">${p.ativo ? selo("Ativo", "ok") : selo("Inativo")}${p.perigoso ? selo(`Produto perigoso · ONU ${p.perigoso.onu} · classe ${p.perigoso.classe}`, "critico") : ""}${p.perigoso ? `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#/ferramentas/checklists/produtos-perigosos">Checklist de produtos perigosos</a>` : ""}</div>
      <div class="grade g2" style="margin-bottom:16px"><section class="cartao"><h2>${ic("MapPin")} Onde está</h2>${tabela(["Endereço", "Saldo", "Disponível"], porEnd.map((x) => [`<a href="#/gestao/armazenagem/endereco/${x.e.id}">${esc(x.e.codigo)}</a>`, num(x.q), num(disponivel(base, p.id, x.e.id, mapa))]), "Sem saldo em nenhum endereço.")}<p><b>Total: ${num(saldoProduto(base, p.id, mapa))} ${esc(p.unidade)}</b></p></section>
      <section class="cartao"><h2>${ic("Calculator")} Aplicar na prática</h2><ul class="lista"><li>${ic("Calculator")}<a href="#/ferramentas/calculadoras/ponto-de-pedido">Calcular o ponto de pedido</a></li><li>${ic("Calculator")}<a href="#/ferramentas/calculadoras/estoque-de-seguranca">Calcular o estoque de segurança</a></li>${p.pesoKg ? `<li>${ic("Calculator")}<a href="#/ferramentas/calculadoras/carga-por-posicao">Conferir o peso por posição</a></li>` : ""}</ul></section></div>
      <section class="cartao"><h2>${ic("History")} Histórico (kardex)</h2>${tabela(["Nº", "Data", "Tipo", "Movimento", "Saldo após", "Documento", "Motivo"], kardex, "Sem movimentações.")}</section>`;
    return { html, titulo: p.codigo };
  }

  const TIPOS_MOV: Record<TipoMovimento, string> = { entrada: "Entrada", saida: "Saída", transferencia: "Transferência", "ajuste-mais": "Ajuste para mais", "ajuste-menos": "Ajuste para menos" };
  function telaMovimentacoes(params: URLSearchParams) {
    const tipo = (params.get("tipo") as TipoMovimento) || "entrada";
    const form = n.pode("gestao:registrar")
      ? `<form data-gform="movimento" novalidate>
      ${campo("tipo", "Tipo", selecao("tipo", (Object.keys(TIPOS_MOV) as TipoMovimento[]).map((t) => opt(t, TIPOS_MOV[t], tipo)).join("")))}
      ${campo("produtoId", "Produto", selecao("produtoId", optsProdutos(params.get("produto") ?? undefined)))}
      ${campo("quantidade", "Quantidade", entrada("quantidade", 'inputmode="decimal"'))}
      <div class="grade g2" id="mov-enderecos">${tipo === "saida" || tipo === "transferencia" || tipo === "ajuste-menos" ? campo("de", "Sai de (endereço)", selecao("de", optsEnderecos())) : ""}${tipo === "entrada" || tipo === "transferencia" || tipo === "ajuste-mais" ? campo("para", "Vai para (endereço)", selecao("para", optsEnderecos())) : ""}</div>
      ${campo("motivo", tipo.startsWith("ajuste") ? "Motivo do ajuste (obrigatório)" : "Observação (opcional)", entrada("motivo", 'maxlength="200"'), tipo.startsWith("ajuste") ? "Ajustes exigem perfil com permissão de aprovar." : "Entradas de fornecedor devem passar pelo Recebimento, com conferência.")}
      ${erroForm}${botaoEnviar("Registrar")}</form>`
      : `<p class="suave">Seu perfil não registra movimentações.</p>`;
    const ultimos = [...base.movimentos].reverse().slice(0, 60).map((m) => [String(m.numero), dt(m.data), esc(TIPOS_MOV[m.tipo]), `<a href="#/gestao/estoques/produto/${m.produtoId}">${esc(nomeProduto(base, m.produtoId))}</a>`, num(m.quantidade), esc(cod(m.de)), esc(cod(m.para)), esc(m.origem.documento ?? m.motivo)]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("ArrowLeftRight")} Nova movimentação</h2>${form}</section><section class="cartao"><h2>${ic("History")} Últimas movimentações</h2>${tabela(["Nº", "Data", "Tipo", "Produto", "Qtd.", "De", "Para", "Documento/obs."], ultimos, "Nenhuma movimentação.")}<p><a href="#/relatorios/operacionais?r=movimentacoes">Relatório completo com filtro por período</a></p></section></div>`;
  }

  // ---------------------------------------------------------------- ARMAZENAGEM
  function paginaArmazenagem(sub: string) {
    if (vazioBase()) return { html: inicioVazio("Armazenagem") };
    const [s1, s2] = sub.split("/");
    const topo = (t: string, st: string) => cabecalho(t, st, [["/", "Início"], ["/gestao/armazenagem", "Armazenagem"]]) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/armazenagem", a, [["", "Mapa de endereços"], ["inventario", "Inventário"]]);
    if (s1 === "endereco" && s2) return fichaEndereco(s2);
    if (s1 === "inventario") return { html: topo("Inventário", "Contagem cega por endereço: quem conta não vê o saldo do sistema.") + tabs("inventario") + telaInventario(s2) };
    const mapa = saldos(base);
    const ocup = ocupacao(base, mapa);
    const ruas = [...new Set(base.enderecos.map((e) => e.rua))];
    const grade = ruas
      .map((r) => {
        const ends = base.enderecos.filter((e) => e.rua === r);
        return `<div class="rua"><h3>Rua ${esc(r)}</h3><div class="mapa-ends">${ends
          .map((e) => {
            const cont = conteudoEndereco(base, e.id, mapa);
            const cls = !e.ativo ? "inativo" : cont.length ? "ocupado" : "livre";
            const titulo = `${e.codigo}: ${!e.ativo ? "inativo" : cont.length ? cont.map((c) => `${produtoPorId(base, c.produtoId)?.codigo ?? "?"} ${formatarNumero(c.quantidade)}`).join(", ") : "livre"}`;
            return `<a class="end ${cls}" href="#/gestao/armazenagem/endereco/${e.id}" title="${esc(titulo)}" aria-label="${esc(titulo)}"><b>${esc(`${e.predio}-${e.nivel}-${e.posicao}`)}</b><small>${cont.length ? `${cont.length} item(ns)` : e.ativo ? "livre" : "inativo"}</small></a>`;
          })
          .join("")}</div></div>`;
      })
      .join("");
    const form = n.pode("gestao:registrar")
      ? `<form data-gform="endereco" novalidate><div class="grade g4 g4-fixa">${campo("rua", "Rua", entrada("rua", 'maxlength="4" placeholder="A"'))}${campo("predio", "Prédio", entrada("predio", 'maxlength="4" placeholder="01"'))}${campo("nivel", "Nível", entrada("nivel", 'maxlength="4" placeholder="01"'))}${campo("posicao", "Posição", entrada("posicao", 'maxlength="4" placeholder="01"'))}</div>${erroForm}${botaoEnviar("Criar endereço", "Plus")}</form>`
      : "";
    return {
      html:
        topo("Armazenagem", "Endereços no formato rua-prédio-nível-posição (material M1) e ocupação calculada pelos saldos.") +
        tabs("") +
        `<div class="grade g2" style="margin-bottom:16px"><section class="cartao indicador" style="--faixa:var(--destaque)"><div class="rotulo">${ic("Warehouse")} Ocupação por posições</div><div class="valor">${formatarNumero(ocup.percentual, 1)}%</div><div class="suave pequeno">${ocup.ocupados} de ${ocup.total} endereços ativos com produto · <a href="#/ferramentas/indicadores/ocupacao-de-armazenagem">ficha do indicador</a></div></section>
        <section class="cartao"><h2>${ic("Plus")} Novo endereço</h2>${form || `<p class="suave">Seu perfil não cadastra.</p>`}</section></div>
        <section class="cartao"><h2>${ic("Map")} Mapa</h2><p class="pequeno"><span class="end-leg ocupado"></span> ocupado <span class="end-leg livre"></span> livre <span class="end-leg inativo"></span> inativo</p>${grade || vazio("Map", "Nenhum endereço ainda.")}</section>`,
    };
  }

  function fichaEndereco(id: string) {
    const e = enderecoPorId(base, id);
    if (!e) return { html: cabecalho("Endereço não encontrado", "", [["/gestao/armazenagem", "Armazenagem"]]) };
    const cont = conteudoEndereco(base, e.id);
    const podeReg = n.pode("gestao:registrar");
    const linhas = cont.map((c) => {
      const p = produtoPorId(base, c.produtoId);
      return [`<a href="#/gestao/estoques/produto/${c.produtoId}">${esc(nomeProduto(base, c.produtoId))}</a>`, `${num(c.quantidade)} ${esc(p?.unidade ?? "")}`, num(disponivel(base, c.produtoId, e.id)), p?.pesoKg ? `${num(c.quantidade * p.pesoKg, 1)} kg` : "—"];
    });
    const formTransf =
      podeReg && cont.length && e.ativo
        ? `<form data-gform="movimento" data-voltar="/gestao/armazenagem/endereco/${e.id}" novalidate><input type="hidden" name="tipo" value="transferencia" /><input type="hidden" name="de" value="${e.id}" />
      ${campo("produtoId", "Produto", selecao("produtoId", opt("", "Escolha…") + cont.map((c) => opt(c.produtoId, nomeProduto(base, c.produtoId))).join("")))}
      ${campo("quantidade", "Quantidade", entrada("quantidade", 'inputmode="decimal"'))}
      ${campo("para", "Para o endereço", selecao("para", optsEnderecos()))}${erroForm}${botaoEnviar("Transferir", "ArrowRightLeft")}</form>`
        : `<p class="suave">${cont.length ? "Seu perfil não registra transferências." : "Endereço vazio."}</p>`;
    return {
      html:
        cabecalho(`Endereço ${e.codigo}`, `Rua ${e.rua}, prédio ${e.predio}, nível ${e.nivel}, posição ${e.posicao}.`, [["/", "Início"], ["/gestao/armazenagem", "Armazenagem"]], podeReg ? `<button class="botao secundario" data-acao="g-alternar-endereco" data-id="${e.id}">${e.ativo ? "Inativar endereço" : "Reativar endereço"}</button>` : "") +
        faixaDemo() +
        `<div class="calc-layout"><section class="cartao"><h2>${ic("Package")} Conteúdo</h2>${tabela(["Produto", "Saldo", "Disponível", "Peso estimado"], linhas, "Endereço vazio.")}<p class="suave pequeno">Para saber se o palete cabe na posição, use a calculadora <a href="#/ferramentas/calculadoras/carga-por-posicao">Carga por posição</a>.</p></section><section class="cartao"><h2>${ic("ArrowRightLeft")} Transferir</h2>${formTransf}</section></div>`,
      titulo: e.codigo,
    };
  }

  function telaInventario(id?: string) {
    const aberto = base.inventarios.find((i) => i.situacao === "aberto");
    const inv = id ? base.inventarios.find((i) => i.id === id) : undefined;
    if (inv) return fichaInventario(inv.id);
    const podeReg = n.pode("gestao:registrar");
    const novo =
      podeReg && !aberto
        ? `<form data-gform="inventario" novalidate><p>Escolha os endereços a contar (inventário rotativo):</p><div class="lista-marcar">${endAtivos()
            .map((e) => `<label class="opcao-q"><input type="checkbox" name="end" value="${e.id}" /><span>${esc(e.codigo)} <small class="suave">${conteudoEndereco(base, e.id).length} item(ns)</small></span></label>`)
            .join("")}</div>${erroForm}${botaoEnviar("Abrir inventário", "ClipboardList")}</form>`
        : aberto
          ? `<p>Há um inventário aberto: <a href="#/gestao/armazenagem/inventario/${aberto.id}">${esc(aberto.numero)}</a>.</p>`
          : `<p class="suave">Seu perfil não abre inventários.</p>`;
    const linhas = base.inventarios.map((i) => {
      const a = acuracidadeInventario(i.linhas);
      return [`<a href="#/gestao/armazenagem/inventario/${i.id}">${esc(i.numero)}</a>`, dt(i.data), String(i.enderecoIds.length), seloSit(i.situacao === "aberto" ? "aberto" : "concluido"), i.situacao === "concluido" ? `${formatarNumero(a.percentual, 2)}%` : "—"];
    });
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("ClipboardList")} Novo inventário</h2>${novo}</section><section class="cartao"><h2>${ic("History")} Inventários</h2>${tabela(["Nº", "Aberto em", "Endereços", "Situação", "Acuracidade"], linhas, "Nenhum inventário ainda.")}<p class="suave pequeno">Acuracidade = itens com saldo correto ÷ itens contados × 100 (<a href="#/ferramentas/indicadores/acuracidade">ficha do indicador</a>).</p></section></div>`;
  }

  function fichaInventario(id: string) {
    const inv = base.inventarios.find((i) => i.id === id)!;
    const a = acuracidadeInventario(inv.linhas);
    const aberto = inv.situacao === "aberto";
    const podeReg = n.pode("gestao:registrar");
    const linhas = inv.linhas.map((l, i) => {
      const p = produtoPorId(base, l.produtoId);
      const contado = aberto && podeReg ? `<input class="entrada-tabela" name="c${i}" inputmode="decimal" aria-label="Contagem de ${esc(p?.codigo ?? "")} em ${esc(cod(l.enderecoId))}" value="${l.contado !== undefined ? esc(String(l.contado).replace(".", ",")) : ""}" />` : num(l.contado);
      const sistema = aberto ? `<span class="suave">oculto</span>` : num(l.sistema);
      const sit = aberto ? "" : l.contado === l.sistema ? selo("Correto", "ok") : selo(`Diferença ${num((l.contado ?? 0) - l.sistema)}`, "critico");
      return [esc(cod(l.enderecoId)), esc(nomeProduto(base, l.produtoId)), contado, sistema, sit];
    });
    return `<section class="cartao"><div class="topo-card"><h2>${ic("ClipboardList")} ${esc(inv.numero)}</h2>${seloSit(aberto ? "aberto" : "concluido")}</div>
      <p class="suave">Aberto em ${dt(inv.data)} por ${esc(inv.usuario)}${inv.concluidoEm ? ` · concluído em ${dt(inv.concluidoEm)}${inv.aprovadoPor ? ` · ajustes aprovados por ${esc(inv.aprovadoPor)}` : ""}` : ""}.</p>
      <form data-gform="contagem-inventario" data-id="${inv.id}" novalidate>${tabela(["Endereço", "Produto", "Contado", "Sistema", "Resultado"], linhas, "Os endereços escolhidos estavam vazios.")}${erroForm}
      ${aberto && podeReg ? `<div class="acoes">${botaoEnviar("Salvar contagem", "Save")}<button class="botao secundario" type="button" data-acao="g-concluir-inventario" data-id="${inv.id}">${ic("CircleCheck")} Concluir e ajustar</button></div><p class="suave pequeno">Ao concluir, cada diferença vira um ajuste no estoque, com o número do inventário no motivo. Ajustes exigem perfil com permissão de aprovar.</p>` : ""}</form>
      ${!aberto ? `<div class="aviso ${a.percentual === 100 ? "ok" : "atencao"}" style="margin-top:12px">${ic("Gauge")}<span>Acuracidade: <b>${formatarNumero(a.percentual, 2)}%</b> (${a.corretos} de ${a.contados} itens corretos).</span></div>` : ""}
      <p style="margin-top:12px"><a href="#/ferramentas/modelos/inventario?id=${inv.id}">${ic("Printer")} Ficha de inventário para impressão</a></p></section>`;
  }

  // ---------------------------------------------------------------- COMPRAS
  function linhasItens(itens: ItemQtd[] = [{ produtoId: "", quantidade: 0 }]) {
    return `<div class="itens-form" data-itens>${itens.map((i) => linhaItem(i)).join("")}</div><button class="botao secundario pequeno" type="button" data-acao="g-add-item">${ic("Plus")} Adicionar item</button>`;
  }
  function linhaItem(i: ItemQtd = { produtoId: "", quantidade: 0 }) {
    return `<div class="linha-item" data-item><select name="produtoId" aria-label="Produto">${optsProdutos(i.produtoId)}</select><input name="quantidade" inputmode="decimal" aria-label="Quantidade" placeholder="Qtd." value="${i.quantidade ? esc(String(i.quantidade).replace(".", ",")) : ""}" /><button class="botao-icone" type="button" data-acao="g-del-item" aria-label="Remover item">${ic("X")}</button></div>`;
  }

  function paginaCompras(sub: string) {
    if (vazioBase()) return { html: inicioVazio("Compras") };
    const [s1, s2] = sub.split("/");
    const topo = (t: string, st: string, acoes = "") => cabecalho(t, st, [["/", "Início"], ["/gestao/compras", "Compras"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/compras", a, [["", "Pedidos de compra"], ["fornecedores", "Fornecedores"]]);
    const podeReg = n.pode("gestao:registrar");
    if (s1 === "fornecedores") {
      const linhas = base.fornecedores.map((f) => [esc(f.nome), esc(f.cnpj ?? "—"), esc(f.contato ?? "—"), String(base.pedidosCompra.filter((p) => p.fornecedorId === f.id).length)]);
      return {
        html:
          topo("Fornecedores", "Quem emite as notas que chegam no recebimento.") +
          tabs("fornecedores") +
          `<div class="calc-layout"><section class="cartao"><h2>${ic("Plus")} Novo fornecedor</h2>${
            podeReg ? `<form data-gform="fornecedor" novalidate>${campo("nome", "Nome", entrada("nome", 'maxlength="80"'))}${campo("cnpj", "CNPJ (opcional)", entrada("cnpj", 'inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00"'), "Validado pelos dígitos verificadores.")}${campo("contato", "Contato (opcional)", entrada("contato", 'maxlength="80"'))}${erroForm}${botaoEnviar("Cadastrar fornecedor")}</form>` : `<p class="suave">Seu perfil não cadastra.</p>`
          }</section><section class="cartao"><h2>${ic("Building2")} Fornecedores</h2>${tabela(["Nome", "CNPJ", "Contato", "Pedidos"], linhas, "Nenhum fornecedor.")}</section></div>`,
      };
    }
    if (s1 === "novo")
      return {
        html:
          topo("Novo pedido de compra", "O pedido é o que a empresa combinou com o fornecedor; no recebimento ele é comparado com a nota.") +
          (podeReg
            ? base.fornecedores.length
              ? `<section class="cartao" style="max-width:760px"><form data-gform="pedido-compra" novalidate>${campo("fornecedorId", "Fornecedor", selecao("fornecedorId", optsFornecedores()))}${campo("previsao", "Previsão de entrega (opcional)", `<input id="g-previsao" name="previsao" type="date" />`)}<h3>Itens</h3>${linhasItens()}${erroForm}<div class="acoes" style="margin-top:12px">${botaoEnviar("Criar pedido")}</div></form></section>`
              : `<p>Cadastre antes um <a href="#/gestao/compras/fornecedores">fornecedor</a>.</p>`
            : ""),
      };
    if (s1 === "pedido" && s2) {
      const pc = base.pedidosCompra.find((x) => x.id === s2);
      if (!pc) return { html: topo("Pedido não encontrado", "") };
      const linhas = pc.itens.map((i) => {
        const rec = pc.recebido[i.produtoId] ?? 0;
        return [esc(nomeProduto(base, i.produtoId)), num(i.quantidade), num(rec), num(Math.max(0, i.quantidade - rec)), rec >= i.quantidade ? selo("Completo", "ok") : rec > 0 ? selo("Parcial", "atencao") : selo("Pendente")];
      });
      const recs = base.recebimentos.filter((r) => r.pedidoId === pc.id).map((r) => [`<a href="#/gestao/recebimento/${r.id}">${esc(r.numero)}</a>`, `NF ${esc(r.nf.numero)}`, dt(r.data), seloSit(r.situacao)]);
      return {
        html:
          topo(`Pedido ${pc.numero}`, `${nomeForn(pc.fornecedorId)} · criado em ${dt(pc.data)}${pc.previsao ? ` · previsão ${pc.previsao.split("-").reverse().join("/")}` : ""}`, n.pode("gestao:aprovar") && pc.situacao === "aberto" ? `<button class="botao perigo" data-acao="g-cancelar-compra" data-id="${pc.id}">Cancelar pedido</button>` : "") +
          `<div class="filtros">${seloSit(pc.situacao)}</div><div class="grade g2"><section class="cartao"><h2>${ic("ShoppingCart")} Itens</h2>${tabela(["Produto", "Pedido", "Recebido", "Saldo em aberto", ""], linhas)}${podeReg && (pc.situacao === "aberto" || pc.situacao === "parcial") ? `<a class="botao" href="#/gestao/recebimento/novo?pedido=${pc.id}">${ic("PackageCheck")} Receber este pedido</a>` : ""}</section><section class="cartao"><h2>${ic("PackageCheck")} Recebimentos</h2>${tabela(["Nº", "Nota", "Chegada", "Situação"], recs, "Nenhum recebimento ainda.")}</section></div>`,
        titulo: pc.numero,
      };
    }
    const linhas = base.pedidosCompra.map((pc) => [`<a href="#/gestao/compras/pedido/${pc.id}"><b>${esc(pc.numero)}</b></a>`, esc(nomeForn(pc.fornecedorId)), dt(pc.data), pc.previsao ? esc(pc.previsao.split("-").reverse().join("/")) : "—", String(pc.itens.length), seloSit(pc.situacao)]);
    return {
      html: topo("Compras", "Pedidos de compra e o que já foi recebido de cada um.", podeReg ? `<a class="botao" href="#/gestao/compras/novo">${ic("Plus")} Novo pedido</a>` : "") + tabs("") + `<section class="cartao">${tabela(["Pedido", "Fornecedor", "Data", "Previsão", "Itens", "Situação"], linhas, "Nenhum pedido de compra.")}</section>`,
    };
  }

  // ---------------------------------------------------------------- RECEBIMENTO
  function paginaRecebimento(sub: string, params: URLSearchParams) {
    if (vazioBase()) return { html: inicioVazio("Recebimento") };
    const topo = (t: string, st: string, acoes = "") => cabecalho(t, st, [["/", "Início"], ["/gestao/recebimento", "Recebimento"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/recebimento", a, [["", "Recebimentos"], ["ocorrencias", "Ocorrências"]]);
    const podeReg = n.pode("gestao:registrar");
    if (sub === "ocorrencias") return { html: topo("Ocorrências", "Faltas, sobras, avarias, divergências de documento, rupturas e atrasos.") + tabs("ocorrencias") + telaOcorrencias() };
    if (sub === "novo") {
      const pc = params.get("pedido") ? base.pedidosCompra.find((x) => x.id === params.get("pedido")) : undefined;
      const itens = pc ? pc.itens.map((i) => ({ produtoId: i.produtoId, quantidade: Math.max(0, i.quantidade - (pc.recebido[i.produtoId] ?? 0)) })).filter((i) => i.quantidade > 0) : undefined;
      const optsPc = opt("", "Sem pedido (não recomendado)") + base.pedidosCompra.filter((p) => p.situacao === "aberto" || p.situacao === "parcial").map((p) => opt(p.id, `${p.numero} · ${nomeForn(p.fornecedorId)}`, pc?.id)).join("");
      return {
        html:
          topo("Registrar chegada", "Etapa da portaria: lance a nota fiscal como está no documento. A contagem vem depois, às cegas.") +
          (podeReg
            ? `<section class="cartao" style="max-width:820px"><form data-gform="recebimento" novalidate>
            <div class="grade g2">${campo("pedidoId", "Pedido de compra", selecao("pedidoId", optsPc), "Escolha o pedido para puxar os itens e comparar nota × pedido.")}${campo("fornecedorId", "Fornecedor (emitente da nota)", selecao("fornecedorId", optsFornecedores(pc?.fornecedorId)))}</div>
            <div class="grade g2">${campo("nfNumero", "Número da nota fiscal", entrada("nfNumero", 'inputmode="numeric" maxlength="15"'))}${campo("enderecoId", "Guardar em", selecao("enderecoId", optsEnderecos()))}</div>
            ${campo("nfChave", "Chave de acesso da NF-e (opcional)", entrada("nfChave", 'inputmode="numeric" maxlength="54" placeholder="44 números"'), "Validamos o dígito verificador. A consulta da nota na Sefaz depende de serviço externo, ainda não configurado.")}
            <h3>Itens da nota (como estão no documento)</h3>${linhasItens(itens)}${erroForm}<div class="acoes" style="margin-top:12px">${botaoEnviar("Registrar chegada")}<a class="botao secundario" href="#/ferramentas/checklists/recebimento">${ic("ListChecks")} Checklist de recebimento</a></div></form></section>`
            : ""),
      };
    }
    if (sub) return fichaRecebimento(sub);
    const linhas = base.recebimentos.map((r) => [`<a href="#/gestao/recebimento/${r.id}"><b>${esc(r.numero)}</b></a>`, dt(r.data), esc(nomeForn(r.fornecedorId)), `NF ${esc(r.nf.numero)}`, esc(base.pedidosCompra.find((p) => p.id === r.pedidoId)?.numero ?? "—"), seloSit(r.situacao), r.divergencias ? (r.divergencias.length ? selo(`${r.divergencias.length} divergência(s)`, "atencao") : selo("Sem divergência", "ok")) : "—"]);
    return {
      html:
        topo("Recebimento", "Chegada → conferência cega → divergências → entrada no estoque. Regra de ouro: só entra o que foi conferido.", podeReg ? `<a class="botao" href="#/gestao/recebimento/novo">${ic("Plus")} Registrar chegada</a>` : "") +
        tabs("") +
        `<section class="cartao">${tabela(["Nº", "Chegada", "Fornecedor", "Nota", "Pedido", "Situação", "Conferência"], linhas, "Nenhum recebimento.")}</section>`,
    };
  }

  const NOME_DIV: Record<string, string> = { falta: "Falta", sobra: "Sobra", avaria: "Avaria", "fora-da-nf": "Item fora da nota", "nf-x-pedido": "Nota diferente do pedido" };
  function fichaRecebimento(id: string) {
    const r = base.recebimentos.find((x) => x.id === id);
    if (!r) return { html: cabecalho("Recebimento não encontrado", "", [["/gestao/recebimento", "Recebimento"]]) };
    const podeReg = n.pode("gestao:registrar");
    const pc = base.pedidosCompra.find((p) => p.id === r.pedidoId);
    let corpo = "";
    if (r.situacao === "aguardando-conferencia") {
      corpo = podeReg
        ? `<section class="cartao"><h2>${ic("ScanLine")} Conferência cega</h2><p>Conte cada item e anote também os avariados. <b>A quantidade da nota fica oculta</b> para não influenciar a contagem.</p>
        <form data-gform="conferencia" data-id="${r.id}" novalidate>${tabela(
          ["Produto", "Contado", "Avariados"],
          r.itensNF.map((i, k) => [esc(nomeProduto(base, i.produtoId)), `<input class="entrada-tabela" name="c${k}" inputmode="decimal" aria-label="Contado de ${esc(produtoPorId(base, i.produtoId)?.codigo ?? "")}" />`, `<input class="entrada-tabela" name="a${k}" inputmode="decimal" value="0" aria-label="Avariados de ${esc(produtoPorId(base, i.produtoId)?.codigo ?? "")}" />`]),
        )}${erroForm}<div class="acoes">${botaoEnviar("Registrar contagem", "ClipboardCheck")}<a class="botao secundario" href="#/ferramentas/modelos/ficha-conferencia?id=${r.id}">${ic("Printer")} Ficha em papel</a></div></form></section>`
        : `<section class="cartao"><p>Aguardando conferência.</p></section>`;
    } else {
      const div = r.divergencias ?? [];
      const comp = r.itensNF.map((i) => {
        const c = r.contagem?.find((x) => x.produtoId === i.produtoId);
        const pi = pc?.itens.find((x) => x.produtoId === i.produtoId);
        return [esc(nomeProduto(base, i.produtoId)), pi ? num(pi.quantidade) : "—", num(i.quantidade), num(c?.contado), num(c?.avariado), num((c?.contado ?? 0) - (c?.avariado ?? 0))];
      });
      corpo = `<section class="cartao" style="margin-bottom:16px"><h2>${ic("Scale")} Pedido × nota × contagem</h2>${tabela(["Produto", "Pedido", "Nota", "Contado", "Avariados", "Entra no estoque"], comp)}</section>
        <section class="cartao"><h2>${ic(div.length ? "TriangleAlert" : "CircleCheck")} Divergências</h2>${
          div.length ? tabela(["Tipo", "Produto", "Esperado", "Encontrado", "Diferença"], div.map((d) => [selo(NOME_DIV[d.tipo] ?? d.tipo, d.tipo === "avaria" || d.tipo === "falta" ? "critico" : "atencao"), esc(nomeProduto(base, d.produtoId)), num(d.esperado), num(d.encontrado), num(d.quantidade)])) + `<p class="suave pequeno">O que fazer (material M1): registrar, fotografar, avisar o líder e anotar no documento. Nunca mudar o número para bater com a nota.</p>` : `<p>Nenhuma divergência: contagem igual à nota${pc ? " e nota igual ao pedido" : ""}.</p>`
        }
        ${r.situacao === "conferido" && podeReg ? `<div class="acoes">${div.length && !n.pode("gestao:aprovar") ? `<p class="aviso atencao">${ic("Lock")}<span>Há divergências: um gestor precisa aprovar a conclusão.</span></p>` : `<button class="botao" data-acao="g-concluir-recebimento" data-id="${r.id}">${ic("PackageCheck")} ${div.length ? "Aprovar e dar entrada" : "Dar entrada no estoque"}</button>`}</div>` : ""}
        ${r.situacao === "concluido" ? `<div class="aviso ok" style="margin-top:12px">${ic("CircleCheck")}<span>Concluído em ${dt(r.concluidoEm)}${r.aprovadoPor ? `, divergências aprovadas por ${esc(r.aprovadoPor)}` : ""}. Entrada em ${esc(cod(r.enderecoId))}.</span></div>` : ""}</section>`;
    }
    return {
      html:
        cabecalho(`Recebimento ${r.numero}`, `${nomeForn(r.fornecedorId)} · NF ${r.nf.numero}${r.nf.chave ? ` · chave ${r.nf.chave.replace(/(\d{4})/g, "$1 ").trim()}` : ""} · chegada ${dt(r.data)}`, [["/", "Início"], ["/gestao/recebimento", "Recebimento"]]) +
        faixaDemo() +
        `<div class="filtros" style="align-items:center">${seloSit(r.situacao)}${pc ? `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#/gestao/compras/pedido/${pc.id}">Pedido ${esc(pc.numero)}</a>` : selo("Sem pedido", "atencao")}<span class="selo">Guardar em ${esc(cod(r.enderecoId))}</span>${r.situacao !== "aguardando-conferencia" ? `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#/ferramentas/modelos/ficha-conferencia?id=${r.id}">${ic("Printer")} Ficha de conferência</a>` : ""}</div>${corpo}`,
      titulo: r.numero,
    };
  }

  const TIPOS_OCO: Record<TipoOcorrencia, string> = { avaria: "Avaria", falta: "Falta", sobra: "Sobra", "divergencia-documental": "Divergência de documento", ruptura: "Ruptura", atraso: "Atraso", extravio: "Extravio", recusa: "Recusa", devolucao: "Devolução", outro: "Outro" };
  function telaOcorrencias() {
    const podeReg = n.pode("gestao:registrar");
    const linhas = base.ocorrencias.map((o) => [
      esc(o.numero),
      dt(o.data),
      selo(TIPOS_OCO[o.tipo], o.tipo === "outro" ? "" : "atencao"),
      esc(o.descricao) + (o.resolucao ? `<div class="suave pequeno">Solução: ${esc(o.resolucao)}</div>` : ""),
      seloSit(o.situacao),
      o.situacao === "aberta" && podeReg ? `<form data-gform="resolver" data-id="${o.id}" class="form-linha" novalidate><input name="resolucao" maxlength="300" placeholder="Como foi resolvida?" aria-label="Solução de ${esc(o.numero)}" /><button class="botao secundario pequeno" type="submit">Resolver</button></form>` : "",
    ]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("Plus")} Nova ocorrência</h2>${
      podeReg ? `<form data-gform="ocorrencia" novalidate>${campo("tipo", "Tipo", selecao("tipo", (Object.keys(TIPOS_OCO) as TipoOcorrencia[]).map((t) => opt(t, TIPOS_OCO[t], "outro")).join("")))}${campo("produtoId", "Produto (opcional)", selecao("produtoId", opt("", "Nenhum") + base.produtos.map((p) => opt(p.id, `${p.codigo} · ${p.descricao}`)).join("")))}${campo("descricao", "O que aconteceu", `<textarea id="g-descricao" name="descricao" maxlength="300" rows="3"></textarea>`)}${erroForm}${botaoEnviar("Registrar ocorrência")}</form>` : `<p class="suave">Seu perfil não registra.</p>`
    }<p class="suave pequeno">Divergências do recebimento, rupturas na separação e atrasos de saída são registrados automaticamente.</p></section><section class="cartao"><h2>${ic("CircleAlert")} Ocorrências</h2>${tabela(["Nº", "Data", "Tipo", "Descrição", "Situação", ""], linhas, "Nenhuma ocorrência.")}</section></div>`;
  }

  // ---------------------------------------------------------------- EXPEDIÇÃO
  function paginaExpedicao(sub: string) {
    if (vazioBase()) return { html: inicioVazio("Expedição") };
    const [s1, s2] = sub.split("/");
    const topo = (t: string, st: string, acoes = "") => cabecalho(t, st, [["/", "Início"], ["/gestao/expedicao", "Expedição"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/expedicao", a, [["", "Pedidos"], ["romaneios", "Romaneios"], ["ocorrencias", "Ocorrências"]]);
    const podeReg = n.pode("gestao:registrar");
    if (s1 === "ocorrencias") return { html: topo("Ocorrências", "Faltas, sobras, avarias, divergências de documento, rupturas e atrasos.") + tabs("ocorrencias") + telaOcorrencias() };
    if (s1 === "novo") {
      const amanha = new Date(Date.now() + 86_400_000);
      return {
        html:
          topo("Novo pedido de saída", "O prazo é a hora limite de saída: o corte do caminhão ou a janela do barco.") +
          (podeReg ? `<section class="cartao" style="max-width:760px"><form data-gform="pedido-saida" novalidate>${campo("cliente", "Cliente ou destino", entrada("cliente", 'maxlength="80"'))}${campo("prazo", "Prazo de saída", `<input id="g-prazo" name="prazo" type="datetime-local" value="${dataLocal(amanha)}T16:00" />`)}<h3>Itens</h3>${linhasItens()}${erroForm}<div class="acoes" style="margin-top:12px">${botaoEnviar("Criar pedido")}</div></form></section>` : ""),
      };
    }
    if (s1 === "romaneios") {
      if (s2) return fichaRomaneio(s2);
      const conferidos = base.pedidosSaida.filter((p) => p.situacao === "conferido");
      const form =
        podeReg && conferidos.length
          ? `<form data-gform="romaneio" novalidate><p>Pedidos conferidos para esta carga:</p><div class="lista-marcar">${conferidos.map((p) => `<label class="opcao-q"><input type="checkbox" name="pedido" value="${p.id}" checked /><span>${esc(p.numero)} · ${esc(p.cliente)} <small class="suave">${p.volumes ?? "?"} vol. · prazo ${prazoTxt(p.prazo)}</small></span></label>`).join("")}</div>
          <div class="grade g2">${campo("transportadora", "Transportadora", entrada("transportadora", 'maxlength="80"'))}${campo("placa", "Placa", entrada("placa", 'maxlength="8" placeholder="ABC1D23" style="text-transform:uppercase"'))}</div><div class="grade g2">${campo("motorista", "Motorista", entrada("motorista", 'maxlength="80"'))}${campo("lacre", "Número do lacre", entrada("lacre", 'maxlength="30"'))}</div>${erroForm}${botaoEnviar("Emitir romaneio e liberar", "Truck")}</form>`
          : `<p class="suave">${podeReg ? "Nenhum pedido conferido aguardando carregamento." : "Seu perfil não emite romaneios."}</p>`;
      const linhas = base.romaneios.map((r) => [`<a href="#/gestao/expedicao/romaneios/${r.id}"><b>${esc(r.numero)}</b></a>`, dt(r.data), esc(r.transportadora), esc(r.placa), esc(r.lacre ?? "—"), String(r.pedidos.length)]);
      return { html: topo("Romaneios", "O romaneio lista tudo o que vai no caminhão: pedidos, volumes, peso e lacre. Ao emitir, o estoque dá saída.") + tabs("romaneios") + `<div class="calc-layout"><section class="cartao"><h2>${ic("Truck")} Nova carga</h2>${form}</section><section class="cartao"><h2>${ic("FileText")} Emitidos</h2>${tabela(["Nº", "Data", "Transportadora", "Placa", "Lacre", "Pedidos"], linhas, "Nenhum romaneio.")}</section></div>` };
    }
    if (s1) return fichaPedido(s1);
    const ordem = ["aberto", "separado", "conferido", "expedido", "cancelado"];
    const linhas = [...base.pedidosSaida]
      .sort((a, b) => ordem.indexOf(a.situacao) - ordem.indexOf(b.situacao) || a.prazo.localeCompare(b.prazo))
      .map((p) => [`<a href="#/gestao/expedicao/${p.id}"><b>${esc(p.numero)}</b></a>`, esc(p.cliente), prazoTxt(p.prazo), String(p.itens.length), seloSit(p.situacao), p.situacao === "expedido" ? (noPrazo(p) ? selo("No prazo", "ok") : selo("Atrasado", "critico")) : p.ruptura ? selo("Ruptura", "critico") : ""]);
    return {
      html:
        topo("Expedição", "Pedido → separação → conferência → romaneio. Regra de ouro: erro que sai pela porta vira reclamação, devolução e custo.", podeReg ? `<a class="botao" href="#/gestao/expedicao/novo">${ic("Plus")} Novo pedido</a>` : "") +
        tabs("") +
        `<section class="cartao">${tabela(["Pedido", "Cliente", "Prazo", "Itens", "Situação", ""], linhas, "Nenhum pedido.")}</section>`,
    };
  }

  function fichaPedido(id: string) {
    const p = base.pedidosSaida.find((x) => x.id === id);
    if (!p) return { html: cabecalho("Pedido não encontrado", "", [["/gestao/expedicao", "Expedição"]]) };
    const podeReg = n.pode("gestao:registrar");
    const itens = tabela(["Produto", "Quantidade", "Disponível agora"], p.itens.map((i) => [esc(nomeProduto(base, i.produtoId)), num(i.quantidade), p.situacao === "aberto" ? num(disponivel(base, i.produtoId)) : "—"]));
    let passo = "";
    if (p.situacao === "aberto" && podeReg) passo = `<button class="botao" data-acao="g-separar" data-id="${p.id}">${ic("ListOrdered")} Gerar lista de separação</button>`;
    if (p.separacao && (p.situacao === "separado" || p.situacao === "conferido" || p.situacao === "expedido")) {
      const lista = [...p.separacao].sort((a, b) => cod(a.enderecoId).localeCompare(cod(b.enderecoId), "pt-BR", { numeric: true }));
      passo = `<section class="cartao" style="margin-top:16px"><h2>${ic("ListOrdered")} Lista de separação</h2><p class="suave pequeno">Na ordem do caminho (endereços em sequência).</p>${tabela(["Endereço", "Produto", "Pegar"], lista.map((l) => [`<b>${esc(cod(l.enderecoId))}</b>`, esc(nomeProduto(base, l.produtoId)), num(l.quantidade)]))}</section>`;
      if (p.situacao === "separado" && podeReg)
        passo += `<section class="cartao" style="margin-top:16px"><h2>${ic("ClipboardCheck")} Conferência</h2><p>Conte o que foi separado. Se não bater com o pedido, a liberação é bloqueada.</p><form data-gform="conferir-pedido" data-id="${p.id}" novalidate>${tabela(
          ["Produto", "Conferido"],
          p.itens.map((i, k) => [esc(nomeProduto(base, i.produtoId)), `<input class="entrada-tabela" name="c${k}" inputmode="decimal" aria-label="Conferido de ${esc(produtoPorId(base, i.produtoId)?.codigo ?? "")}" />`]),
        )}<div class="grade g2">${campo("volumes", "Volumes", entrada("volumes", 'inputmode="numeric"'))}${campo("pesoKg", "Peso total (opcional)", entrada("pesoKg", 'inputmode="decimal"'), "", "kg")}</div>${erroForm}${botaoEnviar("Confirmar conferência")}</form></section>`;
      if (p.situacao === "conferido") passo += `<p style="margin-top:12px"><a class="botao" href="#/gestao/expedicao/romaneios">${ic("Truck")} Montar carga (romaneio)</a></p>`;
    }
    const rom = base.romaneios.find((r) => r.id === p.romaneioId);
    return {
      html:
        cabecalho(`Pedido ${p.numero}`, `${p.cliente} · prazo de saída ${prazoTxt(p.prazo)}`, [["/", "Início"], ["/gestao/expedicao", "Expedição"]], n.pode("gestao:aprovar") && p.situacao !== "expedido" && p.situacao !== "cancelado" ? `<button class="botao perigo" data-acao="g-cancelar-saida" data-id="${p.id}">Cancelar pedido</button>` : "") +
        faixaDemo() +
        `<div class="filtros">${seloSit(p.situacao)}${p.ruptura ? selo("Teve ruptura na separação", "critico") : ""}${p.situacao === "expedido" ? (noPrazo(p) ? selo(`Saiu no prazo · ${dt(p.expedidoEm)}`, "ok") : selo(`Saiu atrasado · ${dt(p.expedidoEm)}`, "critico")) : ""}${rom ? `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#/gestao/expedicao/romaneios/${rom.id}">Romaneio ${esc(rom.numero)}</a>` : ""}</div>
        <section class="cartao"><h2>${ic("ShoppingBag")} Itens</h2>${itens}${p.situacao === "aberto" ? `<div style="margin-top:12px">${passo}</div>` : ""}</section>${p.situacao !== "aberto" ? passo : ""}`,
      titulo: p.numero,
    };
  }

  function fichaRomaneio(id: string) {
    const r = base.romaneios.find((x) => x.id === id);
    if (!r) return { html: cabecalho("Romaneio não encontrado", "", [["/gestao/expedicao/romaneios", "Romaneios"]]) };
    return { html: cabecalho(`Romaneio ${r.numero}`, `Emitido em ${dt(r.data)} por ${r.usuario}`, [["/", "Início"], ["/gestao/expedicao/romaneios", "Romaneios"]], `<button class="botao" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>`) + faixaDemo() + documentoRomaneio(r.id), titulo: r.numero };
  }

  // ---------------------------------------------------------------- DOCUMENTOS (modelos imprimíveis)
  const linhaAssin = (r: string) => `<div class="assinatura"><span></span><small>${esc(r)}</small></div>`;
  function cabecDoc(titulo: string, extra = "") {
    return `<header class="doc-cabec"><div><b>${esc(titulo)}</b>${base.demo ? `<small> · DEMONSTRAÇÃO (dados fictícios)</small>` : ""}</div><small>${extra}</small></header>`;
  }
  function documentoRomaneio(id: string) {
    const r = base.romaneios.find((x) => x.id === id)!;
    const peds = r.pedidos.map((pid) => base.pedidosSaida.find((p) => p.id === pid)).filter((p): p is NonNullable<typeof p> => !!p);
    const vol = peds.reduce((s, p) => s + (p.volumes ?? 0), 0);
    const peso = peds.reduce((s, p) => s + (p.pesoKg ?? 0), 0);
    return `<article class="documento cartao">${cabecDoc(`Romaneio de carga ${r.numero}`, dt(r.data))}
      <div class="grade g2 doc-campos"><p>Transportadora: <b>${esc(r.transportadora)}</b></p><p>Placa: <b>${esc(r.placa)}</b></p><p>Motorista: <b>${esc(r.motorista)}</b></p><p>Lacre: <b>${esc(r.lacre ?? "—")}</b></p></div>
      ${tabela(["Pedido", "Cliente", "Itens", "Volumes", "Peso (kg)"], peds.map((p) => [esc(p.numero), esc(p.cliente), p.itens.map((i) => `${num(i.quantidade)} × ${esc(produtoPorId(base, i.produtoId)?.codigo ?? "?")}`).join("<br>"), String(p.volumes ?? "—"), p.pesoKg ? num(p.pesoKg, 1) : "—"]))}
      <p><b>Total: ${vol} volume(s)${peso ? ` · ${num(peso, 1)} kg` : ""}</b></p><div class="assinaturas">${linhaAssin("Conferente")}${linhaAssin("Motorista")}</div></article>`;
  }
  function documentoFichaConferencia(id?: string) {
    const r = id ? base.recebimentos.find((x) => x.id === id) : undefined;
    const linhas = r ? r.itensNF.map((i) => [esc(nomeProduto(base, i.produtoId)), "", "", ""]) : Array.from({ length: 8 }, () => ["", "", "", ""]);
    return `<article class="documento cartao">${cabecDoc("Ficha de conferência de recebimento", r ? `${r.numero} · NF ${esc(r.nf.numero)}` : "")}
      <div class="grade g2 doc-campos"><p>Fornecedor: <b>${r ? esc(nomeForn(r.fornecedorId)) : "______________________"}</b></p><p>Nota fiscal: <b>${r ? esc(r.nf.numero) : "________"}</b></p><p>Data: ____/____/______ Hora: ____:____</p><p>Doca: ________</p></div>
      ${tabela(["Produto", "Quantidade contada", "Avariados", "Observação"], linhas)}<p class="pequeno">Conferência cega: não anote a quantidade da nota. Divergência: registrar, fotografar, avisar o líder e anotar aqui.</p>
      <div class="assinaturas">${linhaAssin("Conferente")}${linhaAssin("Motorista")}</div></article>`;
  }
  function documentoInventario(id?: string) {
    const inv = id ? base.inventarios.find((x) => x.id === id) : undefined;
    const linhas = inv ? inv.linhas.map((l) => [esc(cod(l.enderecoId)), esc(nomeProduto(base, l.produtoId)), ""]) : Array.from({ length: 10 }, () => ["", "", ""]);
    return `<article class="documento cartao">${cabecDoc("Ficha de inventário (contagem cega)", inv ? esc(inv.numero) : "")}<div class="grade g2 doc-campos"><p>Data: ____/____/______</p><p>Contador: ______________________</p></div>${tabela(["Endereço", "Produto", "Quantidade contada"], linhas)}<div class="assinaturas">${linhaAssin("Contador")}${linhaAssin("Responsável")}</div></article>`;
  }
  function documentoOcorrencia() {
    return `<article class="documento cartao">${cabecDoc("Registro de ocorrência")}<div class="doc-campos"><p>Data: ____/____/______ Hora: ____:____ Local/doca: ________</p><p>Tipo: ( ) falta ( ) sobra ( ) avaria ( ) troca ( ) documento ( ) atraso ( ) outro</p><p>Documento relacionado (NF, pedido, romaneio): ______________________</p><p>Produto e quantidade: ____________________________________________</p><p>O que aconteceu:</p><div class="linhas-escrita"></div><p>Fotos anexadas? ( ) sim ( ) não · Líder avisado? ( ) sim ( ) não</p><p>Solução:</p><div class="linhas-escrita"></div></div><div class="assinaturas">${linhaAssin("Quem registrou")}${linhaAssin("Líder")}</div></article>`;
  }
  function documentoPlanoAcao() {
    return `<article class="documento cartao">${cabecDoc("Plano de ação")}<div class="doc-campos"><p>Problema ou indicador fora da meta: ____________________________________________</p></div>${tabela(["Ação (o quê)", "Por quê", "Responsável", "Prazo", "Situação"], Array.from({ length: 6 }, () => ["", "", "", "", ""]))}<p class="pequeno">Acompanhe o indicador depois das ações para ver se o resultado melhorou.</p></article>`;
  }
  const MODELOS = [
    { id: "ficha-conferencia", titulo: "Ficha de conferência de recebimento", icone: "ClipboardCheck", uso: "Contagem cega na doca, assinada pelo conferente e pelo motorista (material M1).", gerar: (id?: string) => documentoFichaConferencia(id), fonte: () => base.recebimentos.map((r) => [r.id, `${r.numero} · NF ${r.nf.numero}`] as [string, string]) },
    { id: "inventario", titulo: "Ficha de inventário", icone: "ClipboardList", uso: "Contagem por endereço, sem mostrar o saldo do sistema.", gerar: (id?: string) => documentoInventario(id), fonte: () => base.inventarios.map((i) => [i.id, i.numero] as [string, string]) },
    { id: "ocorrencia", titulo: "Registro de ocorrência", icone: "CircleAlert", uso: "Falta, sobra, avaria, troca, documento ou atraso, com a solução.", gerar: () => documentoOcorrencia(), fonte: () => [] as [string, string][] },
    { id: "romaneio", titulo: "Romaneio de carga", icone: "Truck", uso: "Lista do que vai no caminhão, com volumes, peso e lacre (gerado a partir de uma carga emitida).", gerar: (id?: string) => (id && base.romaneios.some((r) => r.id === id) ? documentoRomaneio(id) : `<p class="suave">Escolha um romaneio emitido.</p>`), fonte: () => base.romaneios.map((r) => [r.id, r.numero] as [string, string]) },
    { id: "plano-acao", titulo: "Plano de ação", icone: "ListTodo", uso: "Ações, responsáveis e prazos para um indicador fora da meta.", gerar: () => documentoPlanoAcao(), fonte: () => [] as [string, string][] },
  ];
  function paginaModelos(sub: string, params: URLSearchParams) {
    const m = MODELOS.find((x) => x.id === sub);
    if (!m)
      return {
        html:
          cabecalho("Modelos de documentos", "Modelos para imprimir ou salvar em PDF, em branco ou preenchidos com os dados da operação.", [["/", "Início"]]) +
          `<div class="grade g3">${MODELOS.map((x) => `<a class="cartao card-calc" href="#/ferramentas/modelos/${x.id}"><div class="topo-card"><span class="selo destaque">${ic(x.icone)} Modelo</span></div><h2>${esc(x.titulo)}</h2><p class="suave">${esc(x.uso)}</p></a>`).join("")}</div>`,
      };
    const id = params.get("id") ?? undefined;
    const fontes = m.fonte();
    const escolha = fontes.length
      ? `<form data-gform="escolher-modelo" data-modelo="${m.id}" class="form-linha" novalidate><label for="g-id" class="sr">Preencher com</label><select id="g-id" name="id">${opt("", m.id === "romaneio" ? "Escolha o romaneio…" : "Em branco")}${fontes.map(([v, r]) => opt(v, r, id)).join("")}</select><button class="botao secundario pequeno" type="submit">Usar</button></form>`
      : "";
    return {
      html: cabecalho(m.titulo, m.uso, [["/", "Início"], ["/ferramentas/modelos", "Modelos"]], `<button class="botao" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>`) + (escolha ? `<div class="filtros">${escolha}</div>` : "") + m.gerar(id),
      titulo: m.titulo,
    };
  }

  // ---------------------------------------------------------------- CHECKLISTS
  function paginaChecklists(sub: string) {
    const m = checklistPorId(sub);
    if (!m) {
      const hist = base.checklists.slice(0, 20).map((c) => {
        const mod = checklistPorId(c.modelo);
        const total = mod?.itens.length ?? 0;
        return [esc(mod?.titulo ?? c.modelo), esc(c.referencia), dt(c.data), `${c.marcados.length}/${total}`, c.marcados.length === total ? selo("Completo", "ok") : selo("Com pendência", "atencao"), esc(c.usuario)];
      });
      return {
        html:
          cabecalho("Checklists", "Listas de verificação montadas a partir das lições dos materiais. Registre cada uso para ter histórico.", [["/", "Início"]]) +
          `<div class="grade g2" style="margin-bottom:16px">${CHECKLISTS.map((c) => `<a class="cartao card-calc" href="#/ferramentas/checklists/${c.id}"><div class="topo-card"><span class="selo destaque">${ic("ListChecks")} ${c.itens.length} itens</span><span class="selo">Material ${c.material}</span></div><h2>${esc(c.titulo)}</h2><p class="suave">${esc(c.uso)}</p></a>`).join("")}</div>
          <section class="cartao"><h2>${ic("History")} Últimos registros</h2>${tabela(["Checklist", "Referência", "Data", "Itens", "Resultado", "Por"], hist, "Nenhum checklist registrado.")}</section>`,
      };
    }
    const podeSalvar = n.pode("ferramentas:usar");
    return {
      html:
        cabecalho(m.titulo, `${m.uso} Baseado na lição do material ${m.material}.`, [["/", "Início"], ["/ferramentas/checklists", "Checklists"]], `<a class="botao secundario" href="#/aprendizagem/biblioteca/${m.licao}">${ic("BookOpen")} Ver a lição</a>`) +
        `<section class="cartao" style="max-width:820px"><form data-gform="checklist" data-modelo="${m.id}" novalidate>${campo("referencia", "Referência (nota, pedido, placa, turno…)", entrada("referencia", 'maxlength="60"'))}
        <div class="opcoes-q" style="margin-bottom:14px">${m.itens.map((t, i) => `<label class="opcao-q"><input type="checkbox" name="item" value="${i}" /><span>${esc(t)}</span></label>`).join("")}</div>
        ${campo("observacao", "Observação (opcional)", `<textarea id="g-observacao" name="observacao" maxlength="300" rows="2"></textarea>`)}<div id="progresso-check" class="suave pequeno" style="margin-bottom:10px">0 de ${m.itens.length} itens verificados</div>${erroForm}
        <div class="acoes">${podeSalvar ? botaoEnviar("Registrar checklist", "Save") : ""}<button class="botao secundario" type="button" data-acao="g-imprimir">${ic("Printer")} Imprimir em branco</button></div></form></section>`,
      titulo: m.titulo,
    };
  }

  // ---------------------------------------------------------------- RELATÓRIOS (etapa 6)
  function lerPeriodo(params: URLSearchParams): Periodo {
    const hoje = new Date();
    const padrao = { inicio: dataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 89)), fim: dataLocal(hoje) };
    const p = { inicio: params.get("de") ?? padrao.inicio, fim: params.get("ate") ?? padrao.fim };
    return periodoValido(p) ? p : padrao;
  }
  function formPeriodo(rota: string, p: Periodo, extra: Record<string, string> = {}) {
    return `<form data-gform="periodo" data-rota="${esc(rota)}" class="form-periodo" novalidate>${Object.entries(extra).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}" />`).join("")}<label>De <input type="date" name="de" value="${p.inicio}" /></label><label>Até <input type="date" name="ate" value="${p.fim}" /></label><button class="botao secundario pequeno" type="submit">Aplicar</button></form>`;
  }
  const TAB_OPER: Record<string, { titulo: string; gerar: (p: Periodo) => Tabela }> = {
    movimentacoes: { titulo: "Movimentações", gerar: (p) => tabelaMovimentos(base, p) },
    posicao: { titulo: "Posição de estoque", gerar: () => tabelaPosicao(base) },
    recebimentos: { titulo: "Recebimentos", gerar: (p) => tabelaRecebimentos(base, p) },
    expedicoes: { titulo: "Expedições", gerar: (p) => tabelaExpedicoes(base, p) },
    ocorrencias: { titulo: "Ocorrências", gerar: (p) => tabelaOcorrencias(base, p) },
    entregas: { titulo: "Entregas e custos", gerar: (p) => tabelaEntregas(base, p, new Date().toISOString()) },
    devolucoes: { titulo: "Devoluções", gerar: (p) => tabelaDevolucoes(base, p) },
  };
  function tabelaTexto(t: Tabela) {
    return tabela(t.colunas, t.linhas.map((l) => l.map((c) => esc(c))), "Nada no período.");
  }
  function paginaRelOperacionais(params: URLSearchParams) {
    const r = TAB_OPER[params.get("r") ?? ""] ? params.get("r")! : "movimentacoes";
    const p = lerPeriodo(params);
    const t = TAB_OPER[r]!.gerar(p);
    const chips = Object.entries(TAB_OPER).map(([k, v]) => `<a class="chip" role="button" href="#/relatorios/operacionais?r=${k}&de=${p.inicio}&ate=${p.fim}" aria-pressed="${k === r}" style="display:inline-flex;align-items:center;text-decoration:none">${esc(v.titulo)}</a>`).join("");
    return {
      html:
        cabecalho("Relatórios operacionais", "O que aconteceu na operação, com filtro por período.", [["/", "Início"]], `<button class="botao secundario" data-acao="g-csv" data-rel="${r}" data-de="${p.inicio}" data-ate="${p.fim}">${ic("Sheet")} Planilha (CSV)</button><button class="botao" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>`) +
        faixaDemo() +
        `<div class="filtros" role="group" aria-label="Relatório">${chips}</div>${r === "posicao" ? `<p class="suave pequeno">Posição atual (não depende do período).</p>` : formPeriodo("/relatorios/operacionais", p, { r })}
        <article class="cartao documento">${cabecDoc(t.titulo, r === "posicao" ? `em ${dt(new Date().toISOString())}` : `${p.inicio.split("-").reverse().join("/")} a ${p.fim.split("-").reverse().join("/")}`)}${tabelaTexto(t)}<p class="suave pequeno">${t.linhas.length} linha(s).</p></article>`,
    };
  }

  function cartaoKpi(rot: string, valor: string, nota: string, faixa: string, href: string) {
    return `<a class="cartao indicador" style="--faixa:var(${faixa});text-decoration:none;color:inherit" href="#${href}"><div class="rotulo">${rot}</div><div class="valor">${valor}</div><div class="suave pequeno">${nota}</div></a>`;
  }
  function paginaRelGerenciais(params: URLSearchParams) {
    const p = lerPeriodo(params);
    const r = resumoDoPeriodo(base, p);
    const t = resumoTransportes(base, p, new Date().toISOString());
    const dv = taxaDevolucao(base, p);
    const pct = (v?: number) => (v === undefined ? "—" : `${formatarNumero(v, 1)}%`);
    const giro = giroPorProduto(base, p);
    const linhasGiro = giro.map((g) => [esc(g.produto.codigo), esc(g.produto.descricao), num(g.inicial), num(g.final), num(g.saidas), g.giro === undefined ? "—" : formatarNumero(g.giro, 2), g.cobertura === undefined ? "sem saídas" : `${formatarNumero(g.cobertura, 1)} dias`]);
    return {
      html:
        cabecalho("Relatórios gerenciais", "Indicadores do período calculados com os dados da operação, pelas mesmas fórmulas das ferramentas.", [["/", "Início"]], `<button class="botao secundario" data-acao="g-csv" data-rel="giro" data-de="${p.inicio}" data-ate="${p.fim}">${ic("Sheet")} Planilha (CSV)</button><button class="botao" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>`) +
        faixaDemo() +
        formPeriodo("/relatorios/gerenciais", p) +
        `<article class="documento">${cabecDoc("Resumo gerencial", `${p.inicio.split("-").reverse().join("/")} a ${p.fim.split("-").reverse().join("/")}`)}
        <section class="grade g4" style="margin-bottom:16px">
          ${cartaoKpi(`${ic("Clock")} OTD de expedição`, pct(r.otd), `${r.pedidosNoPrazo} de ${r.pedidosExpedidos} pedidos saíram no prazo`, r.otd === undefined ? "--borda" : r.otd >= 95 ? "--ok" : r.otd >= 85 ? "--atencao" : "--critico", "/ferramentas/indicadores/otd")}
          ${cartaoKpi(`${ic("ClipboardCheck")} Acuracidade`, pct(r.acuracidade?.percentual), r.acuracidade ? `${r.acuracidade.corretos} de ${r.acuracidade.contados} itens corretos nos inventários` : "Sem inventário concluído no período", "--destaque", "/ferramentas/indicadores/acuracidade")}
          ${cartaoKpi(`${ic("Warehouse")} Ocupação (fim do período)`, pct(r.ocupacao?.percentual), r.ocupacao ? `${r.ocupacao.ocupados} de ${r.ocupacao.total} endereços` : "Sem endereços", "--primaria", "/ferramentas/indicadores/ocupacao-de-armazenagem")}
          ${cartaoKpi(`${ic("PackageX")} Taxa de ruptura (fim)`, pct(r.ruptura?.percentual), r.ruptura ? `${r.ruptura.semEstoque} de ${r.ruptura.ativos} produtos sem estoque · ${r.pedidosComRuptura} pedido(s) com falta` : "Sem produtos", r.ruptura && r.ruptura.percentual > 0 ? "--critico" : "--ok", "/ferramentas/indicadores/taxa-de-ruptura")}
        </section>
        <section class="grade g4" style="margin-bottom:16px">
          ${cartaoKpi(`${ic("ArrowDownToLine")} Entradas`, num(r.entradas), "unidades somadas (várias unidades de medida)", "--ok", "/relatorios/operacionais?r=movimentacoes")}
          ${cartaoKpi(`${ic("ArrowUpFromLine")} Saídas`, num(r.saidas), "unidades somadas", "--destaque", "/relatorios/operacionais?r=movimentacoes")}
          ${cartaoKpi(`${ic("TriangleAlert")} Recebimentos com divergência`, `${r.recebimentosComDivergencia}/${r.recebimentosConcluidos}`, "concluídos no período", r.recebimentosComDivergencia ? "--atencao" : "--ok", "/relatorios/operacionais?r=recebimentos")}
          ${cartaoKpi(`${ic("CircleAlert")} Ocorrências`, String(r.ocorrenciasNoPeriodo), `${r.ocorrenciasAbertas} aberta(s) hoje · ${r.abaixoDoMinimo} item(ns) no mínimo`, r.ocorrenciasAbertas ? "--atencao" : "--ok", "/relatorios/operacionais?r=ocorrencias")}
        </section>
        <section class="grade g4" style="margin-bottom:16px">
          ${cartaoKpi(`${ic("Truck")} OTD de entrega`, pct(t.otd), `${t.noPrazo} de ${t.encerradas} entregas no prazo`, t.otd === undefined ? "--borda" : "--primaria", "/gestao/transportes/custos")}
          ${cartaoKpi(`${ic("BadgeCheck")} OTIF`, pct(t.otif), `${t.perfeitas} no prazo e completas`, t.otif === undefined ? "--borda" : "--primaria", "/gestao/transportes/custos")}
          ${cartaoKpi(`${ic("Wallet")} Custo de transporte`, t.saidas ? `R$ ${formatarNumero(t.custoTotal, 2)}` : "—", t.custoPorEntrega === undefined ? "sem entregas no período" : `R$ ${formatarNumero(t.custoPorEntrega, 2)} por entrega`, "--destaque", "/gestao/transportes/custos")}
          ${cartaoKpi(`${ic("Undo2")} Taxa de devolução`, pct(dv.percentual), `${dv.devolvidos} de ${dv.entregues} pedidos entregues`, dv.devolvidos ? "--atencao" : "--ok", "/gestao/distribuicao/devolucoes")}
        </section>
        <section class="cartao"><h2>${ic("RefreshCw")} Giro e cobertura por produto</h2>${tabela(["Código", "Produto", "Estoque inicial", "Estoque final", "Saídas", "Giro", "Cobertura"], linhasGiro, "Sem produtos.")}
        <ul class="interpretacao suave pequeno"><li>Estoque inicial e final reconstruídos pelo histórico de movimentações (saldo no fim do dia anterior ao início e no fim do último dia).</li><li>Giro = saídas ÷ estoque médio; cobertura = estoque final ÷ saídas médias por dia (calculadoras <a href="#/ferramentas/calculadoras/giro-de-estoque">Giro</a> e <a href="#/ferramentas/calculadoras/cobertura-de-estoque">Cobertura</a>).</li><li>O OTD de expedição mede a saída até o prazo (corte/janela). O OTD e o OTIF de entrega medem a chegada no cliente, com as confirmações registradas em <a href="#/gestao/transportes">Transportes</a>.</li></ul></section></article>`,
    };
  }

  function grafico(titulo: string, pontos: { rotulo: string; valor?: number; detalhe: string }[], unidade: string, max?: number) {
    const vals = pontos.map((p) => p.valor ?? 0);
    const topo = max ?? Math.max(1, ...vals);
    const w = 320,
      h = 150,
      m = { e: 4, d: 4, t: 16, b: 22 };
    const bw = (w - m.e - m.d) / pontos.length;
    const barras = pontos
      .map((p, i) => {
        const x = m.e + i * bw + bw * 0.2;
        const larg = bw * 0.6;
        const alt = p.valor === undefined ? 0 : ((h - m.t - m.b) * p.valor) / topo;
        const y = h - m.b - alt;
        const r = Math.min(4, alt / 2, larg / 2);
        const caminho = alt > 0 ? `M${x},${h - m.b}V${y + r}Q${x},${y} ${x + r},${y}H${x + larg - r}Q${x + larg},${y} ${x + larg},${y + r}V${h - m.b}Z` : "";
        const ultimo = i === pontos.length - 1;
        return `<g class="barra-g"><title>${esc(`${p.rotulo}: ${p.valor === undefined ? "sem dados" : `${formatarNumero(p.valor, 1)}${unidade}`} · ${p.detalhe}`)}</title><rect x="${m.e + i * bw}" y="${m.t}" width="${bw}" height="${h - m.t - m.b}" fill="transparent"/>${caminho ? `<path d="${caminho}" class="barra-v"/>` : `<text x="${x + larg / 2}" y="${h - m.b - 4}" text-anchor="middle" class="sem-dado">—</text>`}${ultimo && p.valor !== undefined ? `<text x="${x + larg / 2}" y="${y - 4}" text-anchor="middle" class="rot-valor">${formatarNumero(p.valor, 1)}${unidade}</text>` : ""}<text x="${x + larg / 2}" y="${h - 6}" text-anchor="middle" class="rot-eixo">${esc(p.rotulo)}</text></g>`;
      })
      .join("");
    return `<figure class="cartao grafico"><figcaption><b>${esc(titulo)}</b></figcaption><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${titulo}: ${pontos.map((p) => `${p.rotulo} ${p.valor === undefined ? "sem dados" : formatarNumero(p.valor, 1) + unidade}`).join("; ")}`)}"><line x1="${m.e}" x2="${w - m.d}" y1="${h - m.b}" y2="${h - m.b}" class="eixo"/>${barras}</svg></figure>`;
  }
  function paginaRelIndicadores() {
    const serie = serieMensal(base, new Date(), 6);
    const g = (titulo: string, f: (r: (typeof serie)[number]["resumo"]) => number | undefined, det: (r: (typeof serie)[number]["resumo"]) => string, un = "%", max?: number) =>
      grafico(titulo, serie.map((s) => ({ rotulo: s.rotulo, valor: f(s.resumo), detalhe: det(s.resumo) })), un, max);
    const linhas = serie.map((s) => [esc(s.rotulo), s.resumo.otd === undefined ? "—" : `${formatarNumero(s.resumo.otd, 1)}%`, s.resumo.acuracidade ? `${formatarNumero(s.resumo.acuracidade.percentual, 1)}%` : "—", s.resumo.ocupacao ? `${formatarNumero(s.resumo.ocupacao.percentual, 1)}%` : "—", s.resumo.ruptura ? `${formatarNumero(s.resumo.ruptura.percentual, 1)}%` : "—", num(s.resumo.entradas), num(s.resumo.saidas), String(s.resumo.ocorrenciasNoPeriodo)]);
    return {
      html:
        cabecalho("Evolução dos indicadores", "Últimos 6 meses, mês a mês, com os dados da operação. Passe o mouse ou toque nas barras para ver os detalhes.", [["/", "Início"]], `<button class="botao" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>`) +
        faixaDemo() +
        `<div class="grade g2 graficos">${g("OTD de expedição", (r) => r.otd, (r) => `${r.pedidosNoPrazo} de ${r.pedidosExpedidos} no prazo`, "%", 100)}${g("Ocupação no fim do mês", (r) => r.ocupacao?.percentual, (r) => (r.ocupacao ? `${r.ocupacao.ocupados} de ${r.ocupacao.total}` : "sem endereços"), "%", 100)}${g("Taxa de ruptura no fim do mês", (r) => r.ruptura?.percentual, (r) => (r.ruptura ? `${r.ruptura.semEstoque} de ${r.ruptura.ativos} produtos` : "sem produtos"), "%", 100)}${g("Ocorrências registradas", (r) => r.ocorrenciasNoPeriodo, (r) => `${r.ocorrenciasNoPeriodo} no mês`, "")}</div>
        <section class="cartao" style="margin-top:16px"><h2>${ic("Table")} Tabela</h2>${tabela(["Mês", "OTD", "Acuracidade", "Ocupação", "Ruptura", "Entradas", "Saídas", "Ocorrências"], linhas)}<p class="suave pequeno">Meses sem a operação correspondente aparecem com “—”. Cada indicador tem ficha com definição, fórmula e ações corretivas em <a href="#/ferramentas/indicadores">Indicadores</a>.</p></section>`,
    };
  }

  function paginaExportacoes() {
    const p = lerPeriodo(new URLSearchParams());
    const item = (rel: string, titulo: string, desc: string) => `<li>${ic("Sheet")}<div style="flex:1"><b>${esc(titulo)}</b><div class="suave pequeno">${esc(desc)}</div></div><button class="botao secundario pequeno" data-acao="g-csv" data-rel="${rel}" data-de="2000-01-01" data-ate="${p.fim}">Baixar CSV</button></li>`;
    return {
      html:
        cabecalho("Exportações", "Planilhas (CSV com ponto e vírgula, abre no Excel e similares) e PDF pela impressão do navegador.", [["/", "Início"]]) +
        faixaDemo() +
        `<div class="grade g2"><section class="cartao"><h2>${ic("Sheet")} Planilhas</h2><ul class="lista">${item("movimentacoes", "Todas as movimentações", "Histórico completo de entradas, saídas, transferências e ajustes.")}${item("posicao", "Posição de estoque", "Saldo atual por endereço.")}${item("recebimentos", "Recebimentos", "Todas as chegadas e conferências.")}${item("expedicoes", "Pedidos e expedições", "Prazos, romaneios e pontualidade.")}${item("ocorrencias", "Ocorrências", "Divergências, rupturas, atrasos e soluções.")}${item("entregas", "Entregas e custos de transporte", "Prazos, confirmações e custos por entrega.")}${item("devolucoes", "Devoluções", "Motivo, itens e destino (estoque ou avaria).")}${item("giro", "Giro e cobertura (últimos 90 dias)", "Por produto.")}</ul></section>
        <section class="cartao"><h2>${ic("FileText")} PDF</h2><p>Abra um relatório ou modelo e use <b>Imprimir / PDF</b>. Na janela de impressão, escolha “Salvar como PDF”.</p><ul class="lista"><li>${ic("FileChartColumn")}<a href="#/relatorios/operacionais">Relatórios operacionais</a></li><li>${ic("ChartPie")}<a href="#/relatorios/gerenciais">Relatório gerencial</a></li><li>${ic("FileText")}<a href="#/ferramentas/modelos">Modelos de documentos</a></li></ul><h2 style="margin-top:16px">${ic("Save")} Backup completo</h2><p class="suave">Todos os dados (gestão, histórico de cálculos e progresso) em um arquivo: <a href="#/configuracoes">Configurações</a>.</p></section></div>`,
    };
  }

  function baixar(nome: string, conteudo: string, tipo: string) {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------------------------------------------------------------- fase 2 (transportes, distribuição, planejamento, ferramentas de gestão)
  const fase2 = criarFase2({
    esc, ic, cabecalho, campo, entrada, selecao, opt, botaoEnviar, erroForm, tabela, abas, selo, faixaDemo, semPermissaoRegistro, dt, num, prazoTxt,
    aplicar: (r, form, msg, ir) => aplicar(r, form, msg, ir),
    ctx, base: () => base, linhasItens, lerItens, cartaoKpi, lerPeriodo, formPeriodo, cabecDoc, tiposOco: TIPOS_OCO, pode: n.pode, aviso, render: n.render,
  });

  // ---------------------------------------------------------------- roteamento
  function pagina(chave: string, sub: string, params: URLSearchParams): { html: string; titulo?: string } | null {
    const f2 = fase2.pagina(chave, sub, params);
    if (f2) return f2;
    switch (chave) {
      case "estoques":
        return paginaEstoques(sub, params);
      case "armazenagem":
        return paginaArmazenagem(sub);
      case "compras":
        return paginaCompras(sub);
      case "recebimento":
        return paginaRecebimento(sub, params);
      case "expedicao":
        return paginaExpedicao(sub);
      case "checklists":
        return paginaChecklists(sub);
      case "modelos":
        return paginaModelos(sub, params);
      case "rel-operacionais":
        return paginaRelOperacionais(params);
      case "rel-gerenciais":
        return paginaRelGerenciais(params);
      case "rel-indicadores":
        return paginaRelIndicadores();
      case "exportacoes":
        return paginaExportacoes();
    }
    return null;
  }

  // ---------------------------------------------------------------- formulários
  function mostrarErro(form: HTMLFormElement, r: Extract<Resultado, { ok: false }>) {
    form.querySelectorAll(".campo").forEach((c) => {
      c.classList.remove("com-erro");
      const e = c.querySelector(".erro");
      if (e) e.textContent = "";
    });
    for (const [k, msg] of Object.entries(r.campos ?? {})) {
      const c = form.querySelector(`[data-campo="${k}"]`);
      if (!c) continue;
      c.classList.add("com-erro");
      c.querySelector(".erro")!.textContent = msg;
    }
    const box = form.querySelector<HTMLElement>(".erro-form");
    if (box) {
      box.textContent = r.erro;
      box.classList.remove("oculto");
    }
    (form.querySelector<HTMLElement>(".com-erro input, .com-erro select, .com-erro textarea") ?? box)?.focus?.();
  }
  function aplicar(r: Resultado, form: HTMLFormElement | null, msg: string, ir?: string) {
    if (!r.ok) {
      if (r.base) {
        base = r.base;
        gravar();
      }
      if (form) mostrarErro(form, r);
      else aviso(r.erro);
      if (!form && r.base) n.render();
      return false;
    }
    base = r.base;
    gravar();
    aviso(r.aviso ?? msg);
    if (ir && location.hash !== `#${ir}`) location.hash = ir;
    else n.render();
    return true;
  }
  const qtd = (v: FormDataEntryValue | null) => {
    const x = lerNumero(String(v ?? ""));
    return typeof x === "number" ? x : NaN;
  };
  function lerItens(form: HTMLFormElement): ItemQtd[] {
    return [...form.querySelectorAll<HTMLElement>("[data-item]")]
      .map((l) => ({ produtoId: l.querySelector<HTMLSelectElement>("select")!.value, quantidade: qtd(l.querySelector<HTMLInputElement>("input")!.value) }))
      .filter((i) => i.produtoId || !Number.isNaN(i.quantidade));
  }

  function aoEnviar(form: HTMLFormElement): boolean {
    const tipo = form.dataset.gform;
    if (!tipo) return false;
    if (fase2.aoEnviar(form)) return true;
    const f = new FormData(form);
    const s = (k: string) => String(f.get(k) ?? "");
    const id = form.dataset.id ?? "";
    switch (tipo) {
      case "busca-estoque":
        location.hash = `/gestao/estoques${s("q") ? `?q=${encodeURIComponent(s("q"))}` : ""}`;
        break;
      case "categoria":
        aplicar(salvarCategoria(base, ctx(), { nome: s("nome") }), form, "Categoria salva");
        break;
      case "produto": {
        const peso = s("pesoKg").trim() ? qtd(s("pesoKg")) : undefined;
        aplicar(salvarProduto(base, ctx(), { id: id || undefined, codigo: s("codigo"), descricao: s("descricao"), categoriaId: s("categoriaId"), unidade: s("unidade"), estoqueMinimo: qtd(s("estoqueMinimo") || "0"), pesoKg: peso, onu: s("onu"), classe: s("classe") }), form, id ? "Produto atualizado" : "Produto cadastrado", "/gestao/estoques/produtos");
        break;
      }
      case "movimento":
        aplicar(registrarMovimento(base, ctx(), { tipo: s("tipo") as TipoMovimento, produtoId: s("produtoId"), quantidade: qtd(s("quantidade")), de: s("de") || undefined, para: s("para") || undefined, motivo: s("motivo") }), form, "Movimentação registrada", form.dataset.voltar);
        break;
      case "endereco":
        aplicar(salvarEndereco(base, ctx(), { rua: s("rua"), predio: s("predio"), nivel: s("nivel"), posicao: s("posicao") }), form, "Endereço criado");
        break;
      case "inventario": {
        const r = abrirInventario(base, ctx(), f.getAll("end").map(String));
        if (aplicar(r, form, "Inventário aberto", r.ok ? `/gestao/armazenagem/inventario/${r.id}` : undefined)) return true;
        break;
      }
      case "contagem-inventario": {
        const inv = base.inventarios.find((i) => i.id === id);
        if (!inv) break;
        const cont = inv.linhas.map((l, i) => ({ produtoId: l.produtoId, enderecoId: l.enderecoId, raw: s(`c${i}`) })).filter((c) => c.raw.trim()).map((c) => ({ produtoId: c.produtoId, enderecoId: c.enderecoId, contado: qtd(c.raw) }));
        aplicar(registrarContagemInventario(base, ctx(), id, cont), form, "Contagem salva");
        break;
      }
      case "fornecedor":
        aplicar(salvarFornecedor(base, ctx(), { nome: s("nome"), cnpj: s("cnpj"), contato: s("contato") }), form, "Fornecedor cadastrado");
        break;
      case "pedido-compra": {
        const r = criarPedidoCompra(base, ctx(), { fornecedorId: s("fornecedorId"), previsao: s("previsao"), itens: lerItens(form) });
        aplicar(r, form, "Pedido de compra criado", r.ok ? `/gestao/compras/pedido/${r.id}` : undefined);
        break;
      }
      case "recebimento": {
        const r = criarRecebimento(base, ctx(), { fornecedorId: s("fornecedorId"), pedidoId: s("pedidoId") || undefined, nfNumero: s("nfNumero"), nfChave: s("nfChave"), itensNF: lerItens(form), enderecoId: s("enderecoId") });
        aplicar(r, form, "Chegada registrada. Agora faça a conferência.", r.ok ? `/gestao/recebimento/${r.id}` : undefined);
        break;
      }
      case "conferencia": {
        const r0 = base.recebimentos.find((x) => x.id === id);
        if (!r0) break;
        const faltando = r0.itensNF.some((_, k) => !s(`c${k}`).trim());
        if (faltando) {
          mostrarErro(form, { ok: false, erro: "Informe a quantidade contada de todos os itens (zero se não veio)." });
          break;
        }
        aplicar(registrarConferencia(base, ctx(), id, r0.itensNF.map((i, k) => ({ produtoId: i.produtoId, contado: qtd(s(`c${k}`)), avariado: qtd(s(`a${k}`) || "0") }))), form, "Contagem registrada");
        break;
      }
      case "ocorrencia":
        aplicar(registrarOcorrencia(base, ctx(), { tipo: s("tipo") as TipoOcorrencia, descricao: s("descricao"), produtoId: s("produtoId") || undefined }), form, "Ocorrência registrada");
        break;
      case "resolver":
        aplicar(resolverOcorrencia(base, ctx(), id, s("resolucao")), null, "Ocorrência resolvida");
        break;
      case "pedido-saida": {
        const r = criarPedidoSaida(base, ctx(), { cliente: s("cliente"), prazo: s("prazo"), itens: lerItens(form) });
        aplicar(r, form, "Pedido criado", r.ok ? `/gestao/expedicao/${r.id}` : undefined);
        break;
      }
      case "conferir-pedido": {
        const p = base.pedidosSaida.find((x) => x.id === id);
        if (!p) break;
        const peso = s("pesoKg").trim() ? qtd(s("pesoKg")) : undefined;
        aplicar(conferirPedido(base, ctx(), id, { conferido: p.itens.map((i, k) => ({ produtoId: i.produtoId, quantidade: qtd(s(`c${k}`)) })), volumes: qtd(s("volumes")), pesoKg: peso }), form, "Conferência confirmada");
        break;
      }
      case "romaneio": {
        const r = emitirRomaneio(base, ctx(), { pedidoIds: f.getAll("pedido").map(String), transportadora: s("transportadora"), placa: s("placa"), motorista: s("motorista"), lacre: s("lacre") });
        aplicar(r, form, "Romaneio emitido: estoque atualizado", r.ok ? `/gestao/expedicao/romaneios/${r.id}` : undefined);
        break;
      }
      case "checklist": {
        const m = checklistPorId(form.dataset.modelo ?? "");
        if (!m) break;
        const c: Contexto = { ...ctx(), podeRegistrar: n.pode("ferramentas:usar") };
        aplicar(registrarChecklist(base, c, { modelo: m.id, total: m.itens.length, marcados: f.getAll("item").map(Number), referencia: s("referencia"), observacao: s("observacao") }), form, "Checklist registrado", "/ferramentas/checklists");
        break;
      }
      case "escolher-modelo":
        location.hash = `/ferramentas/modelos/${form.dataset.modelo}${s("id") ? `?id=${encodeURIComponent(s("id"))}` : ""}`;
        break;
      case "periodo": {
        const q = new URLSearchParams();
        for (const [k, v] of f.entries()) q.set(k, String(v));
        if (!periodoValido({ inicio: s("de"), fim: s("ate") })) {
          aviso("Período inválido: a data inicial precisa ser antes da final.");
          break;
        }
        location.hash = `${form.dataset.rota}?${q.toString()}`;
        break;
      }
      default:
        return false;
    }
    return true;
  }

  function aoMudar(el: HTMLElement) {
    if (fase2.aoMudar(el)) return true;
    // Tipo de movimentação muda os endereços pedidos.
    if (el instanceof HTMLSelectElement && el.name === "tipo" && el.closest('[data-gform="movimento"]') && !el.closest("[data-voltar]")) {
      location.hash = `/gestao/estoques/movimentacoes?tipo=${el.value}`;
      return true;
    }
    if (el instanceof HTMLSelectElement && el.name === "pedidoId" && el.closest('[data-gform="recebimento"]')) {
      location.hash = `/gestao/recebimento/novo${el.value ? `?pedido=${el.value}` : ""}`;
      return true;
    }
    if (el instanceof HTMLInputElement && el.name === "item" && el.closest('[data-gform="checklist"]')) {
      const form = el.closest("form")!;
      const total = form.querySelectorAll('input[name="item"]').length;
      const marc = form.querySelectorAll('input[name="item"]:checked').length;
      document.getElementById("progresso-check")!.textContent = `${marc} de ${total} itens verificados`;
      return true;
    }
    return false;
  }

  const acoes: Record<string, (el: HTMLElement) => void> = {
    ...fase2.acoes,
    "g-demo": () => {
      if (!n.pode("gestao:registrar")) return;
      base = gerarDemo(new Date(), n.novoId);
      gravar();
      aviso("Demonstração carregada (dados fictícios)");
      n.render();
    },
    "g-apagar": (el) => {
      if (el.dataset.confirmar !== "1") {
        el.dataset.confirmar = "1";
        el.innerHTML = `${ic("Trash2")} Confirmar: apagar todos os dados de gestão`;
        return;
      }
      base = structuredClone(BASE_VAZIA);
      gravar();
      aviso("Dados de gestão apagados deste aparelho");
      location.hash = "/gestao/estoques";
      n.render();
    },
    "g-add-item": (el) => {
      const cont = el.previousElementSibling as HTMLElement;
      cont.insertAdjacentHTML("beforeend", linhaItem());
      cont.querySelector<HTMLSelectElement>("[data-item]:last-child select")?.focus();
    },
    "g-del-item": (el) => {
      const cont = el.closest("[data-itens]")!;
      if (cont.querySelectorAll("[data-item]").length > 1) el.closest("[data-item]")!.remove();
    },
    "g-remover-produto": (el) => aplicar(removerProduto(base, ctx(), el.dataset.id!), null, "Produto atualizado"),
    "g-alternar-endereco": (el) => aplicar(alternarEndereco(base, ctx(), el.dataset.id!), null, "Endereço atualizado"),
    "g-cancelar-compra": (el) => aplicar(cancelarPedidoCompra(base, ctx(), el.dataset.id!), null, "Pedido cancelado"),
    "g-cancelar-saida": (el) => aplicar(cancelarPedidoSaida(base, ctx(), el.dataset.id!), null, "Pedido cancelado"),
    "g-concluir-recebimento": (el) => aplicar(concluirRecebimento(base, ctx(), el.dataset.id!), null, "Recebimento concluído"),
    "g-separar": (el) => aplicar(separarPedido(base, ctx(), el.dataset.id!), null, "Lista de separação gerada"),
    "g-concluir-inventario": (el) => {
      const form = el.closest("form");
      if (form) aoEnviar(form);
      aplicar(concluirInventario(base, ctx(), el.dataset.id!), null, "Inventário concluído");
    },
    "g-imprimir": () => window.print(),
    "g-csv": (el) => {
      const p = { inicio: el.dataset.de!, fim: el.dataset.ate! };
      const rel = el.dataset.rel!;
      let t: Tabela;
      if (rel === "giro") {
        t = {
          titulo: "Giro e cobertura",
          colunas: ["Código", "Produto", "Estoque inicial", "Estoque final", "Saídas", "Giro", "Cobertura (dias)"],
          linhas: giroPorProduto(base, p).map((g) => [g.produto.codigo, g.produto.descricao, String(g.inicial).replace(".", ","), String(g.final).replace(".", ","), String(g.saidas).replace(".", ","), g.giro === undefined ? "" : String(g.giro).replace(".", ","), g.cobertura === undefined ? "" : String(g.cobertura).replace(".", ",")]),
        };
      } else t = (TAB_OPER[rel] ?? TAB_OPER.movimentacoes!).gerar(p);
      baixar(`integra-${rel}-${dataLocal(new Date())}${base.demo ? "-demonstracao" : ""}.csv`, paraCSV(t), "text/csv;charset=utf-8");
      aviso("Planilha gerada");
    },
  };

  function itensBusca() {
    return base.produtos.map((p) => ({ href: `/gestao/estoques/produto/${p.id}`, titulo: `${p.codigo} · ${p.descricao}`, sub: "Produto", icone: "Package", chave: `${p.codigo} ${p.descricao} produto`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") }));
  }

  return {
    pagina,
    acoes,
    aoEnviar,
    aoMudar,
    resumoDashboard,
    itensBusca,
    auditoria: () => base.auditoria,
    obter: () => base,
    substituir: (b: unknown) => {
      base = sanearBase(b);
      gravar();
    },
    recarregar: () => {
      base = carregar();
    },
    apagarTudo: () => {
      base = structuredClone(BASE_VAZIA);
      try {
        localStorage.removeItem(CHAVE_GESTAO);
      } catch {
        /* sem armazenamento */
      }
    },
  };
}
