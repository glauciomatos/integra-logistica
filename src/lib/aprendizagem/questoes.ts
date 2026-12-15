// Exercícios e avaliações, construídos a partir das atividades e cálculos dos materiais.
import { lerNumero } from "@/lib/calculadoras/numeros";
import type { Avaliacao, Correcao, Questao, Resposta } from "./tipos";

// ---------------------------------------------------------------- correção
export function corrigir(q: Questao, r: Resposta | undefined): Correcao {
  switch (q.tipo) {
    case "escolha": {
      const respondida = typeof r === "number" && r >= 0;
      const ok = respondida && r === q.correta;
      return { nota: ok ? 1 : 0, correta: ok, respondida };
    }
    case "numero": {
      const n = typeof r === "string" ? lerNumero(r) : undefined;
      const respondida = typeof n === "number";
      const tol = q.tolerancia ?? 0.005;
      const ok = respondida && Math.abs(n - q.resposta) <= tol;
      return { nota: ok ? 1 : 0, correta: ok, respondida };
    }
    case "classificar": {
      const lista = Array.isArray(r) ? r : [];
      const respondida = lista.some((x) => x >= 0);
      const acertos = q.itens.filter((it, i) => lista[i] === it.correta).length;
      const nota = acertos / q.itens.length;
      return { nota, correta: nota === 1, respondida };
    }
    case "multipla": {
      const marcadas = new Set(Array.isArray(r) ? r : []);
      const respondida = marcadas.size > 0;
      const totalCorretas = q.opcoes.filter((o) => o.correta).length;
      let certas = 0;
      let erradas = 0;
      q.opcoes.forEach((o, i) => {
        if (!marcadas.has(i)) return;
        if (o.correta) certas++;
        else erradas++;
      });
      // Marcar opção errada desconta; nunca fica negativo.
      const nota = Math.max(0, (certas - erradas) / totalCorretas);
      return { nota, correta: certas === totalCorretas && erradas === 0, respondida };
    }
  }
}

/** Nota de 0 a 100 de um conjunto de questões de mesmo peso. */
export function notaConjunto(questoes: Questao[], respostas: Record<string, Resposta | undefined>) {
  if (!questoes.length) return 0;
  const soma = questoes.reduce((s, q) => s + corrigir(q, respostas[q.id]).nota, 0);
  return Math.round((soma / questoes.length) * 1000) / 10;
}

/** Texto da resposta certa, para o feedback. */
export function respostaCerta(q: Questao): string {
  switch (q.tipo) {
    case "escolha":
      return q.opcoes[q.correta]!;
    case "numero":
      return `${String(q.resposta).replace(".", ",")}${q.unidade ? ` ${q.unidade}` : ""}`;
    case "classificar":
      return q.itens.map((it) => `${it.texto}: ${q.categorias[it.correta]}`).join(" · ");
    case "multipla":
      return q.opcoes.filter((o) => o.correta).map((o) => o.texto).join(" · ");
  }
}

// ---------------------------------------------------------------- exercícios por módulo
export type ConjuntoExercicios = { id: string; titulo: string; modulo: string; questoes: Questao[] };

const ESTADOS = ["Sólido", "Líquido", "Gás"];

