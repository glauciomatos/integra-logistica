// Checklists operacionais montados a partir das lições (materiais M1 a M3). Cada item cita a lição de origem.
import type { Material } from "@/lib/aprendizagem";

export type ModeloChecklist = { id: string; titulo: string; uso: string; material: Material; licao: string; itens: string[] };

export const CHECKLISTS: ModeloChecklist[] = [
  {
    id: "recebimento",
    titulo: "Recebimento de carga",
    uso: "A cada caminhão que chega à doca.",
    material: "M1",
    licao: "etapas-recebimento",
    itens: [
      "Chegada estava na agenda de docas (dia, hora e doca).",
      "Na portaria, a nota foi comparada com o pedido: fornecedor, itens, quantidades, valor e destinatário.",
      "Nosso número de pedido aparece nos dados adicionais da nota.",
      "Descarga feita na doca, com o equipamento certo.",
      "Contagem feita sem ver a quantidade da nota (conferência cega).",
      "Avarias verificadas volume por volume.",
      "Divergências registradas, fotografadas e comunicadas ao líder; nenhum número alterado para bater com a nota.",
      "Ficha de conferência assinada pelo conferente e pelo motorista.",
      "Entrada no sistema somente do que foi conferido.",
      "Mercadoria guardada no endereço indicado.",
    ],
  },
  {
    id: "seguranca-doca",
    titulo: "Segurança na doca",
    uso: "No início do turno e antes de cada descarga.",
    material: "M3",
    licao: "seguranca-doca",
    itens: [
      "Caminhão parado e com calço na roda.",
      "Equipe com EPI: capacete, bota, luva e colete.",
      "Empilhadeira operada só por operador treinado e identificado; capacidade respeitada.",
      "Pedestres fora da rota da empilhadeira; ninguém embaixo de carga suspensa.",
      "Cargas pesadas ou distantes movidas com carrinho (ninguém remove sozinho mais que o limite legal).",
      "Esteira com botão de emergência visível; mãos fora da esteira em movimento.",
    ],
  },
  {
    id: "produtos-perigosos",
    titulo: "Recebimento de produtos perigosos e cilindros",
    uso: "Quando a nota ou o rótulo indicar classe de risco.",
    material: "M2",
    licao: "produtos-perigosos",
    itens: [
      "Rótulo de risco (losango) presente na embalagem e no caminhão.",
      "Número ONU e classe conferidos no documento do transporte.",
      "Ficha com dados de segurança (FDS) disponível para o produto.",
      "Cilindros movidos em carrinho próprio, em pé; nunca rolados nem pegos pela válvula.",
      "Capacete da válvula e ausência de vazamento verificados em cada cilindro.",
      "Oxigênio guardado longe de óleo, graxa e inflamáveis; acetileno longe do oxigênio.",
      "Diesel e tintas longe de solda, sol e cigarro.",
      "Peso do palete (produto + embalagem + palete) dentro do limite da posição.",
      "Na dúvida, não recebeu: o líder foi chamado.",
    ],
  },
  {
    id: "expedicao",
    titulo: "Expedição e carregamento",
    uso: "A cada carga que sai.",
    material: "M1",
    licao: "etapas-expedicao",
    itens: [
      "Pedido liberado (pagamento aprovado) antes de separar.",
      "Separação pela lista, na ordem do caminho.",
      "Item e quantidade conferidos antes de embalar.",
      "Caixa do tamanho certo, com proteção, pesada e bem fechada.",
      "Etiqueta de envio com remetente, destinatário, rastreio, pedido e peso.",
      "Nota fiscal e romaneio emitidos.",
      "Carregamento na ordem das entregas (última entrega entra primeiro).",
      "Volumes contados com o romaneio.",
      "Baú lacrado e número do lacre anotado no romaneio.",
      "Saída antes do horário de corte.",
    ],
  },
];

export function checklistPorId(id: string) {
  return CHECKLISTS.find((c) => c.id === id);
}
