// Estudos de caso A (offshore) e B (e-commerce), adaptados do material M4 para correção automática.
// Pontos por questão seguem a rubrica do material (15, 15, 15, 15, 10, 10, 10, 10 = 100; aprovação com 70).
// A questão 8 do material pede para revisar um texto gerado por IA. Aqui não há IA: o aluno escolhe qual aviso está correto.
import type { EstudoDeCaso } from "./tipos";

const ESTADOS = ["Sólido", "Líquido", "Gás"];

export const CASOS: EstudoDeCaso[] = [
  {
    id: "caso-offshore",
    titulo: "Versão A · Offshore: o caminhão do barco das 18h",
    segmento: "Offshore (óleo e gás)",
    material: "M4",
    resumo: "Recebimento manual de diesel, cilindros, tinta e cimento numa base de apoio, com divergências, avarias e prazo do barco.",
    notaMinima: 70,
    contexto: [
      {
        tipo: "texto",
        titulo: "A situação",
        paragrafos: [
          "Você é assistente de logística da Base Atlântica (fictícia), uma base de apoio offshore em Niterói. Ela recebe material de fornecedores e embarca tudo para as plataformas no barco de apoio.",
          "Quinta-feira, 7h50. Chega à Doca 1 o caminhão da Distribuidora Costa Verde (fictícia). A carga precisa estar conferida e guardada antes do barco das 18h. A base faz recebimento manual: conferência volume por volume, com ficha em papel.",
        ],
      },
      {
        tipo: "tabela",
        titulo: "Documento 1 · Nosso pedido de compra PC-2026-0390",
        colunas: ["Item", "Quantidade pedida"],
        linhas: [["Tambor de diesel marítimo 200 L", "8"], ["Cilindro de oxigênio", "4"], ["Cilindro de acetileno", "4"], ["Galão de tinta com solvente 18 L", "10"], ["Saco de cimento 50 kg", "40"]],
      },
      { tipo: "texto", titulo: "Documento 2 · Pedido de venda PV-4471 do fornecedor", paragrafos: ["Cliente: Base Atlântica. Referência do cliente: PC-2026-0390. Itens vendidos: 8 tambores de diesel, 4 cilindros de oxigênio, 4 cilindros de acetileno, 10 galões de tinta e 40 sacos de cimento."] },
      {
        tipo: "tabela",
        titulo: "Documento 3 · DANFE da NF-e 015.302",
        colunas: ["Campo", "O que está escrito"],
        linhas: [
          ["Emitente", "Distribuidora Costa Verde (fictícia) · São Gonçalo/RJ"],
          ["Destinatário", "Base Atlântica Apoio Offshore (fictícia) · Niterói/RJ"],
          ["Natureza da operação", "Venda de mercadoria"],
          ["Produtos", "Diesel marítimo 8 tambores · Oxigênio 4 cilindros · Acetileno 4 cilindros · Tinta com solvente 12 galões · Cimento 40 sacos"],
          ["Dados adicionais", "Seu pedido: PC-2026-0390 · Nosso pedido de venda: PV-4471"],
        ],
        nota: "Modelo didático · empresas fictícias · sem valor fiscal.",
      },
      {
        tipo: "lista",
        titulo: "O que o conferente viu no caminhão",
        itens: ["8 tambores de diesel. Um deles tem mancha de óleo escorrendo pela tampa.", "4 cilindros de oxigênio e 4 de acetileno, todos deitados, misturados no mesmo palete. Um cilindro de oxigênio tem graxa na válvula.", "12 galões de tinta.", "40 sacos de cimento. Três estão rasgados e molhados."],
      },
      {
        tipo: "lista",
        titulo: "Dados para as contas",
        itens: ["Densidade do diesel: 0,85 kg por litro.", "Tambor de aço vazio: 22 kg. Palete: 27 kg.", "Cada posição do porta-palete aguenta no máximo 700 kg.", "Tempo por volume: 2 minutos para descarregar e 1 minuto para conferir. Depois, 1 hora para arrumar tudo no contêiner do barco.", "Classes de risco da ONU: 2.1 gás inflamável · 2.2 gás não inflamável · 3 líquido inflamável."],
      },
    ],
    itens: [
      { secao: "1. Classificação", pontos: 5, questao: { id: "a1a", tipo: "classificar", enunciado: "Estado físico de cada item:", categorias: ESTADOS, itens: [{ texto: "Diesel marítimo", correta: 1 }, { texto: "Oxigênio", correta: 2 }, { texto: "Acetileno", correta: 2 }, { texto: "Tinta com solvente", correta: 1 }, { texto: "Cimento", correta: 0 }], explicacao: "Diesel e tinta: líquidos. Oxigênio e acetileno: gases. Cimento: sólido." } },
      { secao: "1. Classificação", pontos: 5, questao: { id: "a1b", tipo: "classificar", enunciado: "É inflamável?", categorias: ["Sim", "Não", "Não, mas faz o fogo crescer"], itens: [{ texto: "Diesel marítimo", correta: 0 }, { texto: "Oxigênio", correta: 2 }, { texto: "Acetileno", correta: 0 }, { texto: "Tinta com solvente", correta: 0 }, { texto: "Cimento", correta: 1 }], explicacao: "Erro comum: dizer que oxigênio é inflamável. Ele não queima, mas faz o fogo crescer." } },
      { secao: "1. Classificação", pontos: 5, questao: { id: "a1c", tipo: "classificar", enunciado: "Classe de risco:", categorias: ["2.1", "2.2", "3", "Sem classe"], itens: [{ texto: "Diesel marítimo (ONU 1202)", correta: 2 }, { texto: "Oxigênio (ONU 1072)", correta: 1 }, { texto: "Acetileno (ONU 1001)", correta: 0 }, { texto: "Tinta com solvente (ONU 1263)", correta: 2 }, { texto: "Cimento", correta: 3 }], explicacao: "Diesel e tinta: classe 3. Oxigênio: 2.2 (gás não inflamável). Acetileno: 2.1 (gás inflamável). Cimento: sem classe; estraga com umidade." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "a2a", tipo: "escolha", enunciado: "Quem é o emitente da nota?", opcoes: ["Base Atlântica", "Distribuidora Costa Verde", "A transportadora", "O setor de compras"], correta: 1, explicacao: "O emitente é o fornecedor, Distribuidora Costa Verde. Erro comum: dizer que é a Base Atlântica." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "a2b", tipo: "escolha", enunciado: "Em que campo da nota aparece o número do nosso pedido?", opcoes: ["Emitente", "Natureza da operação", "Produtos", "Dados adicionais"], correta: 3, explicacao: "Em dados adicionais: “Seu pedido: PC-2026-0390”." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "a2c", tipo: "escolha", enunciado: "Em que item os três documentos não batem?", opcoes: ["Diesel: 8 no pedido, 7 na nota", "Tinta: 10 nos pedidos, 12 na nota", "Cimento: 40 no pedido, 37 na nota", "Os três documentos batem"], correta: 1, explicacao: "Pedido de compra e pedido de venda dizem 10 galões; a nota diz 12. O fornecedor faturou 2 a mais. Erro comum: achar que está tudo certo porque o físico bate com a nota." } },
      { secao: "3. Conferência física", pontos: 8, questao: { id: "a3a", tipo: "classificar", enunciado: "Tipo de cada problema:", categorias: ["Falta", "Sobra", "Avaria", "Risco de segurança"], itens: [{ texto: "12 galões de tinta, pedido de 10", correta: 1 }, { texto: "Cilindros deitados e misturados", correta: 3 }, { texto: "Graxa na válvula do oxigênio", correta: 3 }, { texto: "3 sacos de cimento molhados", correta: 2 }], explicacao: "Galões a mais: sobra (receber 10 e segurar 2). Cilindros deitados: risco (descarregar sem rolar, separar e guardar em pé). Graxa com oxigênio: risco grave, pode pegar fogo (não receber). Sacos molhados: avaria (receber 37, bloquear 3)." } },
      { secao: "3. Conferência física", pontos: 7, questao: { id: "a3b", tipo: "escolha", enunciado: "O que fazer com o tambor com óleo escorrendo?", opcoes: ["Receber normalmente e guardar com os outros", "Não receber como bom: isolar sobre bacia de contenção, longe de calor, e registrar com foto", "Limpar a tampa e dar entrada", "Anotar 8 tambores bons para bater com a nota"], correta: 1, explicacao: "É avaria com risco (inflamável vazando). Erro comum: “arrumar” a quantidade para bater com a nota." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "a4a", tipo: "numero", enunciado: "Quanto pesa um palete com 4 tambores cheios?", resposta: 795, unidade: "kg", explicacao: "200 × 0,85 = 170 kg; 170 + 22 = 192 kg por tambor; 4 × 192 = 768; 768 + 27 = 795 kg." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "a4b", tipo: "escolha", enunciado: "O palete com 4 tambores cabe numa posição de 700 kg?", opcoes: ["Sim, sobra espaço", "Não: 795 kg passa de 700 kg; com 3 tambores dá 603 kg e cabe", "Sim, se tirar o palete", "Não dá para saber"], correta: 1, explicacao: "Erro comum: esquecer o tambor vazio e o palete (dá 680 kg e “cabe”)." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "a4c", tipo: "numero", enunciado: "Quantas posições são necessárias para os 8 tambores?", resposta: 3, unidade: "posições", explicacao: "3 + 3 + 2 → 3 posições: 603 kg, 603 kg e 411 kg. Erro comum: 8 ÷ 3 = 2,67 arredondado para 2." } },
      { secao: "5. Tempo", pontos: 4, questao: { id: "a5a", tipo: "numero", enunciado: "Quantos minutos levam a descarga e a conferência de todos os volumes?", resposta: 204, unidade: "min", explicacao: "Volumes: 8 + 4 + 4 + 12 + 40 = 68. Tempo por volume: 2 + 1 = 3 min. 68 × 3 = 204 min = 3 h 24 min." } },
      { secao: "5. Tempo", pontos: 3, questao: { id: "a5b", tipo: "escolha", enunciado: "Começando às 8h00, a que horas a carga fica pronta (com 1 h de contêiner)?", opcoes: ["10h04", "11h24", "12h24", "13h04"], correta: 2, explicacao: "8h00 + 3 h 24 min = 11h24 (fim da conferência); + 1 h = 12h24. Erro comum: converter 204 min em 2 h 04 min." } },
      { secao: "5. Tempo", pontos: 3, questao: { id: "a5c", tipo: "escolha", enunciado: "Dá tempo do barco das 18h?", opcoes: ["Sim, com 5 h 36 min de folga", "Sim, com 6 h 36 min de folga", "Não, atrasa 1 h", "Termina exatamente às 18h"], correta: 0, explicacao: "18h00 − 12h24 = 5 h 36 min de folga." } },
      { secao: "6. Modo", pontos: 5, questao: { id: "a6a", tipo: "escolha", enunciado: "Recebimento manual ou automático?", opcoes: ["Manual", "Automático"], correta: 0, explicacao: "Manual. Erro comum: escolher o automático só porque é mais rápido." } },
      { secao: "6. Modo", pontos: 5, questao: { id: "a6b", tipo: "multipla", enunciado: "Marque as razões corretas para essa escolha:", opcoes: [{ texto: "São poucos volumes (68)", correta: true }, { texto: "A carga é perigosa e exige inspeção visual (vazamento, graxa, cilindro deitado)", correta: true }, { texto: "O automático é sempre mais lento", correta: false }, { texto: "A esteira é mais barata que o manual", correta: false }], explicacao: "Poucos volumes e carga perigosa com inspeção visual: uma esteira não compensaria. A leitura da chave da NF-e ainda pode ajudar a puxar os itens no sistema." } },
      { secao: "7. Segurança e decisão", pontos: 5, questao: { id: "a7a", tipo: "multipla", enunciado: "Marque as regras de segurança corretas para esta descarga:", opcoes: [{ texto: "Cilindro em carrinho próprio, em pé, nunca rolado nem pego pela válvula", correta: true }, { texto: "Luva limpa, sem óleo, para mexer no oxigênio", correta: true }, { texto: "Tambor vazando sobre bacia de contenção, longe de faísca, com extintor perto", correta: true }, { texto: "Empilhadeira só com operador treinado e cartão de nome e foto", correta: true }, { texto: "Rolar os cilindros até a área de gases para ganhar tempo", correta: false }, { texto: "Guardar oxigênio junto do acetileno para facilitar a solda", correta: false }], explicacao: "Também valem: saco de 50 kg com carrinho ou paleteira, EPI e calço na roda do caminhão. Cilindro nunca rola; oxigênio fica separado do acetileno." } },
      { secao: "7. Segurança e decisão", pontos: 2.5, questao: { id: "a7b", tipo: "numero", enunciado: "Quantos tambores de diesel você recebe como bons?", resposta: 7, unidade: "tambores", explicacao: "Recebe 7; o tambor vazando fica isolado e bloqueado." } },
      { secao: "7. Segurança e decisão", pontos: 2.5, questao: { id: "a7c", tipo: "numero", enunciado: "Quantos sacos de cimento você recebe como bons?", resposta: 37, unidade: "sacos", explicacao: "Recebe 37 e bloqueia os 3 molhados. Decisão completa: 7 tambores, 4 acetilenos, 3 oxigênios, 10 galões e 37 sacos; diesel e tinta na área de inflamáveis, ventilada e sobre bacia; cilindros em pé, presos, oxigênio separado do acetileno; cimento no almoxarifado seco, sobre palete." } },
      {
        secao: "8. Revisão do aviso a compras",
        pontos: 10,
        questao: {
          id: "a8",
          tipo: "escolha",
          enunciado: "No material, esta questão pede para revisar um aviso gerado por IA. Qual destes avisos ao setor de compras está correto e completo?",
          opcoes: [
            "NF 015.302 / PC-2026-0390: recebemos 7 tambores, 3 oxigênios, 4 acetilenos, 10 galões e 37 sacos. Bloqueados: 1 tambor vazando, 1 oxigênio com graxa na válvula, 2 galões faturados a mais e 3 sacos molhados. Favor tratar com o fornecedor.",
            "NF 015.302 / PC-2026-0390: faltaram 2 galões de tinta e 3 sacos de cimento. O restante foi recebido sem problemas.",
            "NF 015.032 / PC-2026-0390: 1 tambor vazando e 3 sacos molhados foram bloqueados. Demais itens recebidos.",
          ],
          correta: 0,
          explicacao: "O aviso certo cita a NF 015.302 e o PC-2026-0390, os 2 galões a mais, o tambor vazando, o oxigênio com graxa e os 3 sacos molhados, e diz o que foi feito com cada um. Os outros trocam sobra por falta, esquecem o oxigênio ou erram o número da nota.",
        },
      },
    ],
  },
  {
    id: "caso-ecommerce",
    titulo: "Versão B · E-commerce: a entrega da Casa Perfumada",
    segmento: "E-commerce",
    material: "M4",
    resumo: "Recebimento automático com esteira e balança num CD de marketplace, com sobra, exceção de leitura e avaria.",
    notaMinima: 70,
    contexto: [
      {
        tipo: "texto",
        titulo: "A situação",
        paragrafos: [
          "Você é assistente de logística do CD Rápido (fictício), um centro de distribuição de marketplace em Niterói. O CD guarda e envia os produtos dos vendedores (fulfillment).",
          "Terça-feira, 9h. A vendedora Casa Perfumada (fictícia) entrega um lote na Doca 2. O CD faz recebimento automático: o leitor lê a chave da nota, as caixas passam na esteira com leitor de código de barras e balança, e o sistema compara tudo.",
        ],
      },
      {
        tipo: "tabela",
        titulo: "Documento 1 · Nosso aviso de envio AV-2026-0410 (o que a vendedora está autorizada a mandar)",
        colunas: ["Item", "Quantidade autorizada", "Caixas"],
        linhas: [["Perfume 100 mL", "48", "4 caixas de 12"], ["Desodorante aerossol 150 mL", "60", "5 caixas de 12"], ["Shampoo 400 mL", "36", "3 caixas de 12"], ["Power bank 10.000 mAh", "20", "2 caixas de 10"], ["Caneca térmica 500 mL", "24", "2 caixas de 12"]],
      },
      { tipo: "texto", titulo: "Documento 2 · Pedido de venda PV-2207 da vendedora", paragrafos: ["Cliente: CD Rápido. Referência do cliente: AV-2026-0410. Itens vendidos: 48 perfumes, 60 desodorantes aerossol, 36 shampoos, 30 power banks e 24 canecas térmicas."] },
      {
        tipo: "tabela",
        titulo: "Documento 3 · DANFE da NF-e 020.118",
        colunas: ["Campo", "O que está escrito"],
        linhas: [
          ["Emitente", "Casa Perfumada (fictícia) · Niterói/RJ"],
          ["Destinatário", "CD Rápido (fictício) · Niterói/RJ"],
          ["Natureza da operação", "Remessa para armazenagem"],
          ["Produtos", "Perfume 48 · Desodorante aerossol 60 · Shampoo 36 · Power bank 30 · Caneca térmica 24"],
          ["Transporte", "Volumes: 17 caixas"],
          ["Dados adicionais", "Seu aviso: AV-2026-0410 · Nosso pedido de venda: PV-2207"],
        ],
        nota: "Modelo didático · empresas fictícias · sem valor fiscal.",
      },
      {
        tipo: "tabela",
        titulo: "O que o sistema e o conferente viram",
        colunas: ["Caixa", "Leitura da esteira", "Observação"],
        linhas: [["16 caixas", "Lidas", "Conteúdo igual ao da nota, incluindo 3 caixas de power bank"], ["1 caixa de shampoo", "Não lida", "Etiqueta rasgada"], ["1 das caixas de shampoo lidas", "Lida", "Balança marcou 4,45 kg; a caixa está molhada por fora"]],
      },
      {
        tipo: "lista",
        titulo: "Dados para as contas",
        itens: ["Peso de 1 shampoo cheio: 0,45 kg. Caixa vazia: 0,4 kg.", "Na esteira, cada caixa leva 4 segundos. No recebimento manual, 30 segundos.", "Em um dia normal, o CD recebe 600 caixas.", "Classes de risco da ONU: 2.1 gás inflamável · 3 líquido inflamável · 9 diversos (por exemplo, bateria de lítio)."],
      },
    ],
    itens: [
      { secao: "1. Classificação", pontos: 5, questao: { id: "b1a", tipo: "classificar", enunciado: "Estado físico de cada item:", categorias: ESTADOS, itens: [{ texto: "Perfume", correta: 1 }, { texto: "Desodorante aerossol", correta: 2 }, { texto: "Shampoo", correta: 1 }, { texto: "Power bank", correta: 0 }, { texto: "Caneca térmica", correta: 0 }], explicacao: "Perfume e shampoo: líquidos. Aerossol: gás sob pressão na lata. Power bank e caneca: sólidos." } },
      { secao: "1. Classificação", pontos: 5, questao: { id: "b1b", tipo: "classificar", enunciado: "É inflamável?", categorias: ["Sim", "Não"], itens: [{ texto: "Perfume (tem álcool)", correta: 0 }, { texto: "Desodorante aerossol", correta: 0 }, { texto: "Shampoo", correta: 1 }, { texto: "Power bank", correta: 1 }, { texto: "Caneca térmica", correta: 1 }], explicacao: "Perfume e aerossol são inflamáveis. O power bank não é inflamável, mas tem bateria de lítio (classe 9). Erro comum: achar que perfume e desodorante não têm risco." } },
      { secao: "1. Classificação", pontos: 5, questao: { id: "b1c", tipo: "classificar", enunciado: "Classe de risco:", categorias: ["2.1", "3", "9", "Sem classe"], itens: [{ texto: "Perfume (ONU 1266)", correta: 1 }, { texto: "Desodorante aerossol (ONU 1950)", correta: 0 }, { texto: "Shampoo", correta: 3 }, { texto: "Power bank (ONU 3480)", correta: 2 }, { texto: "Caneca térmica", correta: 3 }], explicacao: "Perfume: 3. Aerossol: 2.1. Power bank: 9. Shampoo e caneca: sem classe (o risco do shampoo é vazar)." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "b2a", tipo: "escolha", enunciado: "Quem é a emitente da nota?", opcoes: ["CD Rápido", "Casa Perfumada", "O marketplace", "A transportadora"], correta: 1, explicacao: "A emitente é a vendedora, Casa Perfumada. A natureza é “remessa para armazenagem”, porque no fulfillment o produto continua sendo dela." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "b2b", tipo: "escolha", enunciado: "Em que campo aparece o número do nosso aviso?", opcoes: ["Natureza da operação", "Transporte", "Dados adicionais", "Destinatário"], correta: 2, explicacao: "Em dados adicionais: “Seu aviso: AV-2026-0410”." } },
      { secao: "2. Documentos", pontos: 5, questao: { id: "b2c", tipo: "escolha", enunciado: "Em que item os três documentos não batem?", opcoes: ["Perfume", "Shampoo", "Power bank: o aviso autoriza 20; o pedido de venda e a nota trazem 30", "Os três documentos batem"], correta: 2, explicacao: "A vendedora mandou 10 power banks a mais do que o autorizado. Erro comum: comparar só a nota com o pedido de venda (eles batem) e esquecer o nosso aviso." } },
      { secao: "3. Conferência física", pontos: 8, questao: { id: "b3a", tipo: "classificar", enunciado: "Tipo de cada problema:", categorias: ["Falta", "Sobra", "Avaria", "Exceção de leitura"], itens: [{ texto: "3ª caixa de power bank (10 un.)", correta: 1 }, { texto: "Caixa de shampoo sem leitura (etiqueta rasgada)", correta: 3 }, { texto: "Caixa de shampoo leve e molhada", correta: 2 }], explicacao: "Power bank a mais: sobra (não dar entrada sem autorização, bloquear e avisar a vendedora). Etiqueta rasgada: exceção de leitura. Caixa leve e molhada: avaria por vazamento (separar, contar, registrar; limpar e sinalizar o piso)." } },
      { secao: "3. Conferência física", pontos: 7, questao: { id: "b3b", tipo: "escolha", enunciado: "O que fazer com a caixa de shampoo que a esteira não leu?", opcoes: ["Dar entrada pela quantidade da nota", "Devolver para a vendedora", "Conferir na mão: abrir, contar 12, registrar no coletor e etiquetar de novo", "Passar de novo na esteira até ler"], correta: 2, explicacao: "Etiqueta ilegível vira exceção manual: o conferente abre, conta e registra." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "b4a", tipo: "numero", enunciado: "Quanto deveria pesar uma caixa cheia de shampoo (12 frascos)?", resposta: 5.8, tolerancia: 0.001, unidade: "kg", explicacao: "12 × 0,45 = 5,4 kg; 5,4 + 0,4 = 5,8 kg." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "b4b", tipo: "numero", enunciado: "Qual a diferença para a caixa que marcou 4,45 kg?", resposta: 1.35, tolerancia: 0.001, unidade: "kg", explicacao: "5,8 − 4,45 = 1,35 kg." } },
      { secao: "4. Peso", pontos: 5, questao: { id: "b4c", tipo: "numero", enunciado: "Quantos frascos faltam ou vazaram?", resposta: 3, unidade: "frascos", explicacao: "1,35 ÷ 0,45 = 3 frascos. Erro comum: esquecer a caixa vazia; a conta dá 0,95 kg e não fecha em frascos inteiros." } },
      { secao: "5. Tempo", pontos: 3, questao: { id: "b5a", tipo: "numero", enunciado: "Quantos segundos a esteira leva para as 17 caixas?", resposta: 68, unidade: "s", explicacao: "17 × 4 = 68 s = 1 min 8 s." } },
      { secao: "5. Tempo", pontos: 3, questao: { id: "b5b", tipo: "numero", enunciado: "E o recebimento manual das 17 caixas, em segundos?", resposta: 510, unidade: "s", explicacao: "17 × 30 = 510 s = 8 min 30 s." } },
      { secao: "5. Tempo", pontos: 4, questao: { id: "b5c", tipo: "numero", enunciado: "Num dia de 600 caixas, quantos minutos a esteira economiza em relação ao manual?", resposta: 260, unidade: "min", explicacao: "Manual: 600 × 30 = 18.000 s = 300 min. Esteira: 600 × 4 = 2.400 s = 40 min. Diferença: 260 min = 4 h 20 min. Erro comum: dividir por 60 só uma vez e responder 300 h." } },
      { secao: "6. Modo", pontos: 5, questao: { id: "b6a", tipo: "escolha", enunciado: "O recebimento automático resolveu tudo sozinho?", opcoes: ["Sim", "Não"], correta: 1, explicacao: "Não. Erro comum: achar que o automático dispensa o olho humano." } },
      { secao: "6. Modo", pontos: 5, questao: { id: "b6b", tipo: "multipla", enunciado: "Marque o que ainda depende do conferente:", opcoes: [{ texto: "A caixa com etiqueta rasgada (exceção manual)", correta: true }, { texto: "A caixa molhada (avaria que a máquina não vê)", correta: true }, { texto: "A decisão sobre os 10 power banks a mais", correta: true }, { texto: "Somar as caixas lidas pela esteira", correta: false }], explicacao: "Também depende da pessoa a segurança da doca. Somar as caixas lidas o sistema faz." } },
      { secao: "7. Segurança e decisão", pontos: 5, questao: { id: "b7a", tipo: "multipla", enunciado: "Marque as regras de segurança corretas para esta doca:", opcoes: [{ texto: "Mão fora da esteira em movimento e botão de emergência à vista", correta: true }, { texto: "Piso molhado sinalizado e limpo", correta: true }, { texto: "Caixa de power bank danificada isolada, porque bateria de lítio danificada pode esquentar", correta: true }, { texto: "Perfume e aerossol longe de calor e sol", correta: true }, { texto: "Guardar os power banks junto dos perfumes", correta: false }, { texto: "Tirar com a mão a caixa presa com a esteira ligada", correta: false }], explicacao: "Também valem: empilhadeira só com operador treinado e caixa levantada perto do corpo, com os joelhos dobrados." } },
      { secao: "7. Segurança e decisão", pontos: 2.5, questao: { id: "b7b", tipo: "numero", enunciado: "Quantos shampoos bons você recebe?", resposta: 33, unidade: "frascos", explicacao: "36 − 3 avariados = 33." } },
      { secao: "7. Segurança e decisão", pontos: 2.5, questao: { id: "b7c", tipo: "numero", enunciado: "Quantos power banks você recebe (dá entrada)?", resposta: 20, unidade: "un.", explicacao: "Os 20 autorizados; os 10 a mais ficam bloqueados até a autorização. Decisão completa: 48 perfumes, 60 aerossóis, 33 shampoos, 20 power banks e 24 canecas; perfume na área de inflamáveis, aerossol na área de gases longe de calor, power bank longe dos inflamáveis, shampoo e canecas em prateleira comum." } },
      {
        secao: "8. Revisão do aviso à vendedora",
        pontos: 10,
        questao: {
          id: "b8",
          tipo: "escolha",
          enunciado: "No material, esta questão pede para revisar um aviso gerado por IA. Qual destes avisos à vendedora está correto e completo?",
          opcoes: [
            "NF 020.118 / AV-2026-0410: recebemos tudo, mas 3 shampoos vieram a menos. Favor enviar a reposição.",
            "NF 020.118 / AV-2026-0410: 10 power banks enviados acima do autorizado estão bloqueados aguardando sua autorização. 3 shampoos chegaram avariados (vazamento) e foram registrados como avaria. Demais itens recebidos.",
            "NF 020.181 / AV-2026-0410: 10 power banks estão bloqueados. Demais itens recebidos.",
          ],
          correta: 1,
          explicacao: "O aviso certo cita a NF 020.118 e o AV-2026-0410, os 10 power banks bloqueados aguardando autorização e os 3 shampoos registrados como avaria. Os outros erram o número da nota, tratam avaria como falta ou esquecem os shampoos.",
        },
      },
    ],
  },
];

export function casoPorId(id: string) {
  return CASOS.find((c) => c.id === id);
}