export const EXERCICIOS: ConjuntoExercicios[] = [
  {
    id: "ex-fundamentos",
    titulo: "Exercícios · Recebimento, expedição e documentos",
    modulo: "fundamentos",
    questoes: [
      { id: "f1", tipo: "escolha", enunciado: "O que é recebimento?", opcoes: ["Separar, conferir e despachar o que vai para o cliente", "Receber, conferir e registrar o que chega do fornecedor", "Guardar a mercadoria no endereço certo", "Emitir a nota fiscal de venda"], correta: 1, explicacao: "Recebimento é a porta de entrada: receber, conferir e registrar o que chega. Separar e despachar é expedição." },
      {
        id: "f2",
        tipo: "classificar",
        enunciado: "Cada atividade pertence ao recebimento ou à expedição?",
        categorias: ["Recebimento", "Expedição"],
        itens: [
          { texto: "Agendar a chegada do caminhão do fornecedor", correta: 0 },
          { texto: "Conferir a nota com o pedido na portaria", correta: 0 },
          { texto: "Separar os itens pela lista de separação", correta: 1 },
          { texto: "Emitir o romaneio", correta: 1 },
          { texto: "Guardar no endereço sugerido pelo sistema", correta: 0 },
          { texto: "Lacrar o baú e liberar o caminhão", correta: 1 },
        ],
        explicacao: "Recebimento: agendar, portaria, descarregar, conferir, registrar, guardar. Expedição: pedido, separar, conferir, embalar, documentar, carregar.",
      },
      { id: "f3", tipo: "escolha", enunciado: "Qual é a regra de ouro do recebimento?", opcoes: ["Descarregar primeiro e conferir depois", "Só dá entrada no sistema o que foi conferido", "Dar entrada pela quantidade da nota para ganhar tempo", "Guardar tudo na área de pré-embarque"], correta: 1, explicacao: "Só entra no sistema o que foi contado e conferido; assim o saldo é confiável." },
      { id: "f4", tipo: "escolha", enunciado: "O que é conferência cega?", opcoes: ["Conferir sem luz na doca", "Contar sem ver a quantidade da nota, para não ser influenciado", "Conferir só por amostragem", "Deixar o sistema conferir sozinho"], correta: 1, explicacao: "Na conferência cega o conferente conta sem saber o número esperado; depois o sistema ou o líder compara com a nota." },
      {
        id: "f5",
        tipo: "classificar",
        enunciado: "Classifique cada divergência:",
        categorias: ["Falta", "Sobra", "Avaria", "Troca"],
        itens: [
          { texto: "Nota: 20 tubos · chegaram 19", correta: 0 },
          { texto: "Nota: 50 capinhas · chegaram 52", correta: 1 },
          { texto: "Caixa da válvula amassada", correta: 2 },
          { texto: "Pediu fone preto, veio fone branco", correta: 3 },
        ],
        explicacao: "Falta: menos que a nota. Sobra: mais que a nota. Avaria: chegou danificado. Troca: chegou item diferente.",
      },
      { id: "f6", tipo: "escolha", enunciado: "O conferente contou 19 tubos e a nota diz 20. O que fazer?", opcoes: ["Anotar 20 para bater com a nota", "Devolver toda a carga", "Registrar a falta, avisar o líder e anotar no documento", "Esperar o próximo caminhão para completar"], correta: 2, explicacao: "Divergência se registra (com foto, se preciso), avisa-se o líder e anota-se no documento. Nunca mudar o número para bater com a nota." },
      { id: "f7", tipo: "escolha", enunciado: "O endereço A-03-02-01 significa:", opcoes: ["Rua A, prédio 03, nível 02, posição 01", "Armazém A, doca 03, rua 02, nível 01", "Área A, posição 03, prédio 02, nível 01", "Rua A, nível 03, prédio 02, posição 01"], correta: 0, explicacao: "Rua é o corredor, prédio é a coluna da estante, nível é o andar e posição é o lugar no andar." },
      { id: "f8", tipo: "numero", enunciado: "O CD tem 1.200 pedidos e a equipe separa 150 pedidos por hora. Quantas horas de separação são necessárias?", resposta: 8, unidade: "h", explicacao: "1.200 ÷ 150 = 8 horas." },
      { id: "f9", tipo: "escolha", enunciado: "Começando às 8h, com 1 hora de almoço e corte às 16h, a equipe da questão anterior:", opcoes: ["Termina às 16h, sem folga", "Termina às 17h e perde o corte", "Termina às 15h, com 1 h de folga", "Termina às 16h30 e perde o corte"], correta: 1, explicacao: "8h + 8 h = 16h; com 1 h de almoço, 17h. O corte é às 16h: perde o caminhão." },
      {
        id: "f10",
        tipo: "classificar",
        enunciado: "Em que porta cada documento é usado?",
        categorias: ["Entrada", "Saída", "Entrada e saída"],
        itens: [
          { texto: "Pedido de compra", correta: 0 },
          { texto: "Nota fiscal (DANFE)", correta: 2 },
          { texto: "Ficha de conferência", correta: 0 },
          { texto: "Lista de separação", correta: 1 },
          { texto: "Etiqueta de envio", correta: 1 },
          { texto: "Romaneio", correta: 1 },
        ],
        explicacao: "A nota fiscal aparece nas duas portas; pedido de compra e ficha de conferência na entrada; lista, etiqueta e romaneio na saída.",
      },
      { id: "f11", tipo: "escolha", enunciado: "O que é uma onda de separação?", opcoes: ["A fila de caminhões na portaria", "Um grupo de pedidos separados juntos para ganhar tempo", "O horário de pico do armazém", "Um tipo de etiqueta"], correta: 1, explicacao: "Onda é um grupo de pedidos separados juntos." },
      { id: "f12", tipo: "escolha", enunciado: "Para que serve o lacre?", opcoes: ["Identificar o pacote na rua", "Fechar o baú com um selo numerado, anotado no romaneio", "Proteger a mercadoria dentro da caixa", "Registrar o pagamento do pedido"], correta: 1, explicacao: "O lacre é um selo numerado que fecha a carga; o número vai no romaneio." },
    ],
  },
  {
    id: "ex-materiais",
    titulo: "Exercícios · Materiais e produtos perigosos",
    modulo: "materiais",
    questoes: [
      {
        id: "m1",
        tipo: "classificar",
        enunciado: "Qual é o estado físico de cada item?",
        categorias: ESTADOS,
        itens: [
          { texto: "Tubo de aço", correta: 0 },
          { texto: "Tambor de diesel marítimo", correta: 1 },
          { texto: "Cilindro de oxigênio", correta: 2 },
          { texto: "Galão de tinta com solvente", correta: 1 },
          { texto: "Saco de cimento", correta: 0 },
          { texto: "Desodorante aerossol", correta: 2 },
          { texto: "Shampoo", correta: 1 },
          { texto: "Fone de ouvido com bateria", correta: 0 },
        ],
        explicacao: "Sólido tem forma própria; líquido toma a forma do recipiente; gás ocupa todo o espaço e vem sob pressão (cilindro, aerossol).",
      },
      {
        id: "m2",
        tipo: "classificar",
        enunciado: "O item é inflamável?",
        categorias: ["Sim", "Não"],
        itens: [
          { texto: "Diesel", correta: 0 },
          { texto: "Oxigênio", correta: 1 },
          { texto: "Acetileno", correta: 0 },
          { texto: "Perfume", correta: 0 },
          { texto: "Shampoo", correta: 1 },
          { texto: "Cimento", correta: 1 },
        ],
        explicacao: "Diesel, acetileno e perfume (tem álcool) são inflamáveis. O oxigênio não é inflamável, mas faz o fogo crescer: por isso fica longe de óleo e graxa.",
      },
      { id: "m3", tipo: "escolha", enunciado: "“Inflamável” é:", opcoes: ["Um quarto estado físico", "Um risco: um produto pode ser líquido e inflamável", "O mesmo que gás", "Uma classe só de sólidos"], correta: 1, explicacao: "Sólido, líquido e gás são estados. Inflamável é um risco. O diesel é líquido e inflamável." },
      {
        id: "m4",
        tipo: "classificar",
        enunciado: "Em que classe de risco da ONU cada item se encaixa?",
        categorias: ["Classe 2 · gases", "Classe 3 · líquidos inflamáveis", "Classe 9 · diversos"],
        itens: [
          { texto: "Diesel", correta: 1 },
          { texto: "Oxigênio", correta: 0 },
          { texto: "Perfume", correta: 1 },
          { texto: "Desodorante aerossol", correta: 0 },
          { texto: "Bateria de lítio", correta: 2 },
        ],
        explicacao: "Gases e aerossóis: classe 2. Diesel e perfume: classe 3. Bateria de lítio: classe 9 (diversos).",
      },
      { id: "m5", tipo: "escolha", enunciado: "O que é a FDS?", opcoes: ["A nota fiscal do produto", "A ficha com dados de segurança, a “bula” do produto", "O rótulo em forma de losango", "A ficha de conferência"], correta: 1, explicacao: "A FDS (antes FISPQ) traz riscos, propriedades e como armazenar." },
      { id: "m6", tipo: "escolha", enunciado: "O cilindro de oxigênio deve ficar longe de:", opcoes: ["Sacos de cimento", "Óleo, graxa e inflamáveis", "Tubos de aço", "Água"], correta: 1, explicacao: "O oxigênio faz o fogo crescer; com óleo ou graxa pode pegar fogo." },
      { id: "m7", tipo: "numero", enunciado: "Um tambor tem 200 L de diesel (0,85 kg/L) e pesa 15 kg vazio. Quanto pesa cheio?", resposta: 185, unidade: "kg", explicacao: "200 × 0,85 = 170 kg de diesel; 170 + 15 = 185 kg." },
      { id: "m8", tipo: "numero", enunciado: "Quanto pesa um palete com 4 desses tambores, se o palete vazio pesa 25 kg?", resposta: 765, unidade: "kg", explicacao: "4 × 185 = 740 kg; 740 + 25 = 765 kg." },
      { id: "m9", tipo: "escolha", enunciado: "A posição aguenta 700 kg. Quantos tambores de 185 kg cabem num palete de 25 kg?", opcoes: ["2", "3", "4", "5"], correta: 1, explicacao: "3 × 185 + 25 = 580 kg (cabe); 4 tambores dão 765 kg (não cabe)." },
      {
        id: "m10",
        tipo: "multipla",
        enunciado: "Marque os cuidados corretos com cilindros de gás:",
        opcoes: [
          { texto: "Sempre em pé e preso com corrente", correta: true },
          { texto: "Com capacete na válvula", correta: true },
          { texto: "Longe de calor e de óleo", correta: true },
          { texto: "Rolar no chão para mover mais rápido", correta: false },
          { texto: "Levantar pela válvula", correta: false },
        ],
        explicacao: "Cilindro fica em pé, preso, com capacete, longe de calor e de óleo; nunca é rolado nem pego pela válvula.",
      },
      { id: "m11", tipo: "escolha", enunciado: "Do que o fogo precisa?", opcoes: ["Só de combustível", "Combustível, ar e calor", "Ar e água", "Pressão e calor"], correta: 1, explicacao: "Sem um dos três (combustível, ar, calor), não há fogo." },
    ],
  },
  {
    id: "ex-recebimento",
    titulo: "Exercícios · Recebimento manual e automático",
    modulo: "recebimento",
    questoes: [
      {
        id: "r1",
        tipo: "classificar",
        enunciado: "Manual ou automático?",
        categorias: ["Manual", "Automático"],
        itens: [
          { texto: "Conta caixas e anota na prancheta", correta: 0 },
          { texto: "Lê a chave da NF e o sistema mostra os itens", correta: 1 },
          { texto: "Esteira lê e pesa cada caixa", correta: 1 },
          { texto: "Digita no sistema o que anotou no papel", correta: 0 },
          { texto: "Portal de RFID registra o palete", correta: 1 },
          { texto: "Olha cilindro por cilindro, procurando o capacete", correta: 0 },
        ],
        explicacao: "Manual: a pessoa confere e anota. Automático: leitor, esteira ou RFID registram direto no sistema.",
      },
      { id: "r2", tipo: "escolha", enunciado: "Onde fica o número do NOSSO pedido na nota fiscal do fornecedor?", opcoes: ["No campo do emitente", "Na chave de acesso", "Em dados adicionais", "No valor total"], correta: 2, explicacao: "O fornecedor informa “seu pedido” em dados adicionais; é o que liga a nota ao nosso pedido de compra." },
      { id: "r3", tipo: "escolha", enunciado: "Quem é o emitente da nota de uma compra que recebemos?", opcoes: ["Nós", "O fornecedor", "A transportadora", "O setor de compras"], correta: 1, explicacao: "A nota de entrada para nós é a nota de saída do fornecedor: ele é o emitente." },
      { id: "r4", tipo: "escolha", enunciado: "A nota diz 36 filtros e o pedido diz 40. O que fazer?", opcoes: ["Recusar toda a carga", "Receber os 36, registrar a divergência e avisar compras", "Dar entrada de 40", "Esperar os 4 que faltam para dar entrada"], correta: 1, explicacao: "Recebe-se o que veio, registra-se a divergência e avisa-se compras. O pedido fica com saldo de 4 em aberto." },
      { id: "r5", tipo: "numero", enunciado: "600 caixas no recebimento manual, 30 segundos por caixa. Quantos minutos?", resposta: 300, unidade: "min", explicacao: "600 × 30 = 18.000 s; 18.000 ÷ 60 = 300 min (5 h)." },
      { id: "r6", tipo: "numero", enunciado: "As mesmas 600 caixas na esteira, 4 segundos por caixa. Quantos minutos?", resposta: 40, unidade: "min", explicacao: "600 × 4 = 2.400 s; 2.400 ÷ 60 = 40 min." },
      { id: "r7", tipo: "numero", enunciado: "Qual a diferença entre os dois, em minutos?", resposta: 260, unidade: "min", explicacao: "300 − 40 = 260 min = 4 h 20 min." },
      { id: "r8", tipo: "numero", enunciado: "12 cilindros no manual, 30 segundos cada. Quantos minutos?", resposta: 6, unidade: "min", explicacao: "12 × 30 = 360 s = 6 min. Com tão pouco volume, uma esteira não compensa." },
      { id: "r9", tipo: "escolha", enunciado: "No recebimento automático, o que continua com a pessoa?", opcoes: ["Nada: a máquina faz tudo", "A inspeção visual: caixa amassada e vazamento", "Somar as quantidades", "Ler a chave da nota"], correta: 1, explicacao: "A máquina conta, mas não vê avaria. A inspeção visual continua com o conferente." },
      { id: "r10", tipo: "escolha", enunciado: "Segundo a CLT, qual o peso máximo que um empregado adulto pode remover sozinho?", opcoes: ["25 kg", "40 kg", "60 kg", "80 kg"], correta: 2, explicacao: "60 kg para adulto (art. 198); para menores de 18 anos, bem menos." },
      { id: "r11", tipo: "escolha", enunciado: "Quem pode operar a empilhadeira?", opcoes: ["Qualquer pessoa da doca", "O motorista do caminhão", "Só operador treinado, com cartão de nome e foto", "O conferente, se a carga for leve"], correta: 2, explicacao: "Empilhadeira só com operador treinado e identificado." },
      { id: "r12", tipo: "escolha", enunciado: "Um conferiu 12 cilindros em 40 min com prancheta; outro, 600 caixas em 40 min na esteira. Quem trabalhou certo?", opcoes: ["Só o da esteira", "Só o da prancheta", "Os dois: cada um usou o modo que serve à sua carga", "Nenhum dos dois"], correta: 2, explicacao: "Pouco volume e carga perigosa pedem manual; muito volume padronizado pede automático." },
    ],
  },
];

