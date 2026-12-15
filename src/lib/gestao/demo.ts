// Dados de DEMONSTRAÇÃO (fictícios), inspirados no cenário offshore dos materiais (Base Atlântica).
// São criados pelas mesmas regras da operação real, então o histórico é coerente com os saldos.
// A base fica marcada com demo = true e a interface mostra isso o tempo todo.
import { dataLocal } from "./relatorios";
import {
  abrirInventario,
  registrarMovimento,
  concluirInventario,
  concluirRecebimento,
  conferirPedido,
  criarPedidoCompra,
  criarPedidoSaida,
  criarRecebimento,
  emitirRomaneio,
  registrarContagemInventario,
  registrarConferencia,
  registrarOcorrencia,
  resolverOcorrencia,
  salvarCategoria,
  salvarEndereco,
  salvarFornecedor,
  salvarProduto,
  separarPedido,
} from "./regras";
import { BASE_VAZIA, type Base, type Contexto, type Resultado } from "./tipos";

export function gerarDemo(agora: Date, novoId: () => string): Base {
  let base: Base = structuredClone(BASE_VAZIA);
  let quando = agora;
  const ctx = (): Contexto => ({ agora: quando.toISOString(), usuario: "Demonstração", novoId, podeRegistrar: true, podeAprovar: true });
  const em = (diasAtras: number, hora: number, min = 0) => {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - diasAtras, hora, min);
    quando = d.getTime() > agora.getTime() ? agora : d;
  };
  const prazo = (diasAtras: number, hora: number) => `${dataLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - diasAtras))}T${String(hora).padStart(2, "0")}:00`;
  const ok = (r: Resultado, oQue: string) => {
    if (!r.ok) throw new Error(`Demonstração: falhou ${oQue}: ${r.erro}`);
    base = r.base;
    return r.id!;
  };

  em(70, 8);
  const catComb = ok(salvarCategoria(base, ctx(), { nome: "Combustíveis e gases" }), "categoria");
  const catQuim = ok(salvarCategoria(base, ctx(), { nome: "Tintas e químicos" }), "categoria");
  const catCons = ok(salvarCategoria(base, ctx(), { nome: "Materiais de construção" }), "categoria");
  const catPecas = ok(salvarCategoria(base, ctx(), { nome: "Peças e EPI" }), "categoria");
  const P = (codigo: string, descricao: string, categoriaId: string, unidade: string, estoqueMinimo: number, pesoKg?: number, onu?: string, classe?: string) =>
    ok(salvarProduto(base, ctx(), { codigo, descricao, categoriaId, unidade, estoqueMinimo, pesoKg, onu, classe }), codigo);
  const diesel = P("DSL-200", "Tambor de diesel marítimo 200 L", catComb, "tb", 4, 185, "1202", "3");
  const oxi = P("OXI-CIL", "Cilindro de oxigênio", catComb, "cil", 2, 70, "1072", "2.2");
  const acet = P("ACE-CIL", "Cilindro de acetileno", catComb, "cil", 2, 65, "1001", "2.1");
  const tinta = P("TIN-18", "Galão de tinta com solvente 18 L", catQuim, "gl", 4, 22, "1263", "3");
  const cimento = P("CIM-50", "Saco de cimento 50 kg", catCons, "sc", 20, 50);
  const tubo = P("TUB-6", "Tubo de aço 6 pol.", catPecas, "pc", 5, 90);
  const filtro = P("FLT-HID", "Filtro hidráulico", catPecas, "pc", 10, 2);
  const luva = P("LUV-CX", "Caixa de luvas de proteção", catPecas, "cx", 8, 1);

  const enderecos: Record<string, string> = {};
  for (const rua of ["A", "B"])
    for (const predio of rua === "A" ? ["01", "02", "03"] : ["01", "02"])
      for (const nivel of rua === "A" ? ["01", "02"] : ["01"])
        for (const posicao of ["01", "02"]) {
          const id = ok(salvarEndereco(base, ctx(), { rua, predio, nivel, posicao }), "endereço");
          enderecos[`${rua}-${predio}-${nivel}-${posicao}`] = id;
        }
  const fCosta = ok(salvarFornecedor(base, ctx(), { nome: "Distribuidora Costa Verde (fictícia)", contato: "comercial@exemplo.invalid" }), "fornecedor");
  const fMetal = ok(salvarFornecedor(base, ctx(), { nome: "Metalúrgica Litoral (fictícia)", contato: "vendas@exemplo.invalid" }), "fornecedor");

  // --- compra 1 e recebimento com divergências (como no estudo de caso do material M4)
  em(62, 9);
  const pc1 = ok(criarPedidoCompra(base, ctx(), { fornecedorId: fCosta, itens: [{ produtoId: diesel, quantidade: 8 }, { produtoId: oxi, quantidade: 4 }, { produtoId: acet, quantidade: 4 }, { produtoId: tinta, quantidade: 10 }, { produtoId: cimento, quantidade: 40 }] }), "PC1");
  em(58, 7, 50);
  const r1 = ok(criarRecebimento(base, ctx(), { fornecedorId: fCosta, pedidoId: pc1, nfNumero: "15302", itensNF: [{ produtoId: diesel, quantidade: 8 }, { produtoId: oxi, quantidade: 4 }, { produtoId: acet, quantidade: 4 }, { produtoId: tinta, quantidade: 12 }, { produtoId: cimento, quantidade: 40 }], enderecoId: enderecos["B-01-01-01"]! }), "REC1");
  em(58, 9);
  ok(registrarConferencia(base, ctx(), r1, [{ produtoId: diesel, contado: 8, avariado: 0 }, { produtoId: oxi, contado: 4, avariado: 0 }, { produtoId: acet, contado: 4, avariado: 0 }, { produtoId: tinta, contado: 12, avariado: 0 }, { produtoId: cimento, contado: 40, avariado: 2 }]), "conf1");
  em(58, 10);
  ok(concluirRecebimento(base, ctx(), r1), "concluir1");
  // Guardar: cada grupo de risco no seu lugar (material M2) e materiais comuns na rua A.
  const guardar = (produtoId: string, quantidade: number, de: string, para: string) =>
    ok(registrarMovimento(base, ctx(), { tipo: "transferencia", produtoId, quantidade, de: enderecos[de]!, para: enderecos[para]!, motivo: "Armazenagem após o recebimento" }), "guardar");
  em(58, 11);
  guardar(acet, 4, "B-01-01-01", "B-02-01-01");
  guardar(tinta, 12, "B-01-01-01", "B-01-01-02");
  guardar(cimento, 20, "B-01-01-01", "A-02-01-01");
  guardar(cimento, 18, "B-01-01-01", "A-02-01-02");

  // --- compra 2: nota com 36 filtros para 40 pedidos (exemplo do material M3) e 19 tubos para 20
  em(50, 10);
  const pc2 = ok(criarPedidoCompra(base, ctx(), { fornecedorId: fMetal, itens: [{ produtoId: tubo, quantidade: 20 }, { produtoId: filtro, quantidade: 40 }, { produtoId: luva, quantidade: 30 }] }), "PC2");
  em(45, 8);
  const r2 = ok(criarRecebimento(base, ctx(), { fornecedorId: fMetal, pedidoId: pc2, nfNumero: "8841", itensNF: [{ produtoId: tubo, quantidade: 20 }, { produtoId: filtro, quantidade: 36 }, { produtoId: luva, quantidade: 30 }], enderecoId: enderecos["A-01-01-01"]! }), "REC2");
  em(45, 9, 30);
  ok(registrarConferencia(base, ctx(), r2, [{ produtoId: tubo, contado: 19, avariado: 0 }, { produtoId: filtro, contado: 36, avariado: 0 }, { produtoId: luva, contado: 30, avariado: 0 }]), "conf2");
  ok(concluirRecebimento(base, ctx(), r2), "concluir2");
  em(45, 11);
  guardar(tubo, 19, "A-01-01-01", "A-03-01-01");
  guardar(filtro, 36, "A-01-01-01", "A-01-02-01");

  // --- expedições para as plataformas (janela do barco)
  const expedir = (diasAtras: number, cliente: string, itens: { produtoId: string; quantidade: number }[], horaPrazo: number, horaSaida: number, volumes: number) => {
    em(diasAtras, 7);
    const p = ok(criarPedidoSaida(base, ctx(), { cliente, prazo: prazo(diasAtras, horaPrazo), itens }), `pedido ${cliente}`);
    em(diasAtras, 9);
    ok(separarPedido(base, ctx(), p), "separar");
    em(diasAtras, 11);
    ok(conferirPedido(base, ctx(), p, { conferido: itens, volumes }), "conferir");
    em(diasAtras, horaSaida);
    ok(emitirRomaneio(base, ctx(), { pedidoIds: [p], transportadora: "Transportes Maré (fictícia)", placa: "ABC1D23", motorista: "Motorista de demonstração", lacre: `L-${1000 + diasAtras}` }), "romaneio");
  };
  expedir(40, "Plataforma P-01 (fictícia)", [{ produtoId: diesel, quantidade: 3 }, { produtoId: cimento, quantidade: 10 }], 18, 16, 4);
  expedir(33, "Plataforma P-02 (fictícia)", [{ produtoId: oxi, quantidade: 1 }, { produtoId: acet, quantidade: 1 }, { produtoId: filtro, quantidade: 12 }], 18, 17, 3);
  expedir(26, "Plataforma P-01 (fictícia)", [{ produtoId: tinta, quantidade: 6 }, { produtoId: luva, quantidade: 10 }], 18, 19, 2); // saiu depois da janela
  expedir(12, "Plataforma P-03 (fictícia)", [{ produtoId: tubo, quantidade: 8 }, { produtoId: filtro, quantidade: 10 }, { produtoId: cimento, quantidade: 14 }], 18, 15, 6);
  expedir(5, "Plataforma P-02 (fictícia)", [{ produtoId: diesel, quantidade: 2 }, { produtoId: luva, quantidade: 12 }], 18, 16, 3);

  // --- pedido com ruptura (pediu mais cilindros de oxigênio do que havia)
  em(3, 8);
  const pRup = ok(criarPedidoSaida(base, ctx(), { cliente: "Plataforma P-03 (fictícia)", prazo: prazo(-1, 18), itens: [{ produtoId: oxi, quantidade: 5 }] }), "pedido ruptura");
  const sep = separarPedido(base, ctx(), pRup);
  if (sep.ok || !sep.base) throw new Error("Demonstração: a ruptura deveria ser registrada.");
  base = sep.base;

  // --- inventário rotativo com uma diferença
  em(20, 14);
  const inv = ok(abrirInventario(base, ctx(), [enderecos["A-01-01-01"]!, enderecos["B-01-01-01"]!]), "inventário");
  const linhas = base.inventarios.find((i) => i.id === inv)!.linhas;
  ok(registrarContagemInventario(base, ctx(), inv, linhas.map((l) => ({ produtoId: l.produtoId, enderecoId: l.enderecoId, contado: l.produtoId === luva ? l.sistema - 1 : l.sistema }))), "contagem");
  em(20, 16);
  ok(concluirInventario(base, ctx(), inv), "concluir inventário");

  // --- ocorrência resolvida e trabalho em aberto para hoje
  const avaria = base.ocorrencias.find((o) => o.tipo === "avaria");
  if (avaria) {
    em(56, 10);
    ok(resolverOcorrencia(base, ctx(), avaria.id, "Fornecedor emitiu nota de devolução dos 2 sacos avariados."), "resolver");
  }
  em(1, 15);
  ok(registrarOcorrencia(base, ctx(), { tipo: "outro", descricao: "Empilhadeira 2 em manutenção preventiva: recebimentos na doca 1 até sexta." }), "ocorrência");
  em(0, 7, 30);
  const pc3 = ok(criarPedidoCompra(base, ctx(), { fornecedorId: fCosta, previsao: dataLocal(agora), itens: [{ produtoId: oxi, quantidade: 6 }, { produtoId: cimento, quantidade: 30 }] }), "PC3");
  ok(criarRecebimento(base, ctx(), { fornecedorId: fCosta, pedidoId: pc3, nfNumero: "15977", itensNF: [{ produtoId: oxi, quantidade: 6 }, { produtoId: cimento, quantidade: 30 }], enderecoId: enderecos["B-01-01-02"]! }), "REC3");
  ok(criarPedidoSaida(base, ctx(), { cliente: "Plataforma P-01 (fictícia)", prazo: prazo(-1, 18), itens: [{ produtoId: diesel, quantidade: 1 }, { produtoId: tinta, quantidade: 2 }] }), "pedido aberto");

  return { ...base, demo: true };
}
