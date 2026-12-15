# Status do projeto

Atualizado em 15/12/2026 · **Etapas 1 a 4 concluídas.** Próxima: etapa 5 (gestão empresarial).

## Etapa 4 — aprendizagem (no app HTML)
- Conteúdo em `src/lib/aprendizagem`, escrito a partir dos materiais M1 a M4 (fonte indicada em cada lição e caso):
  10 lições em 6 áreas, glossário com 26 termos, 3 listas de exercícios (35 questões), 3 avaliações de módulo (21 questões),
  2 estudos de caso (offshore e e-commerce, 100 pontos pela rubrica do material) e 2 simulações.
- Trilha "Recebimento e Expedição" com 4 módulos e 20 etapas; critérios: lições lidas, 70% nos exercícios,
  simulações feitas, nota ≥ 70 nas avaliações e nos casos. Vale a melhor nota.
- Telas: biblioteca (filtro por área, glossário com busca), lição (pontos-chave, links para calculadoras/indicadores,
  "marcar como lida", próxima etapa), trilha (progresso por módulo), exercícios (correção na hora com explicação),
  avaliações e estudos de caso (exigem todas as respostas, nota, pontos por seção, gabarito comentado),
  laboratório (separação até o corte; doca manual × automático com comparação de tempos).
- Progresso salvo no aparelho e saneado ao carregar/importar; dashboard mostra o anel da trilha e o próximo passo.
- Questões de IA do material (aviso ao fornecedor) viraram "escolha o aviso correto": nenhuma resposta simulada de IA.
- Testes: 15 testes unitários de correção e progresso; 9 testes de tela novos (8 no computador, 1 no celular offline).
  Totais: 106 unitários e 26 de tela, todos passando; lint e typecheck sem erros.

## Etapa 3 — biblioteca de indicadores (no app HTML)
- 10 indicadores (`src/lib/indicadores`): OTIF, OTD, giro, cobertura, acuracidade, taxa de ruptura, produtividade de separação,
  ocupação, custo logístico e nível de serviço.
- Cada ficha: definição, objetivo, fórmula, unidade, dados necessários, frequência (sugestão), exemplo, interpretação,
  ações corretivas, sentido (maior/menor melhor ou faixa), indicadores relacionados, ligação com os materiais (quando existe) e fonte.
- Cálculo na própria ficha: 4 cálculos novos (OTIF, OTD, ruptura, custo logístico em `calculadoras/indicadores.ts`) e
  reaproveitamento das calculadoras da etapa 2 para os outros 6. Conferência dos cálculos e histórico também na ficha.
- Integração: calculadora mostra link para a ficha do indicador; busca encontra indicadores; dashboard, atalhos e navegação inferior.


## Etapa 2 — calculadoras (app HTML de arquivo único)
A pedido do usuário, a etapa 2 foi entregue como **app HTML de arquivo único** (`npm run html` → `dist-html/integra-logistica.html`),
que abre direto no navegador, funciona sem internet e guarda os dados só no aparelho (localStorage). A versão Next.js
continua no repositório e usa o mesmo motor de cálculo (`src/lib/calculadoras`).
- 16 calculadoras: giro, cobertura, estoque de segurança (lead time fixo ou variável), ponto de pedido, lote econômico,
  acuracidade, ocupação, produtividade, lead time, nível de serviço, custo de transporte, frete, e 4 dos materiais
  (carga por posição, tempo de recebimento, conferência por peso, separação até o corte).
- Cada uma: campos com validação, cálculo automático ao digitar, fórmula no topo, resultado com faixa de situação,
  interpretação, contas passo a passo (quando cabe), premissas, explicação, exemplo (rotulado fictício ou do material),
  fonte (material ou "conteúdo complementar" com referência) e botão **Conferir os cálculos** (roda os casos de teste na tela).
- App HTML: menu lateral, cabeçalho com busca, notificações e usuário, dashboard com os três ambientes, indicadores de resumo
  com dados reais do aparelho, favoritas, atividades recentes (histórico de cálculos), trilhas (estado vazio), andamento,
  atalhos; visão geral; perfis e permissões; configurações (4 temas, perfil de demonstração, backup exportar/importar,
  apagar dados); páginas "Em breve" sem dados simulados; navegação inferior e gaveta no celular.
- O perfil no app HTML é **apenas demonstração local** (muda o menu); o controle de acesso real é o da versão com servidor.