// ---------------------------------------------------------------- avaliações (nota mínima 70, como nos materiais)
export const AVALIACOES: Avaliacao[] = [
  {
    id: "av-fundamentos",
    titulo: "Avaliação · Fundamentos",
    modulo: "fundamentos",
    descricao: "Recebimento, expedição, etapas e documentos.",
    notaMinima: 70,
    questoes: [
      { id: "af1", tipo: "escolha", enunciado: "No offshore, o prazo que não pode ser perdido é:", opcoes: ["O corte do caminhão", "A janela do barco", "O horário da portaria", "O fechamento do mês"], correta: 1, explicacao: "Offshore: janela do barco. E-commerce: corte do caminhão." },
      { id: "af2", tipo: "escolha", enunciado: "Qual documento lista tudo o que vai no caminhão?", opcoes: ["Pedido de compra", "Ficha de conferência", "Romaneio", "Lista de separação"], correta: 2, explicacao: "O romaneio traz pedidos, notas, volumes, peso e o lacre." },
      { id: "af3", tipo: "numero", enunciado: "A equipe separa 150 pedidos por hora. Quantas horas para 900 pedidos?", resposta: 6, unidade: "h", explicacao: "900 ÷ 150 = 6 h." },
      { id: "af4", tipo: "escolha", enunciado: "Na portaria, a nota não bate com o pedido. O que fazer?", opcoes: ["Descarregar e resolver depois", "Não descarregar e chamar o líder ou o setor de compras", "Corrigir a nota à mão", "Liberar se a diferença for pequena"], correta: 1, explicacao: "Com diferença, não descarrega e chama o líder ou compras." },
      { id: "af5", tipo: "escolha", enunciado: "Qual é a primeira etapa do recebimento?", opcoes: ["Conferir", "Portaria", "Agendar", "Descarregar"], correta: 2, explicacao: "Agendar, portaria, descarregar, conferir, registrar, guardar." },
      { id: "af6", tipo: "escolha", enunciado: "O LPN é:", opcoes: ["O número da nota fiscal", "A etiqueta que identifica o palete", "O código do produto", "O número do lacre"], correta: 1, explicacao: "LPN é a “placa” do palete." },
      { id: "af7", tipo: "escolha", enunciado: "Como carregar o caminhão de entregas?", opcoes: ["Por ordem de peso", "O que entrega por último entra primeiro", "Por ordem alfabética do cliente", "Os maiores volumes por último"], correta: 1, explicacao: "Carrega-se na ordem das entregas: o último a ser entregue entra primeiro." },
    ],
  },
  {
    id: "av-materiais",
    titulo: "Avaliação · Materiais e produtos perigosos",
    modulo: "materiais",
    descricao: "Estados físicos, riscos, classes da ONU e peso de líquidos.",
    notaMinima: 70,
    questoes: [
      { id: "am1", tipo: "classificar", enunciado: "Estado físico:", categorias: ESTADOS, itens: [{ texto: "Acetileno", correta: 2 }, { texto: "Perfume", correta: 1 }, { texto: "Power bank", correta: 0 }, { texto: "Tinta com solvente", correta: 1 }], explicacao: "Acetileno é gás em cilindro; perfume e tinta são líquidos; power bank é sólido (com bateria de lítio)." },
      { id: "am2", tipo: "numero", enunciado: "Tambor de 200 L de diesel (0,85 kg/L) com tambor vazio de 22 kg: quanto pesa cheio?", resposta: 192, unidade: "kg", explicacao: "200 × 0,85 = 170; 170 + 22 = 192 kg." },
      { id: "am3", tipo: "numero", enunciado: "3 tambores de 192 kg sobre palete de 27 kg pesam quanto?", resposta: 603, unidade: "kg", explicacao: "3 × 192 = 576; 576 + 27 = 603 kg." },
      { id: "am4", tipo: "escolha", enunciado: "Por que o aerossol fica longe do sol e do calor?", opcoes: ["Porque perde o perfume", "Porque a pressão sobe e pode estourar", "Porque é classe 9", "Porque estraga com umidade"], correta: 1, explicacao: "Aerossol é gás sob pressão; o calor aumenta a pressão." },
      { id: "am5", tipo: "escolha", enunciado: "Alimentos ficam longe de químicos e combustíveis por causa de:", opcoes: ["Peso", "Contaminação", "Pressão", "Umidade"], correta: 1, explicacao: "O risco é contaminar os alimentos." },
      { id: "am6", tipo: "escolha", enunciado: "Na dúvida sobre um produto perigoso no recebimento:", opcoes: ["Recebe e pesquisa depois", "Não recebe e chama o líder", "Guarda junto dos outros", "Devolve sem registrar"], correta: 1, explicacao: "Na dúvida, não recebe: chame o líder." },
      { id: "am7", tipo: "escolha", enunciado: "Densidade é:", opcoes: ["Quanto pesa cada litro", "O volume do recipiente", "A pressão do gás", "A temperatura em que pega fogo"], correta: 0, explicacao: "Densidade = quanto pesa cada litro (kg/L)." },
    ],
  },
  {
    id: "av-recebimento",
    titulo: "Avaliação · Recebimento manual e automático",
    modulo: "recebimento",
    descricao: "Modos de recebimento, documentos do fornecedor e segurança na doca.",
    notaMinima: 70,
    questoes: [
      { id: "ar1", tipo: "escolha", enunciado: "Qual modo usar para poucos volumes e carga perigosa?", opcoes: ["Automático", "Manual", "Tanto faz", "Nenhum: recusa a carga"], correta: 1, explicacao: "Pouco volume e carga especial pedem inspeção visual: recebimento manual." },
      { id: "ar2", tipo: "escolha", enunciado: "O erro mais comum no recebimento automático é:", opcoes: ["Erro de digitação", "Etiqueta ilegível", "Contagem errada pelo conferente", "Nota sem chave"], correta: 1, explicacao: "Etiqueta rasgada ou ilegível vira exceção manual." },
      { id: "ar3", tipo: "numero", enunciado: "17 caixas na esteira, 4 segundos cada. Quantos segundos?", resposta: 68, unidade: "s", explicacao: "17 × 4 = 68 s = 1 min 8 s." },
      { id: "ar4", tipo: "escolha", enunciado: "A NR-11 limita o transporte manual de sacos a:", opcoes: ["30 metros", "60 metros", "100 metros", "Não há limite"], correta: 1, explicacao: "Até 60 m; acima disso, carrinho ou equipamento." },
      { id: "ar5", tipo: "escolha", enunciado: "Na esteira em movimento:", opcoes: ["Pode tirar a caixa presa com a mão", "Mão fora da esteira; botão de emergência à vista", "Só o líder pode parar a esteira", "Usar luva dispensa outros cuidados"], correta: 1, explicacao: "Mão fora da esteira em movimento e botão de emergência à vista." },
      { id: "ar6", tipo: "escolha", enunciado: "Para o fornecedor, a nota que recebemos é uma nota de:", opcoes: ["Entrada", "Saída (expedição)", "Devolução", "Transferência"], correta: 1, explicacao: "A expedição dele é o nosso recebimento." },
      {
        id: "ar7",
        tipo: "multipla",
        enunciado: "Marque o que vale para movimentação manual de carga:",
        opcoes: [
          { texto: "Carga perto do corpo, joelhos dobrados", correta: true },
          { texto: "Pesado ou longe: usar carrinho", correta: true },
          { texto: "Girar o tronco com o peso na mão", correta: false },
          { texto: "Na dúvida, pedir ajuda", correta: true },
        ],
        explicacao: "Carga perto do corpo, sem girar o tronco; carrinho quando pesar ou for longe; na dúvida, ajuda.",
      },
    ],
  },
];

export function exerciciosPorId(id: string) {
  return EXERCICIOS.find((e) => e.id === id);
}
export function avaliacaoPorId(id: string) {
  return AVALIACOES.find((a) => a.id === id);
}
