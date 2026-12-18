// Telas da fase 2: transportes, distribuição, planejamento operacional e ferramentas de gestão.
// As regras ficam em src/lib/gestao (puras e testadas). Os auxiliares de tela vêm de gestao.ts.
import { formatarNumero } from "@/lib/calculadoras";
import { lerNumero } from "@/lib/calculadoras/numeros";
import type { ChavePermissao } from "@/lib/acesso/permissoes";
import {
  CATEGORIAS_6M,
  CORTES_PADRAO,
  DESTINOS_DEVOLUCAO,
  ETAPAS_DISTRIBUICAO,
  FASES_PDCA,
  FONTES_FERRAMENTAS,
  INDICADORES_META,
  MODAIS,
  MOTIVOS_DEVOLUCAO,
  MOTIVOS_NAO_ENTREGA,
  NOMES_ANALISE,
  PROBLEMAS_ENTREGA,
  QUADRANTES_SWOT,
  SITUACOES_ACAO,
  acaoAtrasada,
  ajustarCustoEntrega,
  alternarTransportadora,
  alternarVeiculo,
  avaliarMeta,
  cargaPrevista,
  confirmarEntrega,
  curvaABC,
  custoTotal,
  dataLocal,
  devolvido,
  entregaAtrasada,
  entregaNoPrazo,
  entregasDoPedido,
  enderecoPorId,
  etapaDoPedido,
  excluirAnalise,
  funilDistribuicao,
  itensABCdoEstoque,
  matrizGUT,
  mudarSituacaoAcao,
  nomeProduto,
  pesoDoRomaneio,
  registrarDevolucao,
  registrarEntrega,
  registrarNaoEntrega,
  removerMeta,
  resumoTransportes,
  salvarAcao,
  salvarAnalise,
  salvarCapacidade,
  salvarMeta,
  salvarTransportadora,
  salvarVeiculo,
  situacaoEntregaTexto,
  taxaDevolucao,
  transportadoraPorId,
  valorIndicador,
  veiculoPorId,
  type Acao,
  type Analise,
  type Base,
  type Categoria6M,
  type Contexto,
  type Entrega,
  type IndicadorMeta,
  type ItemABC,
  type ItemGUT,
  type ItemQtd,
  type Periodo,
  type Recurso,
  type Resultado,
  type TipoAnalise,
  type TipoOcorrencia,
} from "@/lib/gestao";

export type AuxTela = {
  esc: (s: unknown) => string;
  ic: (nome: string, extra?: string) => string;
  cabecalho: (titulo: string, subtitulo: string, trilha?: [string, string][], acoes?: string) => string;
  campo: (nome: string, rotulo: string, controle: string, ajuda?: string, unidade?: string) => string;
  entrada: (nome: string, extra?: string, valor?: string) => string;
  selecao: (nome: string, opcoes: string) => string;
  opt: (v: string, r: string, sel?: string) => string;
  botaoEnviar: (texto: string, icone?: string) => string;
  erroForm: string;
  tabela: (colunas: string[], linhas: string[][], vazioTxt?: string) => string;
  abas: (baseHref: string, atual: string, lista: [string, string][]) => string;
  selo: (txt: string, tom?: string) => string;
  faixaDemo: () => string;
  semPermissaoRegistro: () => string;
  dt: (iso?: string) => string;
  num: (v: number | undefined, casas?: number) => string;
  prazoTxt: (p: string) => string;
  aplicar: (r: Resultado, form: HTMLFormElement | null, msg: string, ir?: string) => boolean;
  ctx: () => Contexto;
  base: () => Base;
  linhasItens: (itens?: ItemQtd[]) => string;
  lerItens: (form: HTMLFormElement) => ItemQtd[];
  cartaoKpi: (rot: string, valor: string, nota: string, faixa: string, href: string) => string;
  lerPeriodo: (params: URLSearchParams) => Periodo;
  formPeriodo: (rota: string, p: Periodo, extra?: Record<string, string>) => string;
  cabecDoc: (titulo: string, extra?: string) => string;
  tiposOco: Record<TipoOcorrencia, string>;
  pode: (p: ChavePermissao) => boolean;
  aviso: (msg: string) => void;
  render: () => void;
};