## Etapa 1 — funcionalidades implementadas
- Projeto Next.js 16 + TypeScript + Tailwind 4 + Prisma 7 + PostgreSQL, com migração inicial e seed.
- Login com e-mail e senha (bcrypt), sessão no banco com token em cookie httpOnly, bloqueio após 5 falhas, saída.
- Proteção de rotas (proxy + verificação no servidor em cada página e ação), página de acesso negado.
- Multiempresa: vínculo usuário × empresa × perfil, empresa ativa na sessão, seletor de empresa no cabeçalho.
- Quatro perfis padrão (Administrador, Gestor, Profissional, Estudante) com permissões configuráveis por empresa.
- Layout: menu lateral (computador), gaveta e navegação inferior (celular), cabeçalho com busca, notificações e menu do usuário.
- Dashboard: acesso aos três ambientes, indicadores de resumo com dados reais, atividades recentes, alertas, favoritos,
  trilhas e atalhos de calculadoras (com estado vazio informando a etapa).
- Visão geral com favoritos; atividades recentes (auditoria); notificações com "marcar como lidas".
- Preferências: 4 temas (automático, azul-marinho claro e escuro, roxo escuro) salvos no usuário.
- Minha conta: troca de senha com encerramento das outras sessões e notificação.
- Administração: usuários (cadastrar, mudar perfil, inativar/reativar), perfis e permissões (matriz), dados da empresa e status das integrações.
- Páginas "Em breve" para os módulos das próximas etapas, sem botões de ação.
- PWA: manifesto, ícones, service worker e página offline.
- Auditoria de operações relevantes e cabeçalhos de segurança.
- Documentação: CLAUDE.md, ARQUITETURA, PLANO, MODELO_DE_DADOS, MATRIZ_DE_CONHECIMENTOS, INSTRUCOES_DE_INSTALACAO.

## Testes realizados (15/12/2026)
| Tipo | Comando | Resultado |
| --- | --- | --- |
| Lint e tipos | `npm run lint`, `npm run typecheck` | Sem erros |
| Unitários (Vitest) | `npm test` | 43 de 43 passando |
| Integração (banco de teste) | `npm run test:integracao` | 7 de 7 passando |
| Interface (Playwright, desktop e celular) | `npm run test:e2e` | 17 de 17 passando |
| Build de produção | `npm run build` | Sem erros |
| Etapa 2: unitários (motor de cálculo) | `npm test` | 76 de 76 passando (33 novos: números, catálogo, todos os casos de verificação, validação) |
| Etapa 2: app HTML (Playwright, desktop e celular, offline) | `npm run test:html` | 13 de 13 passando |
| Etapa 3: unitários (fichas e cálculos) | `npm test` | 91 de 91 passando |
| Etapa 3: app HTML com indicadores | `npm run test:html` | 17 de 17 passando |
| Verificação visual | Capturas do dashboard em desktop, celular e tema roxo | Revisado; ajustes de iniciais, contraste do topo e atalhos por perfil feitos |

Os testes de interface cobrem: redirecionamento sem login, validação do login, mensagem genérica de erro, menu por perfil,
bloqueio de rotas sem permissão, página "Em breve" sem botões, 404, dashboard, busca, favoritos, tema persistente,
cadastro de usuário com validação e persistência, inativação, proteção do perfil Administrador, retirada de permissão
refletida no menu, dados da empresa com validação de CNPJ, gaveta e navegação inferior no celular sem rolagem horizontal.

## Funcionalidades pendentes
- Etapas 5 a 7 do plano (gestão, relatórios, publicação).
- Trilhas de outras áreas (estoques, transportes, compras) dependem de material de base.
- Progresso de aprendizagem por usuário no servidor (hoje fica no aparelho).
- Acompanhamento de indicadores ao longo do tempo (série histórica e gráfico) fica para a etapa 6 (relatórios).
- Página de calculadoras na versão Next.js (o motor e os testes já estão prontos; falta a tela).
- Row-Level Security no PostgreSQL como reforço do isolamento (hoje o isolamento é feito na camada de acesso do servidor).
- Recuperação de senha por e-mail (depende de serviço de e-mail; não configurado).
- Criação de perfis personalizados (hoje os 4 padrão são editáveis).
- Assistente de IA e consulta de NF-e: pendentes de configuração externa.

## Problemas identificados
- Fator de cubagem e tarifas de frete variam por transportadora: a calculadora pede o valor e avisa para confirmar.
- No app HTML não há service worker (não funciona em `file://`); por ser um arquivo único sem dependências externas, ele já funciona offline.
- O navegador do Playwright não pôde ser baixado neste ambiente; os testes usaram um Chromium já instalado via `CHROMIUM_PATH`.
- `prisma migrate reset` exige autorização explícita; os testes de integração usam `migrate deploy` e dados com identificador único por execução.
- Ainda sem repositório Git remoto: o código está salvo na pasta do projeto até o repositório ser criado.

## Próximas atividades
1. Etapa 5: estoque (produtos, categorias, entradas, saídas, saldo, histórico, mínimo e alertas) e armazenagem.
2. Enviar o código para o repositório assim que ele for criado.