export function criarFase2(h: AuxTela) {
  const { esc, ic, cabecalho, campo, entrada, selecao, opt, botaoEnviar, erroForm, tabela, abas, selo, faixaDemo, semPermissaoRegistro, dt, num } = h;
  const b = () => h.base();
  const podeReg = () => h.pode("gestao:registrar");
  const podeAprov = () => h.pode("gestao:aprovar");
  const agora = () => new Date().toISOString();
  const hojeLocal = () => dataLocal(new Date());
  const agoraLocal = () => {
    const d = new Date();
    return `${dataLocal(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const reais = (v: number | undefined) => (v === undefined ? "—" : `R$ ${formatarNumero(v, 2)}`);
  const pct = (v: number | undefined) => (v === undefined ? "—" : `${formatarNumero(v, 1)}%`);
  const dia = (d: string) => d.split("-").reverse().join("/");
  const ler = (v: FormDataEntryValue | null) => {
    const x = lerNumero(String(v ?? ""));
    return typeof x === "number" ? x : NaN;
  };
  const lerOpc = (v: FormDataEntryValue | null) => (String(v ?? "").trim() ? ler(v) : undefined);
  const chipLink = (href: string, txt: string) => `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#${href}">${esc(txt)}</a>`;
  const area = (nome: string, valor = "", linhas = 3, max = 600) => `<textarea id="g-${nome}" name="${nome}" maxlength="${max}" rows="${linhas}">${esc(valor)}</textarea>`;
  const numTxt = (v?: number) => (v === undefined ? "" : String(v).replace(".", ","));

  // ================================================================ TRANSPORTES
  function seloEntrega(e: Entrega) {
    const t = situacaoEntregaTexto(e, agora());
    const tom = e.situacao === "em-transito" ? (entregaAtrasada(e, agora()) ? "critico" : "destaque") : e.situacao === "nao-entregue" ? "critico" : entregaNoPrazo(e) && e.completa ? "ok" : "atencao";
    return selo(t, tom);
  }
  function paginaTransportes(sub: string, params: URLSearchParams) {
    const [s1, s2] = sub.split("/");
    const topo = (t: string, st: string, acoes = "") => cabecalho(t, st, [["/", "Início"], ["/gestao/transportes", "Transportes"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/transportes", a, [["", "Entregas"], ["custos", "Custos e indicadores"], ["transportadoras", "Transportadoras"], ["veiculos", "Veículos"], ["ocorrencias", "Ocorrências"]]);
    if (s1 === "transportadoras") return { html: topo("Transportadoras", "Empresas (ou a frota própria) que levam a carga. Com entregas registradas, a transportadora é inativada, nunca excluída.") + tabs("transportadoras") + telaTransportadoras(params) };
    if (s1 === "veiculos") return { html: topo("Veículos", "Caminhões, vans ou embarcações, com a capacidade de carga usada para bloquear excesso de peso.") + tabs("veiculos") + telaVeiculos(params) };
    if (s1 === "custos") return { html: topo("Custos e indicadores de transporte", "Custo das entregas que saíram no período e pontualidade das que foram encerradas.") + tabs("custos") + telaCustos(params) };
    if (s1 === "ocorrencias") {
      const oc = b().ocorrencias.filter((o) => o.ref?.tipo === "entrega");
      return { html: topo("Ocorrências de transporte", "Atrasos, avarias, faltas, recusas e extravios registrados nas entregas.") + tabs("ocorrencias") + `<section class="cartao">${tabelaOcorrencias(oc)}<p class="suave pequeno">Para resolver, use <a href="#/gestao/expedicao/ocorrencias">Ocorrências</a>. Para tratar a causa, crie uma ação no <a href="#/gestao/planejamento/acoes">plano de ação</a>.</p></section>` };
    }
    if (s1 === "nova") return { html: topo("Nova entrega", "Registre a saída da carga com o prazo combinado com o cliente e os custos do frete.") + telaNovaEntrega(params) };
    if (s1 && s2 === undefined) return fichaEntrega(s1);
    // lista
    const r = resumoTransportes(b(), h.lerPeriodo(new URLSearchParams()), agora());
    const semEntrega = b().romaneios.filter((ro) => !b().entregas.some((e) => e.romaneioId === ro.id && e.situacao !== "nao-entregue"));
    const ordem = { "em-transito": 0, entregue: 1, "nao-entregue": 2 } as const;
    const linhas = [...b().entregas]
      .sort((x, y) => ordem[x.situacao] - ordem[y.situacao] || y.data.localeCompare(x.data))
      .map((e) => [`<a href="#/gestao/transportes/${e.id}"><b>${esc(e.numero)}</b></a>`, dt(e.data), esc(e.destino), esc(transportadoraPorId(b(), e.transportadoraId)?.nome ?? "—"), h.prazoTxt(e.prazoEntrega), seloEntrega(e), reais(custoTotal(e.custo))]);
    return {
      html:
        topo("Transportes", "Romaneio → entrega → confirmação no destino. A confirmação alimenta o OTD e o OTIF de entrega.", podeReg() ? `<a class="botao" href="#/gestao/transportes/nova">${ic("Plus")} Nova entrega</a>` : "") +
        tabs("") +
        `<section class="grade g4" style="margin-bottom:16px">
          ${h.cartaoKpi(`${ic("Truck")} Em trânsito`, String(r.emTransito), r.atrasadasEmTransito ? `${r.atrasadasEmTransito} já passou do prazo` : "nenhuma atrasada", r.atrasadasEmTransito ? "--critico" : "--destaque", "/gestao/transportes")}
          ${h.cartaoKpi(`${ic("Clock")} OTD de entrega (90 dias)`, pct(r.otd), `${r.noPrazo} de ${r.encerradas} no prazo`, r.otd === undefined ? "--borda" : "--primaria", "/gestao/transportes/custos")}
          ${h.cartaoKpi(`${ic("BadgeCheck")} OTIF (90 dias)`, pct(r.otif), `${r.perfeitas} no prazo e completas`, r.otif === undefined ? "--borda" : "--primaria", "/gestao/transportes/custos")}
          ${h.cartaoKpi(`${ic("Wallet")} Custo por entrega (90 dias)`, reais(r.custoPorEntrega), `${r.saidas} entrega(s) · ${reais(r.custoTotal)}`, "--destaque", "/gestao/transportes/custos")}
        </section>` +
        (semEntrega.length && podeReg()
          ? `<div class="aviso atencao" style="margin-bottom:16px">${ic("ClipboardList")}<span><b>${semEntrega.length} romaneio(s) sem entrega registrada:</b> ${semEntrega
              .slice(0, 6)
              .map((ro) => `<a href="#/gestao/transportes/nova?romaneio=${ro.id}">${esc(ro.numero)}</a>`)
              .join(", ")}${semEntrega.length > 6 ? "…" : ""}</span></div>`
          : "") +
        `<section class="cartao">${tabela(["Entrega", "Saída", "Destino", "Transportadora", "Prazo", "Situação", "Custo"], linhas, "Nenhuma entrega registrada.")}</section>`,
    };
  }
  function tabelaOcorrencias(oc: Base["ocorrencias"]) {
    return tabela(["Nº", "Data", "Tipo", "Descrição", "Situação"], oc.map((o) => [esc(o.numero), dt(o.data), selo(h.tiposOco[o.tipo], "atencao"), esc(o.descricao) + (o.resolucao ? `<div class="suave pequeno">Solução: ${esc(o.resolucao)}</div>` : ""), o.situacao === "aberta" ? selo("Aberta", "atencao") : selo("Resolvida", "ok")]), "Nenhuma ocorrência.");
  }

  function telaTransportadoras(params: URLSearchParams) {
    const ed = transportadoraPorId(b(), params.get("editar") ?? undefined);
    const form = podeReg()
      ? `<form data-gform="f2-transportadora" ${ed ? `data-id="${ed.id}"` : ""} novalidate>${campo("nome", "Nome", entrada("nome", 'maxlength="80"', ed?.nome))}${campo("modal", "Modal", selecao("modal", (Object.keys(MODAIS) as (keyof typeof MODAIS)[]).map((m) => opt(m, MODAIS[m], ed?.modal ?? "rodoviario")).join("")))}<div class="grade g2">${campo("cnpj", "CNPJ (opcional)", entrada("cnpj", 'maxlength="18" inputmode="numeric"', ed?.cnpj))}${campo("contato", "Contato (opcional)", entrada("contato", 'maxlength="80"', ed?.contato))}</div><label class="opcao-q" style="margin-bottom:12px"><input type="checkbox" name="propria" value="1" ${ed?.propria ? "checked" : ""}/><span>Frota própria da empresa</span></label>${erroForm}<div class="acoes">${botaoEnviar(ed ? "Salvar alterações" : "Cadastrar transportadora")}${ed ? `<a class="botao secundario" href="#/gestao/transportes/transportadoras">Cancelar</a>` : ""}</div></form>`
      : `<p class="suave">Seu perfil não cadastra.</p>`;
    const linhas = b().transportadoras.map((t) => [
      `<b>${esc(t.nome)}</b>${t.propria ? ` ${selo("Própria", "destaque")}` : ""}`,
      esc(MODAIS[t.modal]),
      esc(t.cnpj ?? "—"),
      String(b().veiculos.filter((v) => v.transportadoraId === t.id && v.ativo).length),
      String(b().entregas.filter((e) => e.transportadoraId === t.id).length),
      t.ativo ? selo("Ativa", "ok") : selo("Inativa"),
      podeReg() ? `<a class="botao secundario pequeno" href="#/gestao/transportes/transportadoras?editar=${t.id}">Editar</a> <button class="botao secundario pequeno" data-acao="f2-alternar-transportadora" data-id="${t.id}">${t.ativo ? "Inativar" : "Reativar"}</button>` : "",
    ]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic(ed ? "Pencil" : "Plus")} ${ed ? "Editar transportadora" : "Nova transportadora"}</h2>${form}</section><section class="cartao"><h2>${ic("Building2")} Cadastradas</h2>${tabela(["Nome", "Modal", "CNPJ", "Veículos", "Entregas", "Situação", ""], linhas, "Nenhuma transportadora.")}</section></div>`;
  }
  function telaVeiculos(params: URLSearchParams) {
    const ed = veiculoPorId(b(), params.get("editar") ?? undefined);
    const ativas = b().transportadoras.filter((t) => t.ativo);
    const form = !podeReg()
      ? `<p class="suave">Seu perfil não cadastra.</p>`
      : !ativas.length
        ? `<p class="suave">Cadastre antes uma <a href="#/gestao/transportes/transportadoras">transportadora</a> (ou a frota própria).</p>`
        : `<form data-gform="f2-veiculo" ${ed ? `data-id="${ed.id}"` : ""} novalidate>${campo("transportadoraId", "Transportadora", selecao("transportadoraId", opt("", "Escolha…") + ativas.map((t) => opt(t.id, `${t.nome} (${MODAIS[t.modal]})`, ed?.transportadoraId)).join("")))}${campo("identificacao", "Placa ou identificação", entrada("identificacao", 'maxlength="20" style="text-transform:uppercase"', ed?.identificacao), "Rodoviário: placa ABC1D23 ou ABC-1234.")}<div class="grade g2">${campo("tipo", "Tipo", entrada("tipo", 'maxlength="40" placeholder="Caminhão toco, van, barco de apoio…"', ed?.tipo))}${campo("capacidadeKg", "Capacidade de carga", entrada("capacidadeKg", 'inputmode="decimal"', numTxt(ed?.capacidadeKg)), "", "kg")}</div>${erroForm}<div class="acoes">${botaoEnviar(ed ? "Salvar alterações" : "Cadastrar veículo")}${ed ? `<a class="botao secundario" href="#/gestao/transportes/veiculos">Cancelar</a>` : ""}</div></form>`;
    const linhas = b().veiculos.map((v) => [`<b>${esc(v.identificacao)}</b>`, esc(v.tipo), `${num(v.capacidadeKg, 0)} kg`, esc(transportadoraPorId(b(), v.transportadoraId)?.nome ?? "—"), v.ativo ? selo("Ativo", "ok") : selo("Inativo"), podeReg() ? `<a class="botao secundario pequeno" href="#/gestao/transportes/veiculos?editar=${v.id}">Editar</a> <button class="botao secundario pequeno" data-acao="f2-alternar-veiculo" data-id="${v.id}">${v.ativo ? "Inativar" : "Reativar"}</button>` : ""]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic(ed ? "Pencil" : "Plus")} ${ed ? "Editar veículo" : "Novo veículo"}</h2>${form}</section><section class="cartao"><h2>${ic("Truck")} Frota</h2>${tabela(["Identificação", "Tipo", "Capacidade", "Transportadora", "Situação", ""], linhas, "Nenhum veículo.")}</section></div>`;
  }

  function telaNovaEntrega(params: URLSearchParams) {
    if (!podeReg()) return "";
    const ativas = b().transportadoras.filter((t) => t.ativo);
    if (!ativas.length) return `<section class="cartao" style="max-width:720px"><p>Antes de registrar entregas, cadastre a <a href="#/gestao/transportes/transportadoras">transportadora</a> (ou a frota própria) e, se quiser controlar a capacidade, os <a href="#/gestao/transportes/veiculos">veículos</a>.</p></section>`;
    const livres = b().romaneios.filter((ro) => !b().entregas.some((e) => e.romaneioId === ro.id && e.situacao !== "nao-entregue"));
    const romId = params.get("romaneio") ?? "";
    const rom = livres.find((r) => r.id === romId);
    const clientes = rom ? [...new Set(rom.pedidos.map((id) => b().pedidosSaida.find((p) => p.id === id)?.cliente).filter(Boolean))].join(", ") : "";
    const peso = rom ? pesoDoRomaneio(b(), rom.id) : undefined;
    const transpSugerida = rom ? ativas.find((t) => t.nome.toLowerCase() === rom.transportadora.toLowerCase())?.id : undefined;
    const amanha = new Date(Date.now() + 86_400_000);
    const veics = b().veiculos.filter((v) => v.ativo && transportadoraPorId(b(), v.transportadoraId)?.ativo);
    return `<section class="cartao" style="max-width:820px"><form data-gform="f2-entrega" novalidate>
      ${campo("romaneioId", "Romaneio", selecao("romaneioId", opt("", "Entrega avulsa (sem romaneio)") + livres.map((r) => opt(r.id, `${r.numero} · ${r.pedidos.length} pedido(s) · ${dt(r.data)}`, romId)).join("")), "Escolha o romaneio para trazer destino, pedidos e peso.")}
      ${campo("destino", "Destino", entrada("destino", 'maxlength="120"', clientes))}
      <div class="grade g2">${campo("transportadoraId", "Transportadora", selecao("transportadoraId", opt("", "Escolha…") + ativas.map((t) => opt(t.id, t.nome, transpSugerida)).join("")))}${campo("veiculoId", "Veículo (opcional)", selecao("veiculoId", opt("", "Não informar") + veics.map((v) => opt(v.id, `${v.identificacao} · ${v.tipo} (${transportadoraPorId(b(), v.transportadoraId)?.nome ?? ""})`)).join("")), "Precisa ser da transportadora escolhida.")}</div>
      <div class="grade g3">${campo("prazoEntrega", "Prazo combinado de entrega", `<input id="g-prazoEntrega" name="prazoEntrega" type="datetime-local" value="${dataLocal(amanha)}T10:00" />`)}${campo("pesoKg", "Peso (opcional)", entrada("pesoKg", 'inputmode="decimal"', numTxt(peso)), rom && peso === undefined ? "Algum pedido do romaneio está sem peso." : "", "kg")}${campo("distanciaKm", "Distância (opcional)", entrada("distanciaKm", 'inputmode="decimal"'), "", "km")}</div>
      <h3>Custos</h3><div class="grade g3">${campo("frete", "Frete", entrada("frete", 'inputmode="decimal"', "0"), "", "R$")}${campo("pedagio", "Pedágio", entrada("pedagio", 'inputmode="decimal"', "0"), "", "R$")}${campo("outros", "Outros (taxas, diárias)", entrada("outros", 'inputmode="decimal"', "0"), "", "R$")}</div>
      <p class="suave pequeno">Para estimar o frete-peso com cubagem e ad valorem, use a <a href="#/ferramentas/calculadoras/frete">calculadora de frete</a>.</p>
      ${erroForm}<div class="acoes">${botaoEnviar("Registrar saída da entrega", "Truck")}</div></form></section>`;
  }

  function fichaEntrega(id: string) {
    const e = b().entregas.find((x) => x.id === id);
    if (!e) return { html: cabecalho("Entrega não encontrada", "", [["/gestao/transportes", "Transportes"]]) };
    const t = transportadoraPorId(b(), e.transportadoraId);
    const v = veiculoPorId(b(), e.veiculoId);
    const rom = b().romaneios.find((r) => r.id === e.romaneioId);
    const peds = e.pedidos.map((pid) => b().pedidosSaida.find((p) => p.id === pid)).filter((p): p is NonNullable<typeof p> => !!p);
    const oc = b().ocorrencias.filter((o) => o.ref?.tipo === "entrega" && o.ref.id === e.id);
    let passo = "";
    if (e.situacao === "em-transito" && podeReg()) {
      passo = `<div class="grade g2" style="margin-top:16px"><section class="cartao"><h2>${ic("PackageCheck")} Confirmar entrega</h2><form data-gform="f2-confirmar" data-id="${e.id}" novalidate>
        <div class="grade g2">${campo("entregueEm", "Entregue em", `<input id="g-entregueEm" name="entregueEm" type="datetime-local" value="${agoraLocal()}" />`)}${campo("recebedor", "Quem recebeu", entrada("recebedor", 'maxlength="80"'))}</div>
        <fieldset class="campo" data-campo="completa"><legend>Chegou completa e sem avaria?</legend><label class="opcao-q"><input type="radio" name="completa" value="sim" checked /><span>Sim</span></label><label class="opcao-q"><input type="radio" name="completa" value="nao" /><span>Não (gera ocorrência)</span></label></fieldset>
        ${campo("problema", "Problema (se não chegou completa)", selecao("problema", opt("", "—") + Object.entries(PROBLEMAS_ENTREGA).map(([k, r]) => opt(k, r!)).join("")))}${campo("observacao", "Observação", area("observacao", "", 2, 300))}${erroForm}${botaoEnviar("Confirmar entrega")}</form></section>
        <section class="cartao"><h2>${ic("CircleX")} Não entregue</h2><p class="suave pequeno">Recusa, extravio ou outro motivo. Se a carga voltar, registre a devolução em Distribuição.</p><form data-gform="f2-nao-entregue" data-id="${e.id}" novalidate>${campo("motivo", "Motivo", selecao("motivo", Object.entries(MOTIVOS_NAO_ENTREGA).map(([k, r]) => opt(k, r!)).join("")))}${campo("descricao", "O que aconteceu", area("descricao", "", 2, 300))}${erroForm}<button class="botao perigo" type="submit">Registrar não entrega</button></form></section></div>`;
    }
    const custoForm = podeAprov()
      ? `<details style="margin-top:12px"><summary>Corrigir custos</summary><form data-gform="f2-custo" data-id="${e.id}" novalidate><div class="grade g3">${campo("frete", "Frete", entrada("frete", 'inputmode="decimal"', numTxt(e.custo.frete)), "", "R$")}${campo("pedagio", "Pedágio", entrada("pedagio", 'inputmode="decimal"', numTxt(e.custo.pedagio)), "", "R$")}${campo("outros", "Outros", entrada("outros", 'inputmode="decimal"', numTxt(e.custo.outros)), "", "R$")}</div>${erroForm}${botaoEnviar("Salvar custos", "Save")}</form><p class="suave pequeno">A correção fica registrada nas atividades, com o valor anterior.</p></details>`
      : "";
    const temDev = peds.some((p) => p.situacao === "expedido") && e.situacao !== "em-transito" && podeReg();
    return {
      html:
        cabecalho(`Entrega ${e.numero}`, `${e.destino} · prazo ${h.prazoTxt(e.prazoEntrega)}`, [["/", "Início"], ["/gestao/transportes", "Transportes"]], temDev ? `<a class="botao secundario" href="#/gestao/distribuicao/devolucoes?pedido=${peds[0]!.id}">${ic("Undo2")} Registrar devolução</a>` : "") +
        faixaDemo() +
        `<div class="filtros">${seloEntrega(e)}${rom ? chipLink(`/gestao/expedicao/romaneios/${rom.id}`, `Romaneio ${rom.numero}`) : ""}${peds.map((p) => chipLink(`/gestao/expedicao/${p.id}`, `Pedido ${p.numero}`)).join("")}</div>
        <div class="grade g2"><section class="cartao"><h2>${ic("Truck")} Transporte</h2><ul class="lista"><li>${ic("Building2")}<span style="flex:1">Transportadora</span><b>${esc(t?.nome ?? "—")}</b></li><li>${ic("Truck")}<span style="flex:1">Veículo</span><b>${esc(v ? `${v.identificacao} · ${v.tipo}` : "—")}</b></li><li>${ic("Clock")}<span style="flex:1">Saída</span><b>${dt(e.data)}</b></li><li>${ic("CalendarClock")}<span style="flex:1">Prazo</span><b>${h.prazoTxt(e.prazoEntrega)}</b></li><li>${ic("PackageCheck")}<span style="flex:1">Entregue em</span><b>${dt(e.entregueEm)}</b></li><li>${ic("User")}<span style="flex:1">Recebedor</span><b>${esc(e.recebedor ?? "—")}</b></li><li>${ic("Weight")}<span style="flex:1">Peso</span><b>${e.pesoKg ? `${num(e.pesoKg, 1)} kg` : "—"}</b></li><li>${ic("Route")}<span style="flex:1">Distância</span><b>${e.distanciaKm ? `${num(e.distanciaKm, 1)} km` : "—"}</b></li></ul>${e.observacao ? `<p class="suave">Observação: ${esc(e.observacao)}</p>` : ""}</section>
        <section class="cartao"><h2>${ic("Wallet")} Custos</h2>${tabela(["Item", "Valor"], [["Frete", reais(e.custo.frete)], ["Pedágio", reais(e.custo.pedagio)], ["Outros", reais(e.custo.outros)], ["<b>Total</b>", `<b>${reais(custoTotal(e.custo))}</b>`], ["Por kg", e.pesoKg ? reais(custoTotal(e.custo) / e.pesoKg) : "—"], ["Por km", e.distanciaKm ? reais(custoTotal(e.custo) / e.distanciaKm) : "—"]])}${custoForm}</section></div>` +
        passo +
        (oc.length ? `<section class="cartao" style="margin-top:16px"><h2>${ic("CircleAlert")} Ocorrências desta entrega</h2>${tabelaOcorrencias(oc)}</section>` : ""),
      titulo: e.numero,
    };
  }

  function telaCustos(params: URLSearchParams) {
    const p = h.lerPeriodo(params);
    const r = resumoTransportes(b(), p, agora());
    const saidas = b().entregas.filter((e) => e.data.slice(0, 10) >= p.inicio && e.data.slice(0, 10) <= p.fim);
    return (
      h.formPeriodo("/gestao/transportes/custos", p) +
      `<section class="grade g4" style="margin-bottom:16px">
        ${h.cartaoKpi(`${ic("Wallet")} Custo total`, reais(r.custoTotal), `${r.saidas} entrega(s) que saíram no período`, "--destaque", "/gestao/transportes/custos")}
        ${h.cartaoKpi(`${ic("Truck")} Custo por entrega`, reais(r.custoPorEntrega), "custo total ÷ entregas", "--primaria", "/ferramentas/calculadoras/custo-de-transporte")}
        ${h.cartaoKpi(`${ic("Weight")} Custo por kg`, reais(r.custoPorKg), "só entregas com peso informado", "--primaria", "/ferramentas/calculadoras/custo-de-transporte")}
        ${h.cartaoKpi(`${ic("Route")} Custo por km`, reais(r.custoPorKm), "só entregas com distância informada", "--primaria", "/ferramentas/calculadoras/custo-de-transporte")}
      </section>
      <section class="grade g3" style="margin-bottom:16px">
        ${h.cartaoKpi(`${ic("Clock")} OTD de entrega`, pct(r.otd), `${r.noPrazo} de ${r.encerradas} encerradas no prazo`, r.otd === undefined ? "--borda" : r.otd >= 95 ? "--ok" : "--atencao", "/ferramentas/indicadores/otd")}
        ${h.cartaoKpi(`${ic("BadgeCheck")} OTIF`, pct(r.otif), `${r.perfeitas} no prazo e completas · ${r.completas} completas`, r.otif === undefined ? "--borda" : "--primaria", "/ferramentas/indicadores/otif")}
        ${h.cartaoKpi(`${ic("CircleX")} Não entregues`, String(r.naoEntregues), "recusas, extravios e outros", r.naoEntregues ? "--critico" : "--ok", "/gestao/transportes/ocorrencias")}
      </section>
      <section class="cartao" style="margin-bottom:16px"><h2>${ic("Building2")} Por transportadora</h2>${tabela(["Transportadora", "Entregas encerradas", "No prazo", "OTD", "Custo no período", "Custo médio"], r.porTransportadora.map((x) => [esc(x.nome), String(x.entregas), String(x.noPrazo), pct(x.otd), reais(x.custo), reais(x.custoMedio)]), "Sem entregas no período.")}</section>
      <section class="cartao"><h2>${ic("Table")} Entregas do período</h2>${tabela(["Entrega", "Destino", "Peso", "Distância", "Custo", "Situação"], saidas.map((e) => [`<a href="#/gestao/transportes/${e.id}">${esc(e.numero)}</a>`, esc(e.destino), e.pesoKg ? `${num(e.pesoKg, 1)} kg` : "—", e.distanciaKm ? `${num(e.distanciaKm, 1)} km` : "—", reais(custoTotal(e.custo)), seloEntrega(e)]), "Nenhuma entrega saiu no período.")}
      <ul class="interpretacao suave pequeno"><li>OTD e OTIF usam as entregas encerradas no período; “não entregue” conta como falha. Fórmulas das calculadoras <a href="#/ferramentas/calculadoras/otd">OTD</a> e <a href="#/ferramentas/calculadoras/otif">OTIF</a>.</li><li>Custos somam frete, pedágio e outros lançados em cada entrega. A planilha completa está em <a href="#/relatorios/exportacoes">Exportações</a>.</li></ul></section>`
    );
  }

  // ================================================================ DISTRIBUIÇÃO
  function paginaDistribuicao(sub: string, params: URLSearchParams) {
    const topo = (t: string, st: string, acoes = "") => cabecalho(t, st, [["/", "Início"], ["/gestao/distribuicao", "Distribuição"]], acoes) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/distribuicao", a, [["", "Pedidos de ponta a ponta"], ["devolucoes", "Devoluções"], ["ocorrencias", "Ocorrências"]]);
    if (sub === "devolucoes") return { html: topo("Devoluções", "O que voltou do cliente. Em bom estado, volta ao estoque com movimento rastreável; avariado, fica fora do saldo.") + tabs("devolucoes") + telaDevolucoes(params) };
    if (sub === "ocorrencias") {
      const oc = b().ocorrencias.filter((o) => o.ref?.tipo === "entrega" || o.ref?.tipo === "devolucao" || o.ref?.tipo === "expedicao");
      return { html: topo("Ocorrências da distribuição", "Rupturas e atrasos na expedição, problemas na entrega e devoluções.") + tabs("ocorrencias") + `<section class="cartao">${tabelaOcorrencias(oc)}</section>` };
    }
    const f = funilDistribuicao(b());
    const p = h.lerPeriodo(new URLSearchParams());
    const dev = taxaDevolucao(b(), p);
    const r = resumoTransportes(b(), p, agora());
    const etapaTom: Record<string, string> = { "a-expedir": "destaque", "aguardando-transporte": "atencao", "em-transito": "destaque", entregue: "ok", "nao-entregue": "critico", cancelado: "" };
    const filtro = params.get("etapa") ?? "";
    const pedidos = b()
      .pedidosSaida.filter((x) => !filtro || etapaDoPedido(b(), x) === filtro)
      .sort((x, y) => y.data.localeCompare(x.data));
    const linhas = pedidos.map((x) => {
      const et = etapaDoPedido(b(), x);
      const e = entregasDoPedido(b(), x.id)[0];
      const devs = b().devolucoes.filter((d) => d.pedidoId === x.id).length;
      return [`<a href="#/gestao/expedicao/${x.id}"><b>${esc(x.numero)}</b></a>`, esc(x.cliente), h.prazoTxt(x.prazo), selo(ETAPAS_DISTRIBUICAO[et], etapaTom[et]), e ? `<a href="#/gestao/transportes/${e.id}">${esc(e.numero)}</a>` : "—", devs ? selo(`${devs} devolução(ões)`, "atencao") : ""];
    });
    const cartaoEtapa = (k: keyof typeof ETAPAS_DISTRIBUICAO, icone: string) => `<a class="chip" role="button" aria-pressed="${filtro === k}" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none" href="#/gestao/distribuicao${filtro === k ? "" : `?etapa=${k}`}">${ic(icone)} ${esc(ETAPAS_DISTRIBUICAO[k])} <b>${f.etapas[k]}</b></a>`;
    return {
      html:
        topo("Distribuição", "Cada pedido, da expedição até a mão do cliente. Pedidos e romaneios vêm da Expedição; entregas, de Transportes.", podeReg() ? `<a class="botao secundario" href="#/gestao/expedicao/novo">${ic("Plus")} Novo pedido</a>` : "") +
        tabs("") +
        `<section class="grade g3" style="margin-bottom:16px">
          ${h.cartaoKpi(`${ic("BadgeCheck")} OTIF (90 dias)`, pct(r.otif), `${r.perfeitas} de ${r.encerradas} entregas no prazo e completas`, r.otif === undefined ? "--borda" : "--primaria", "/ferramentas/indicadores/otif")}
          ${h.cartaoKpi(`${ic("Undo2")} Taxa de devolução (90 dias)`, pct(dev.percentual), `${dev.devolvidos} de ${dev.entregues} pedidos entregues`, dev.devolvidos ? "--atencao" : "--ok", "/gestao/distribuicao/devolucoes")}
          ${h.cartaoKpi(`${ic("Truck")} Em trânsito agora`, String(f.etapas["em-transito"]), `${f.etapas["aguardando-transporte"]} expedido(s) sem entrega registrada`, f.etapas["aguardando-transporte"] ? "--atencao" : "--destaque", "/gestao/transportes")}
        </section>
        <nav class="filtros" aria-label="Filtrar por etapa">${cartaoEtapa("a-expedir", "PackageOpen")}${cartaoEtapa("aguardando-transporte", "Clock")}${cartaoEtapa("em-transito", "Truck")}${cartaoEtapa("entregue", "PackageCheck")}${cartaoEtapa("nao-entregue", "CircleX")}${cartaoEtapa("cancelado", "Ban")}</nav>
        <section class="cartao">${tabela(["Pedido", "Cliente", "Prazo de saída", "Etapa", "Entrega", ""], linhas, filtro ? "Nenhum pedido nesta etapa." : "Nenhum pedido.")}</section>`,
    };
  }

  function telaDevolucoes(params: URLSearchParams) {
    const expedidos = b().pedidosSaida.filter((p) => p.situacao === "expedido");
    const sel = expedidos.find((p) => p.id === params.get("pedido"));
    let form = `<p class="suave">Seu perfil não registra.</p>`;
    if (podeReg())
      form = !expedidos.length
        ? `<p class="suave">Nenhum pedido expedido ainda.</p>`
        : `<form data-gform="f2-devolucao" novalidate>${campo("pedidoId", "Pedido", selecao("pedidoId", opt("", "Escolha o pedido expedido…") + expedidos.map((p) => opt(p.id, `${p.numero} · ${p.cliente}`, sel?.id)).join("")))}
        ${
          sel
            ? `<p class="suave pequeno">Itens enviados e quanto ainda pode voltar:</p>${tabela(
                ["Produto", "Enviado", "Já devolvido", "Devolver agora"],
                sel.itens.map((i, k) => [esc(nomeProduto(b(), i.produtoId)), num(i.quantidade), num(devolvido(b(), sel.id, i.produtoId)), `<input type="hidden" name="p${k}" value="${i.produtoId}" /><input class="entrada-tabela" name="q${k}" inputmode="decimal" aria-label="Devolver de ${esc(nomeProduto(b(), i.produtoId))}" placeholder="0" />`]),
              )}`
            : `<p class="suave pequeno">Escolha o pedido para ver os itens.</p>`
        }
        <div class="grade g2">${campo("motivo", "Motivo", selecao("motivo", Object.entries(MOTIVOS_DEVOLUCAO).map(([k, r]) => opt(k, r)).join("")))}${campo("destino", "Destino do material", selecao("destino", Object.entries(DESTINOS_DEVOLUCAO).map(([k, r]) => opt(k, r)).join("")))}</div>
        ${campo("enderecoId", "Endereço (se voltar ao estoque)", selecao("enderecoId", opt("", "Escolha o endereço…") + b().enderecos.filter((e) => e.ativo).map((e) => opt(e.id, e.codigo)).join("")))}${campo("observacao", "Observação", area("observacao", "", 2, 300))}${erroForm}${sel ? botaoEnviar("Registrar devolução", "Undo2") : ""}</form>`;
    const linhas = b().devolucoes.map((d) => [esc(d.numero), dt(d.data), (() => {
      const p = b().pedidosSaida.find((x) => x.id === d.pedidoId);
      return p ? `<a href="#/gestao/expedicao/${p.id}">${esc(p.numero)}</a>` : "—";
    })(), esc(d.cliente), esc(MOTIVOS_DEVOLUCAO[d.motivo]), d.itens.map((i) => `${num(i.quantidade)} × ${esc(nomeProduto(b(), i.produtoId))}`).join("<br>"), d.destino === "estoque" ? selo(`Estoque · ${enderecoPorId(b(), d.enderecoId ?? "")?.codigo ?? ""}`, "ok") : selo("Avaria", "critico")]);
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("Undo2")} Nova devolução</h2>${form}</section><section class="cartao"><h2>${ic("History")} Registradas</h2>${tabela(["Nº", "Data", "Pedido", "Cliente", "Motivo", "Itens", "Destino"], linhas, "Nenhuma devolução.")}</section></div>`;
  }

  // ================================================================ PLANEJAMENTO OPERACIONAL
  const NOMES_RECURSO: Record<Recurso, string> = { expedicoes: "Expedições (pedidos a sair)", recebimentos: "Recebimentos previstos", entregas: "Entregas a concluir" };
  function paginaPlanejamento(sub: string, params: URLSearchParams) {
    const topo = (t: string, st: string) => cabecalho(t, st, [["/", "Início"], ["/gestao/planejamento", "Planejamento"]]) + faixaDemo() + semPermissaoRegistro();
    const tabs = (a: string) => abas("/gestao/planejamento", a, [["", "Metas"], ["capacidade", "Carga × capacidade"], ["acoes", "Plano de ação (5W2H)"]]);
    if (sub === "capacidade") return { html: topo("Carga × capacidade", "O trabalho previsto para os próximos 7 dias comparado com o que a equipe consegue fazer por dia.") + tabs("capacidade") + telaCapacidade() };
    if (sub === "acoes") return { html: topo("Plano de ação (5W2H)", "O quê, por quê, onde, quem, quando, como e quanto custa. Ligue a ação à ocorrência que ela resolve.") + tabs("acoes") + telaAcoes(params) };
    return { html: topo("Metas dos indicadores", "Defina a meta e a tolerância de cada indicador e acompanhe o resultado com os dados da operação.") + tabs("") + telaMetas(params) };
  }
  function telaMetas(params: URLSearchParams) {
    const hoje = new Date();
    const p = params.get("de") ? h.lerPeriodo(params) : { inicio: dataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), fim: dataLocal(hoje) };
    const tom = { ok: "--ok", atencao: "--atencao", critico: "--critico", "sem-dados": "--borda" } as const;
    const rot = { ok: "Dentro da meta", atencao: "Fora da meta, dentro da tolerância", critico: "Fora da tolerância", "sem-dados": "Sem dados no período" } as const;
    const cartoes = (Object.keys(INDICADORES_META) as IndicadorMeta[]).map((ind) => {
      const info = INDICADORES_META[ind];
      const meta = b().metas.find((m) => m.indicador === ind);
      const v = valorIndicador(b(), ind, p, agora());
      const fmt = (x?: number) => (info.unidade === "%" ? pct(x) : reais(x));
      const sit = meta ? avaliarMeta(meta, v) : undefined;
      const nota = meta ? `Meta: ${info.sentido === "maior" ? "≥" : "≤"} ${fmt(meta.alvo)} (tolerância ${info.unidade === "%" ? `${formatarNumero(meta.tolerancia, 1)} p.p.` : reais(meta.tolerancia)}) · ${rot[sit!]}` : "Sem meta definida";
      const acao = meta && (sit === "atencao" || sit === "critico") && podeReg() ? `<a class="botao secundario pequeno" style="margin-top:8px" href="#/gestao/planejamento/acoes?origem=${encodeURIComponent(`Meta: ${info.titulo}`)}">${ic("ListTodo")} Criar ação</a>` : "";
      return `<div class="cartao indicador" style="--faixa:var(${sit ? tom[sit] : "--borda"})"><div class="rotulo">${esc(info.titulo)}</div><div class="valor">${fmt(v)}</div><div class="suave pequeno">${esc(nota)}</div><div class="suave pequeno">${esc(info.explica)}</div>${acao}</div>`;
    });
    const form = podeAprov()
      ? `<section class="cartao" style="max-width:720px;margin-top:16px"><h2>${ic("Target")} Definir meta</h2><form data-gform="f2-meta" novalidate>${campo("indicador", "Indicador", selecao("indicador", (Object.keys(INDICADORES_META) as IndicadorMeta[]).map((k) => opt(k, `${INDICADORES_META[k].titulo} (${INDICADORES_META[k].sentido === "maior" ? "quanto maior, melhor" : "quanto menor, melhor"})`)).join("")))}<div class="grade g2">${campo("alvo", "Meta", entrada("alvo", 'inputmode="decimal"'), "Em % ou R$, conforme o indicador.")}${campo("tolerancia", "Tolerância", entrada("tolerancia", 'inputmode="decimal"', "0"), "Quanto pode ficar fora da meta antes de virar crítico (pontos percentuais ou R$).")}</div>${erroForm}${botaoEnviar("Salvar meta", "Target")}</form>
        ${b().metas.length ? `<h3 style="margin-top:16px">Metas definidas</h3><ul class="lista">${b().metas.map((m) => `<li>${ic("Target")}<span style="flex:1">${esc(INDICADORES_META[m.indicador].titulo)}: ${INDICADORES_META[m.indicador].unidade === "%" ? pct(m.alvo) : reais(m.alvo)}</span><button class="botao secundario pequeno" data-acao="f2-remover-meta" data-ind="${m.indicador}">Remover</button></li>`).join("")}</ul>` : ""}<p class="suave pequeno">As metas são da sua empresa: a plataforma não sugere valores. Use o histórico em <a href="#/relatorios/indicadores">Evolução dos indicadores</a> como referência.</p></section>`
      : `<p class="suave pequeno" style="margin-top:12px">Só perfis com permissão de aprovar definem metas.</p>`;
    return h.formPeriodo("/gestao/planejamento", p) + `<section class="grade g3">${cartoes.join("")}</section>` + form;
  }
  function telaCapacidade() {
    const cap = b().capacidade;
    const dias = cargaPrevista(b(), hojeLocal(), 7);
    const cel = (d: (typeof dias)[number], r: Recurso) => {
      const c = d.carga[r];
      const u = d.utilizacao[r];
      const garg = d.gargalos.includes(r);
      const atras = d.atrasados[r] ? ` <small class="suave">(${d.atrasados[r]} atrasado${d.atrasados[r] > 1 ? "s" : ""})</small>` : "";
      return `${garg ? selo(`${c} · gargalo`, "critico") : u !== undefined && c > 0 && u >= 100 ? selo(`${c} · no limite`, "atencao") : `<b>${c}</b>`}${atras}${u !== undefined && c > 0 ? `<div class="suave pequeno">${formatarNumero(u, 0)}% da capacidade</div>` : ""}`;
    };
    const semana = dias.map((d, i) => [`<b>${i === 0 ? "Hoje" : new Date(`${d.data}T12:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</b>`, cel(d, "expedicoes"), cel(d, "recebimentos"), cel(d, "entregas")]);
    const gargalos = dias.filter((d) => d.gargalos.length);
    const form = podeAprov()
      ? `<form data-gform="f2-capacidade" novalidate><div class="grade g3">${campo("expedicoesDia", "Pedidos expedidos por dia", entrada("expedicoesDia", 'inputmode="numeric"', String(cap?.expedicoesDia ?? "")))}${campo("recebimentosDia", "Recebimentos por dia", entrada("recebimentosDia", 'inputmode="numeric"', String(cap?.recebimentosDia ?? "")))}${campo("entregasDia", "Entregas concluídas por dia", entrada("entregasDia", 'inputmode="numeric"', String(cap?.entregasDia ?? "")))}</div>${erroForm}${botaoEnviar("Salvar capacidade", "Save")}</form><p class="suave pequeno">Informe 0 para não acompanhar um recurso. Use a <a href="#/ferramentas/calculadoras/produtividade-operacional">calculadora de produtividade</a> para estimar quanto a equipe faz por dia.</p>`
      : `<p class="suave pequeno">Só perfis com permissão de aprovar alteram a capacidade.</p>`;
    return `${gargalos.length ? `<div class="aviso critico" style="margin-bottom:16px">${ic("TriangleAlert")}<span><b>Gargalo previsto:</b> ${gargalos.map((d) => `${dia(d.data)} (${d.gargalos.map((r) => NOMES_RECURSO[r].split(" ")[0]!.toLowerCase()).join(", ")})`).join("; ")}. Antecipe trabalho, reforce a equipe ou renegocie prazos.</span></div>` : ""}
      <div class="calc-layout"><section class="cartao"><h2>${ic("Gauge")} Capacidade diária</h2>${cap ? "" : `<p class="aviso atencao">${ic("Info")}<span>Capacidade não informada: a tabela mostra só a carga.</span></p>`}${form}</section>
      <section class="cartao"><h2>${ic("CalendarRange")} Próximos 7 dias</h2>${tabela(["Dia", NOMES_RECURSO.expedicoes, NOMES_RECURSO.recebimentos, NOMES_RECURSO.entregas], semana)}
      <ul class="interpretacao suave pequeno"><li>Expedições: pedidos abertos, separados ou conferidos, pela data do prazo de saída.</li><li>Recebimentos: pedidos de compra abertos ou parciais, pela previsão de chegada.</li><li>Entregas: entregas em trânsito, pelo prazo combinado.</li><li>O que já venceu entra em “Hoje”, como atrasado. Gargalo = carga maior que a capacidade do dia.</li></ul></section></div>`;
  }
  function telaAcoes(params: URLSearchParams) {
    const hoje = hojeLocal();
    const ocAbertas = b().ocorrencias.filter((o) => o.situacao === "aberta");
    const ocSel = params.get("ocorrencia") ?? "";
    const origem = params.get("origem") ?? "";
    const oque = params.get("oque") ?? "";
    const form = podeReg()
      ? `<form data-gform="f2-acao" novalidate>${origem ? `<input type="hidden" name="origem" value="${esc(origem)}" /><p class="selo destaque">Origem: ${esc(origem)}</p>` : ""}
      ${campo("oque", "O quê (a ação)", entrada("oque", 'maxlength="160"', oque))}${campo("porque", "Por quê (o motivo)", entrada("porque", 'maxlength="200"'))}
      <div class="grade g2">${campo("onde", "Onde", entrada("onde", 'maxlength="80"'))}${campo("quem", "Quem (responsável)", entrada("quem", 'maxlength="80"'))}</div>
      <div class="grade g2">${campo("quando", "Quando (prazo)", `<input id="g-quando" name="quando" type="date" value="${dataLocal(new Date(Date.now() + 7 * 86_400_000))}" />`)}${campo("quanto", "Quanto custa (opcional)", entrada("quanto", 'inputmode="decimal"'), "", "R$")}</div>
      ${campo("como", "Como (passos)", area("como", "", 2, 300))}${campo("ocorrenciaId", "Ocorrência que a ação resolve (opcional)", selecao("ocorrenciaId", opt("", "Nenhuma") + ocAbertas.map((o) => opt(o.id, `${o.numero} · ${o.descricao.slice(0, 60)}`, ocSel)).join("")))}${erroForm}${botaoEnviar("Incluir no plano", "ListTodo")}</form>`
      : `<p class="suave">Seu perfil não registra.</p>`;
    const ordem: Record<Acao["situacao"], number> = { "a-fazer": 0, "em-andamento": 1, concluida: 2, cancelada: 3 };
    const linhas = [...b().acoes]
      .sort((x, y) => ordem[x.situacao] - ordem[y.situacao] || x.quando.localeCompare(y.quando))
      .map((a) => {
        const atras = acaoAtrasada(a, hoje);
        const tomSit = a.situacao === "concluida" ? "ok" : a.situacao === "cancelada" ? "" : atras ? "critico" : a.situacao === "em-andamento" ? "destaque" : "atencao";
        const oc = b().ocorrencias.find((o) => o.id === a.ocorrenciaId);
        const botoes =
          podeReg() && (a.situacao === "a-fazer" || a.situacao === "em-andamento")
            ? `${a.situacao === "a-fazer" ? `<button class="botao secundario pequeno" data-acao="f2-acao-situacao" data-id="${a.id}" data-sit="em-andamento">Iniciar</button> ` : ""}<button class="botao secundario pequeno" data-acao="f2-acao-situacao" data-id="${a.id}" data-sit="concluida">Concluir</button>${podeAprov() ? ` <button class="botao secundario pequeno" data-acao="f2-acao-situacao" data-id="${a.id}" data-sit="cancelada">Cancelar</button>` : ""}`
            : "";
        return [
          `<b>${esc(a.numero)}</b>`,
          `<b>${esc(a.oque)}</b><div class="suave pequeno">Por quê: ${esc(a.porque)}${a.como ? ` · Como: ${esc(a.como)}` : ""}${a.onde ? ` · Onde: ${esc(a.onde)}` : ""}</div>${a.origem ? `<div class="suave pequeno">Origem: ${esc(a.origem)}</div>` : ""}${oc ? `<div class="suave pequeno">Ocorrência ${esc(oc.numero)} (${oc.situacao === "aberta" ? "aberta" : "resolvida"})</div>` : ""}`,
          esc(a.quem),
          `${dia(a.quando)}${atras ? `<div>${selo("Atrasada", "critico")}</div>` : ""}`,
          a.quanto !== undefined ? reais(a.quanto) : "—",
          selo(SITUACOES_ACAO[a.situacao], tomSit),
          botoes,
        ];
      });
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("Plus")} Nova ação</h2>${form}<p class="suave pequeno">Fonte do método 5W2H: ${esc(FONTES_FERRAMENTAS["5w2h"][0])}</p></section><section class="cartao"><h2>${ic("ListTodo")} Plano de ação</h2>${tabela(["Nº", "O quê", "Quem", "Quando", "Quanto", "Situação", ""], linhas, "Nenhuma ação no plano.")}<p class="suave pequeno">Concluir a ação não resolve a ocorrência automaticamente: confira o resultado e registre a solução em <a href="#/gestao/expedicao/ocorrencias">Ocorrências</a>.</p></section></div>`;
  }

  // ================================================================ FERRAMENTAS DE GESTÃO
  type InfoFerramenta = { tipo: TipoAnalise | "5w2h"; icone: string; titulo: string; uso: string };
  const FERRAMENTAS: InfoFerramenta[] = [
    { tipo: "abc", icone: "ChartColumnBig", titulo: "Curva ABC", uso: "Classifica itens pela importância (valor ou consumo) para decidir onde concentrar controle e contagem." },
    { tipo: "gut", icone: "ListOrdered", titulo: "Matriz GUT", uso: "Prioriza problemas por gravidade, urgência e tendência (notas de 1 a 5)." },
    { tipo: "ishikawa", icone: "Fish", titulo: "Diagrama de Ishikawa", uso: "Organiza as causas possíveis de um problema em 6 grupos (6M)." },
    { tipo: "5w2h", icone: "ListTodo", titulo: "5W2H (plano de ação)", uso: "Transforma a solução em ações com responsável, prazo e custo. Abre o plano de ação do Planejamento." },
    { tipo: "pdca", icone: "RefreshCw", titulo: "Ciclo PDCA", uso: "Conduz uma melhoria em 4 fases: planejar, executar, verificar e agir." },
    { tipo: "swot", icone: "LayoutGrid", titulo: "Análise SWOT", uso: "Forças, fraquezas, oportunidades e ameaças de uma operação ou decisão." },
  ];
  const podeFerr = () => h.pode("ferramentas:usar");
  const ctxFerr = (): Contexto => ({ ...h.ctx(), podeRegistrar: podeFerr() });
  /** Rascunho da curva ABC (calcular antes de salvar). */
  let rascunhoABC: { titulo: string; texto: string; a: number; b: number; id?: string } | undefined;

  function paginaFerramentasGestao(sub: string, params: URLSearchParams) {
    const [s1] = sub.split("/");
    const trilha: [string, string][] = [["/", "Início"], ["/ferramentas/gestao", "Ferramentas de gestão"]];
    const info = FERRAMENTAS.find((f) => f.tipo === s1);
    if (!info || info.tipo === "5w2h") {
      const linhas = b().analises.map((a) => [`<a href="#/ferramentas/gestao/${a.tipo}?id=${a.id}"><b>${esc(a.titulo)}</b></a>`, esc(NOMES_ANALISE[a.tipo]), dt(a.data), esc(a.usuario)]);
      return {
        html:
          cabecalho("Ferramentas de gestão", "Ferramentas clássicas da qualidade e da gestão, ligadas aos dados da operação e ao plano de ação.", [["/", "Início"]]) +
          faixaDemo() +
          `<div class="grade g3" style="margin-bottom:16px">${FERRAMENTAS.map((f) => `<a class="cartao card-calc" href="#${f.tipo === "5w2h" ? "/gestao/planejamento/acoes" : `/ferramentas/gestao/${f.tipo}`}"><div class="topo-card"><span class="selo destaque">${ic(f.icone)} Ferramenta</span></div><h2>${esc(f.titulo)}</h2><p class="suave">${esc(f.uso)}</p></a>`).join("")}</div>
          <section class="cartao"><h2>${ic("FolderOpen")} Análises salvas</h2>${tabela(["Título", "Ferramenta", "Atualizada em", "Por"], linhas, "Nenhuma análise salva.")}</section>`,
      };
    }
    const tipo = info.tipo as TipoAnalise;
    const salva = b().analises.find((a) => a.id === params.get("id") && a.tipo === tipo);
    const fontes = `<p class="suave pequeno">Referência: ${FONTES_FERRAMENTAS[tipo].map((f) => esc(f)).join(" · ")}</p>`;
    const acoesTopo = `${salva && podeFerr() ? `<button class="botao secundario" data-acao="f2-excluir-analise" data-id="${salva.id}">${ic("Trash2")} Excluir</button>` : ""}<button class="botao secundario" data-acao="g-imprimir">${ic("Printer")} Imprimir / PDF</button>${salva ? `<a class="botao secundario" href="#/ferramentas/gestao/${tipo}">${ic("Plus")} Nova</a>` : ""}`;
    const corpo = tipo === "abc" ? telaABC(salva) : tipo === "gut" ? telaGUT(salva) : tipo === "ishikawa" ? telaIshikawa(salva) : tipo === "pdca" ? telaPDCA(salva) : telaSWOT(salva);
    return { html: cabecalho(salva ? salva.titulo : info.titulo, info.uso, trilha, acoesTopo) + faixaDemo() + corpo + fontes, titulo: info.titulo };
  }
  const campoTitulo = (valor = "") => campo("titulo", "Título da análise", entrada("titulo", 'maxlength="80"', valor));
  const rodapeForm = (salva?: Analise) => `${erroForm}<div class="acoes">${podeFerr() ? botaoEnviar(salva ? "Salvar alterações" : "Salvar análise", "Save") : `<p class="suave">Seu perfil não salva análises.</p>`}</div>`;

  function parseLinhasABC(texto: string): ItemABC[] {
    return texto
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const k = l.lastIndexOf(";");
        return k < 0 ? { nome: l, valor: NaN } : { nome: l.slice(0, k).trim(), valor: ler(l.slice(k + 1)) };
      });
  }
  function telaABC(salva?: Analise) {
    const c = salva?.conteudo as { itens: ItemABC[]; a: number; b: number } | undefined;
    const r0 = rascunhoABC && rascunhoABC.id === salva?.id ? rascunhoABC : undefined;
    const texto = r0?.texto ?? (c ? c.itens.map((i) => `${i.nome}; ${numTxt(i.valor)}`).join("\n") : "");
    const a = r0?.a ?? c?.a ?? CORTES_PADRAO.a;
    const bb = r0?.b ?? c?.b ?? CORTES_PADRAO.b;
    const titulo = r0?.titulo ?? salva?.titulo ?? "";
    const res = texto ? curvaABC(parseLinhasABC(texto), { a, b: bb }) : undefined;
    let resultado = "";
    if (res && !res.ok) resultado = `<div class="aviso critico">${ic("CircleAlert")}<span>${esc(res.erro)}</span></div>`;
    if (res?.ok) {
      const tomCl = { A: "critico", B: "atencao", C: "ok" } as const;
      resultado = `<section class="grade g3" style="margin-bottom:12px">${(["A", "B", "C"] as const).map((k) => `<div class="cartao indicador" style="--faixa:var(--${tomCl[k]})"><div class="rotulo">Classe ${k}</div><div class="valor">${res.classes[k].itens} item(ns)</div><div class="suave pequeno">${formatarNumero(res.classes[k].pctItens, 1)}% dos itens · ${formatarNumero(res.classes[k].pctValor, 1)}% do valor</div></div>`).join("")}</section>
        ${tabela(["#", "Item", "Valor", "% do total", "% acumulado", "Classe"], res.linhas.map((l, k) => [String(k + 1), esc(l.nome), formatarNumero(l.valor, 2), `${formatarNumero(l.percentual, 2)}%`, `${formatarNumero(l.acumulado, 2)}%`, selo(l.classe, tomCl[l.classe])]))}
        <ul class="interpretacao suave pequeno"><li>Fórmula: % do item = valor ÷ total × 100; itens em ordem decrescente, com % acumulado.</li><li>Premissa: a classe vem do acumulado antes do item. Até ${formatarNumero(a, 0)}% → A; até ${formatarNumero(bb, 0)}% → B; o restante → C. Os cortes ${CORTES_PADRAO.a}/${CORTES_PADRAO.b} são uma convenção (princípio de Pareto) e podem ser ajustados.</li><li>Use: itens A pedem controle rigoroso e contagem frequente; C, controle simples.</li></ul>
        ${podeFerr() ? `<form data-gform="f2-abc-salvar" novalidate class="form-linha" style="margin-top:12px">${campoTitulo(titulo)}${botaoEnviar(salva ? "Salvar alterações" : "Salvar análise", "Save")}${erroForm}</form>` : ""}`;
    }
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("ChartColumnBig")} Dados</h2><form data-gform="f2-abc" ${salva ? `data-id="${salva.id}"` : ""} novalidate>
      ${campo("itens", "Itens: um por linha, no formato  nome; valor", area("itens", texto, 10, 40_000), "O valor pode ser consumo anual em R$ (preço × quantidade) ou quantidade. Ex.: Filtro hidráulico; 12500")}
      ${b().movimentos.some((m) => m.tipo === "saida") ? `<button class="botao secundario pequeno" type="button" data-acao="f2-abc-estoque">${ic("Boxes")} Usar as saídas do estoque (90 dias, em quantidade)</button>` : ""}
      <div class="grade g2" style="margin-top:12px">${campo("a", "Corte da classe A", entrada("a", 'inputmode="decimal"', numTxt(a)), "", "%")}${campo("b", "Corte da classe B", entrada("b", 'inputmode="decimal"', numTxt(bb)), "", "%")}</div><input type="hidden" name="titulo" value="${esc(titulo)}" />${erroForm}${botaoEnviar("Calcular a curva", "Calculator")}</form></section>
      <section class="cartao"><h2>${ic("Table")} Resultado</h2>${resultado || `<p class="suave">Informe os itens e calcule.</p>`}</section></div>`;
  }

  function linhaGUT(i?: ItemGUT) {
    const sel = (n: string, v?: number) => `<select name="${n}" aria-label="${n.toUpperCase()}">${[1, 2, 3, 4, 5].map((x) => `<option value="${x}"${x === (v ?? 3) ? " selected" : ""}>${x}</option>`).join("")}</select>`;
    return `<div class="linha-gut" data-gut><input name="problema" maxlength="160" placeholder="Problema" aria-label="Problema" value="${esc(i?.problema ?? "")}" />${sel("g", i?.g)}${sel("u", i?.u)}${sel("t", i?.t)}<button class="botao-icone" type="button" data-acao="f2-gut-del" aria-label="Remover problema">${ic("X")}</button></div>`;
  }
  function telaGUT(salva?: Analise) {
    const itens = (salva?.conteudo.itens as ItemGUT[] | undefined) ?? [];
    const r = itens.length ? matrizGUT(itens) : undefined;
    const ranking =
      r && r.ok
        ? tabela(["Posição", "Problema", "G", "U", "T", "Prioridade (G×U×T)", ""], r.linhas.map((l) => [`<b>${l.posicao}º</b>`, esc(l.problema), String(l.g), String(l.u), String(l.t), `<b>${l.prioridade}</b>`, podeReg() ? `<a class="botao secundario pequeno" href="#/gestao/planejamento/acoes?origem=${encodeURIComponent(`GUT: ${salva!.titulo}`.slice(0, 80))}&oque=${encodeURIComponent(`Tratar: ${l.problema}`.slice(0, 160))}">Criar ação</a>` : ""]))
        : `<p class="suave">Salve a matriz para ver a ordem de prioridade.</p>`;
    return `<div class="calc-layout"><section class="cartao"><h2>${ic("ListOrdered")} Problemas</h2><form data-gform="f2-gut" ${salva ? `data-id="${salva.id}"` : ""} novalidate>${campoTitulo(salva?.titulo)}
      <p class="suave pequeno"><b>G</b>ravidade (impacto se nada for feito), <b>U</b>rgência (prazo para agir) e <b>T</b>endência (piora com o tempo): 1 = mínimo, 5 = máximo.</p>
      <div class="linha-gut cab" aria-hidden="true"><span>Problema</span><span>G</span><span>U</span><span>T</span><span></span></div><div data-guts>${(itens.length ? itens : [undefined, undefined, undefined]).map((i) => linhaGUT(i)).join("")}</div>
      <button class="botao secundario pequeno" type="button" data-acao="f2-gut-add">${ic("Plus")} Adicionar problema</button>${rodapeForm(salva)}</form></section>
      <section class="cartao"><h2>${ic("Trophy")} Prioridades</h2>${ranking}<p class="suave pequeno">Prioridade = G × U × T (de 1 a 125). Empates: decida pelo maior G.</p></section></div>`;
  }

  function telaIshikawa(salva?: Analise) {
    const c = salva?.conteudo as { problema: string; causas: Record<Categoria6M, string[]>; causaRaiz?: string } | undefined;
    const cats = Object.keys(CATEGORIAS_6M) as Categoria6M[];
    const diagrama = c
      ? `<div class="ishikawa" role="img" aria-label="${esc(`Diagrama de Ishikawa: ${c.problema}`)}">${cats.map((k) => `<div class="ishi-cat"><b>${CATEGORIAS_6M[k]}</b><ul>${(c.causas[k] ?? []).map((x) => `<li>${esc(x)}</li>`).join("") || "<li class=\"suave\">—</li>"}</ul></div>`).join("")}<div class="ishi-efeito">${ic("ArrowRight")} <b>${esc(c.problema)}</b></div></div>${c.causaRaiz ? `<p><b>Causa mais provável:</b> ${esc(c.causaRaiz)}</p>` : ""}${podeReg() ? `<a class="botao secundario" href="#/gestao/planejamento/acoes?origem=${encodeURIComponent(`Ishikawa: ${salva!.titulo}`.slice(0, 80))}">${ic("ListTodo")} Criar ação para a causa</a>` : ""}`
      : `<p class="suave">Salve para ver o diagrama.</p>`;
    return `<section class="cartao" style="margin-bottom:16px"><h2>${ic("Network")} Diagrama</h2>${diagrama}</section><section class="cartao" style="max-width:900px"><h2>${ic("Fish")} Causas</h2><form data-gform="f2-ishikawa" ${salva ? `data-id="${salva.id}"` : ""} novalidate>${campoTitulo(salva?.titulo)}${campo("problema", "Problema (efeito)", entrada("problema", 'maxlength="160"', c?.problema))}
      <p class="suave pequeno">Uma causa por linha em cada grupo.</p><div class="grade g3">${cats.map((k) => campo(k, CATEGORIAS_6M[k], area(k, (c?.causas[k] ?? []).join("\n"), 3, 1500))).join("")}</div>${campo("causaRaiz", "Causa mais provável (depois de verificar)", entrada("causaRaiz", 'maxlength="200"', c?.causaRaiz))}${rodapeForm(salva)}</form></section>`;
  }

  function telaPDCA(salva?: Analise) {
    const c = salva?.conteudo as Record<string, string> | undefined;
    const fases = Object.keys(FASES_PDCA) as (keyof typeof FASES_PDCA)[];
    const ajuda = { plan: "Problema, meta, causas e plano de ação.", do: "O que foi executado, treinamentos, registros.", check: "Resultado medido × meta. Funcionou?", act: "Padronizar o que funcionou ou girar o ciclo de novo." };
    const visual = c ? `<div class="pdca">${fases.map((f) => `<div class="pdca-fase${c.fase === f ? " atual" : ""}"><b>${FASES_PDCA[f]}</b>${c.fase === f ? ` ${selo("Fase atual", "destaque")}` : ""}<p>${esc(c[f] || "—")}</p></div>`).join("")}</div>` : `<p class="suave">Salve para ver o ciclo.</p>`;
    return `<div class="grade g2"><section class="cartao"><h2>${ic("RefreshCw")} Ciclo</h2><form data-gform="f2-pdca" ${salva ? `data-id="${salva.id}"` : ""} novalidate>${campoTitulo(salva?.titulo)}${campo("problema", "Problema ou meta de melhoria", entrada("problema", 'maxlength="160"', c?.problema))}${campo("fase", "Fase atual", selecao("fase", fases.map((f) => opt(f, FASES_PDCA[f], c?.fase)).join("")))}${fases.map((f) => campo(f, FASES_PDCA[f], area(f, c?.[f] ?? "", 3, 600), ajuda[f])).join("")}${rodapeForm(salva)}</form></section>
      <section class="cartao"><h2>${ic("RefreshCw")} Visão do ciclo</h2>${visual}</section></div>`;
  }

  function telaSWOT(salva?: Analise) {
    const c = salva?.conteudo as Record<string, string[] | string> | undefined;
    const qs = Object.keys(QUADRANTES_SWOT) as (keyof typeof QUADRANTES_SWOT)[];
    const visual = c ? `${c.objetivo ? `<p><b>Objetivo:</b> ${esc(c.objetivo)}</p>` : ""}<div class="swot">${qs.map((q) => `<div class="swot-q swot-${q}"><b>${QUADRANTES_SWOT[q]}</b><ul>${((c[q] as string[]) ?? []).map((x) => `<li>${esc(x)}</li>`).join("") || "<li class=\"suave\">—</li>"}</ul></div>`).join("")}</div><p class="suave pequeno">Forças e fraquezas são internas; oportunidades e ameaças vêm de fora.</p>` : `<p class="suave">Salve para ver a matriz.</p>`;
    return `<div class="grade g2"><section class="cartao"><h2>${ic("LayoutGrid")} Itens</h2><form data-gform="f2-swot" ${salva ? `data-id="${salva.id}"` : ""} novalidate>${campoTitulo(salva?.titulo)}${campo("objetivo", "Objetivo ou decisão analisada", entrada("objetivo", 'maxlength="160"', (c?.objetivo as string) ?? ""))}<p class="suave pequeno">Um item por linha.</p><div class="grade g2">${qs.map((q) => campo(q, QUADRANTES_SWOT[q], area(q, ((c?.[q] as string[]) ?? []).join("\n"), 4, 2500))).join("")}</div>${rodapeForm(salva)}</form></section>
      <section class="cartao"><h2>${ic("LayoutGrid")} Matriz</h2>${visual}</section></div>`;
  }

  // ================================================================ formulários
  function aoEnviar(form: HTMLFormElement): boolean {
    const tipo = form.dataset.gform ?? "";
    if (!tipo.startsWith("f2-")) return false;
    const f = new FormData(form);
    const s = (k: string) => String(f.get(k) ?? "");
    const id = form.dataset.id || undefined;
    const linhas = (k: string) => s(k).split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const custo = () => ({ frete: ler(f.get("frete")), pedagio: ler(f.get("pedagio")), outros: ler(f.get("outros")) });
    switch (tipo) {
      case "f2-transportadora":
        h.aplicar(salvarTransportadora(b(), h.ctx(), { id, nome: s("nome"), cnpj: s("cnpj"), contato: s("contato"), modal: s("modal") as keyof typeof MODAIS, propria: f.get("propria") === "1" }), form, "Transportadora salva", "/gestao/transportes/transportadoras");
        break;
      case "f2-veiculo":
        h.aplicar(salvarVeiculo(b(), h.ctx(), { id, transportadoraId: s("transportadoraId"), identificacao: s("identificacao"), tipo: s("tipo"), capacidadeKg: ler(f.get("capacidadeKg")) }), form, "Veículo salvo", "/gestao/transportes/veiculos");
        break;
      case "f2-entrega": {
        const r = registrarEntrega(b(), h.ctx(), { romaneioId: s("romaneioId") || undefined, destino: s("destino"), transportadoraId: s("transportadoraId"), veiculoId: s("veiculoId") || undefined, prazoEntrega: s("prazoEntrega"), pesoKg: lerOpc(f.get("pesoKg")), distanciaKm: lerOpc(f.get("distanciaKm")), custo: custo() });
        h.aplicar(r, form, "Entrega registrada", r.ok ? `/gestao/transportes/${r.id}` : undefined);
        break;
      }
      case "f2-confirmar":
        h.aplicar(confirmarEntrega(b(), h.ctx(), id!, { entregueEm: s("entregueEm"), recebedor: s("recebedor"), completa: s("completa") !== "nao", problema: (s("problema") || undefined) as TipoOcorrencia | undefined, observacao: s("observacao") }), form, "Entrega confirmada");
        break;
      case "f2-nao-entregue":
        h.aplicar(registrarNaoEntrega(b(), h.ctx(), id!, { motivo: s("motivo") as TipoOcorrencia, descricao: s("descricao") }), form, "Não entrega registrada");
        break;
      case "f2-custo":
        h.aplicar(ajustarCustoEntrega(b(), h.ctx(), id!, custo()), form, "Custos corrigidos");
        break;
      case "f2-devolucao": {
        const p = b().pedidosSaida.find((x) => x.id === s("pedidoId"));
        const itens: ItemQtd[] = (p?.itens ?? []).map((_, k) => ({ produtoId: s(`p${k}`), quantidade: lerOpc(f.get(`q${k}`)) ?? 0 })).filter((i) => i.produtoId && i.quantidade !== 0);
        h.aplicar(registrarDevolucao(b(), h.ctx(), { pedidoId: s("pedidoId"), motivo: s("motivo") as never, destino: s("destino") as never, enderecoId: s("enderecoId") || undefined, observacao: s("observacao"), itens }), form, "Devolução registrada", "/gestao/distribuicao/devolucoes");
        break;
      }
      case "f2-meta":
        h.aplicar(salvarMeta(b(), h.ctx(), { indicador: s("indicador") as IndicadorMeta, alvo: ler(f.get("alvo")), tolerancia: ler(f.get("tolerancia")) }), form, "Meta salva");
        break;
      case "f2-capacidade":
        h.aplicar(salvarCapacidade(b(), h.ctx(), { expedicoesDia: ler(f.get("expedicoesDia")), recebimentosDia: ler(f.get("recebimentosDia")), entregasDia: ler(f.get("entregasDia")) }), form, "Capacidade salva");
        break;
      case "f2-acao":
        h.aplicar(salvarAcao(b(), h.ctx(), { oque: s("oque"), porque: s("porque"), onde: s("onde"), quem: s("quem"), quando: s("quando"), como: s("como"), quanto: lerOpc(f.get("quanto")), ocorrenciaId: s("ocorrenciaId") || undefined, origem: s("origem") || undefined }), form, "Ação incluída no plano", "/gestao/planejamento/acoes");
        break;
      case "f2-abc":
        rascunhoABC = { titulo: s("titulo"), texto: s("itens"), a: ler(f.get("a")), b: ler(f.get("b")), id };
        h.render();
        break;
      case "f2-abc-salvar": {
        if (!rascunhoABC) break;
        const r = salvarAnalise(b(), ctxFerr(), { id: rascunhoABC.id, tipo: "abc", titulo: s("titulo"), conteudo: { itens: parseLinhasABC(rascunhoABC.texto), a: rascunhoABC.a, b: rascunhoABC.b } });
        if (r.ok) rascunhoABC = undefined;
        h.aplicar(r, form, "Curva ABC salva", r.ok ? `/ferramentas/gestao/abc?id=${r.id}` : undefined);
        break;
      }
      case "f2-gut": {
        const itens = [...form.querySelectorAll<HTMLElement>("[data-gut]")]
          .map((l) => ({ problema: l.querySelector<HTMLInputElement>('[name="problema"]')!.value, g: Number(l.querySelector<HTMLSelectElement>('[name="g"]')!.value), u: Number(l.querySelector<HTMLSelectElement>('[name="u"]')!.value), t: Number(l.querySelector<HTMLSelectElement>('[name="t"]')!.value) }))
          .filter((i) => i.problema.trim());
        const r = salvarAnalise(b(), ctxFerr(), { id, tipo: "gut", titulo: s("titulo"), conteudo: { itens } });
        h.aplicar(r, form, "Matriz GUT salva", r.ok ? `/ferramentas/gestao/gut?id=${r.id}` : undefined);
        break;
      }
      case "f2-ishikawa": {
        const causas = Object.fromEntries(Object.keys(CATEGORIAS_6M).map((k) => [k, linhas(k)]));
        const r = salvarAnalise(b(), ctxFerr(), { id, tipo: "ishikawa", titulo: s("titulo"), conteudo: { problema: s("problema"), causas, causaRaiz: s("causaRaiz") } });
        h.aplicar(r, form, "Diagrama salvo", r.ok ? `/ferramentas/gestao/ishikawa?id=${r.id}` : undefined);
        break;
      }
      case "f2-pdca": {
        const r = salvarAnalise(b(), ctxFerr(), { id, tipo: "pdca", titulo: s("titulo"), conteudo: { problema: s("problema"), fase: s("fase"), plan: s("plan"), do: s("do"), check: s("check"), act: s("act") } });
        h.aplicar(r, form, "Ciclo PDCA salvo", r.ok ? `/ferramentas/gestao/pdca?id=${r.id}` : undefined);
        break;
      }
      case "f2-swot": {
        const r = salvarAnalise(b(), ctxFerr(), { id, tipo: "swot", titulo: s("titulo"), conteudo: { objetivo: s("objetivo"), ...Object.fromEntries(Object.keys(QUADRANTES_SWOT).map((k) => [k, linhas(k)])) } });
        h.aplicar(r, form, "Análise SWOT salva", r.ok ? `/ferramentas/gestao/swot?id=${r.id}` : undefined);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  function aoMudar(el: HTMLElement) {
    if (el instanceof HTMLSelectElement && el.name === "romaneioId" && el.closest('[data-gform="f2-entrega"]')) {
      location.hash = `/gestao/transportes/nova${el.value ? `?romaneio=${el.value}` : ""}`;
      return true;
    }
    if (el instanceof HTMLSelectElement && el.name === "pedidoId" && el.closest('[data-gform="f2-devolucao"]')) {
      location.hash = `/gestao/distribuicao/devolucoes${el.value ? `?pedido=${el.value}` : ""}`;
      return true;
    }
    return false;
  }

  const acoes: Record<string, (el: HTMLElement) => void> = {
    "f2-alternar-transportadora": (el) => h.aplicar(alternarTransportadora(b(), h.ctx(), el.dataset.id!), null, "Transportadora atualizada"),
    "f2-alternar-veiculo": (el) => h.aplicar(alternarVeiculo(b(), h.ctx(), el.dataset.id!), null, "Veículo atualizado"),
    "f2-remover-meta": (el) => h.aplicar(removerMeta(b(), h.ctx(), el.dataset.ind as IndicadorMeta), null, "Meta removida"),
    "f2-acao-situacao": (el) => h.aplicar(mudarSituacaoAcao(b(), h.ctx(), el.dataset.id!, el.dataset.sit as Acao["situacao"]), null, "Plano de ação atualizado"),
    "f2-gut-add": (el) => {
      const cont = el.previousElementSibling as HTMLElement;
      cont.insertAdjacentHTML("beforeend", linhaGUT());
      cont.querySelector<HTMLInputElement>("[data-gut]:last-child input")?.focus();
    },
    "f2-gut-del": (el) => {
      const cont = el.closest("[data-guts]")!;
      if (cont.querySelectorAll("[data-gut]").length > 1) el.closest("[data-gut]")!.remove();
    },
    "f2-abc-estoque": (el) => {
      const hoje = new Date();
      const itens = itensABCdoEstoque(b(), { inicio: dataLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 89)), fim: dataLocal(hoje) });
      const ta = el.closest("form")!.querySelector<HTMLTextAreaElement>('[name="itens"]')!;
      ta.value = itens.map((i) => `${i.nome}; ${numTxt(i.valor)}`).join("\n");
      h.aviso(itens.length ? `${itens.length} produto(s) com saídas nos últimos 90 dias` : "Sem saídas nos últimos 90 dias");
    },
    "f2-excluir-analise": (el) => {
      if (el.dataset.confirmar !== "1") {
        el.dataset.confirmar = "1";
        el.innerHTML = `${ic("Trash2")} Confirmar exclusão`;
        return;
      }
      const a = b().analises.find((x) => x.id === el.dataset.id);
      h.aplicar(excluirAnalise(b(), ctxFerr(), el.dataset.id!), null, "Análise excluída", "/ferramentas/gestao");
      if (a?.tipo === "abc") rascunhoABC = undefined;
    },
  };

  function pagina(chave: string, sub: string, params: URLSearchParams) {
    switch (chave) {
      case "transportes":
        return paginaTransportes(sub, params);
      case "distribuicao":
        return paginaDistribuicao(sub, params);
      case "planejamento":
        return paginaPlanejamento(sub, params);
      case "ferramentas-gestao":
        return paginaFerramentasGestao(sub, params);
    }
    return null;
  }

  /** Pendências da fase 2 para o painel "Operação hoje" do dashboard. */
  function pendencias() {
    const ag = agora();
    return {
      entregasAtrasadas: b().entregas.filter((e) => entregaAtrasada(e, ag)).length,
      emTransito: b().entregas.filter((e) => e.situacao === "em-transito").length,
      acoesAtrasadas: b().acoes.filter((a) => acaoAtrasada(a, hojeLocal())).length,
      gargalos: cargaPrevista(b(), hojeLocal(), 7).filter((d) => d.gargalos.length).length,
    };
  }

  return { pagina, aoEnviar, aoMudar, acoes, pendencias };
}
