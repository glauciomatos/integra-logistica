# Integra Logística — regras permanentes para as sessões de desenvolvimento

Leia também `AGENTS.md` (regras da versão do Next.js) e `docs/STATUS_DO_PROJETO.md` antes de começar.

## Produto
Plataforma integrada de logística com três ambientes: Gestão logística, Ferramentas técnicas e Aprendizagem.
Toda a interface é em **português do Brasil**. O nome provisório é "Integra Logística".

## Regras inegociáveis
1. Nada de tela estática nem botão sem função. Módulo ainda não feito usa a página "Em breve" (`src/app/(app)/[secao]/[modulo]`), alimentada por `src/lib/navegacao.ts`.
2. Dado fictício sempre identificado como demonstração (empresa com `demonstracao = true`, faixa amarela no topo).
3. Todo formulário valida no navegador **e** no servidor com o mesmo esquema Zod (`src/lib/validacao/esquemas.ts`).
4. Toda fórmula tem teste. Fórmula sem fonte não entra: cite o material (M1–M4, ver `docs/MATRIZ_DE_CONHECIMENTOS.md`) ou a obra da literatura, marcando "conteúdo complementar".
5. Não invente informação técnica que os materiais não trazem.
6. Não reproduza marcas, logotipos ou identidade visual dos materiais de referência nem do app de referência.
7. Integração externa não configurada (IA, consulta de NF-e) aparece como "pendente de configuração". Nunca simular resposta.
8. Nenhuma credencial no código. Use `.env` (modelo em `.env.example`). Chaves de API só no servidor.
9. Não declare nada concluído sem rodar os testes. Atualize `docs/STATUS_DO_PROJETO.md` ao fim de cada etapa.
10. Sem operação destrutiva em banco sem autorização do usuário (inclui `prisma migrate reset`).

## Arquitetura (resumo; detalhes em docs/ARQUITETURA.md)
- Next.js 16 (App Router, Turbopack), TypeScript, Tailwind 4, componentes próprios no padrão shadcn em `src/components/ui`.
- PostgreSQL + Prisma 7 (cliente gerado em `src/generated/prisma`, adaptador `@prisma/adapter-pg`).
- Sessão própria: token aleatório em cookie httpOnly, só o hash SHA-256 no banco (`src/lib/auth/sessao.ts`).
- Acesso: `obterContexto` / `exigirPermissao` / `exigirEmpresa` em `src/lib/auth/contexto.ts`. **Toda consulta de dado empresarial filtra por `ctx.empresa.id`.** Toda Server Action reverifica sessão e permissão.
- Permissões e perfis padrão: `src/lib/acesso/permissoes.ts`. Menu: `src/lib/navegacao.ts` (fonte única do menu, busca, visão geral e "Em breve").
- Auditoria de operações relevantes: `registrarAuditoria` (`src/lib/auditoria.ts`).
- Cadastros nunca são apagados: use `ativo = false`. Relações com histórico usam `onDelete: Restrict`.
- Temas por `data-tema` no `<html>`: `automatico`, `marinho-claro`, `marinho-escuro`, `roxo-escuro`. Cores só via tokens (`bg-superficie`, `text-destaque`…), nunca hex no componente.

- Calculadoras: `src/lib/calculadoras` (puro). Cada calculadora traz `verificacao` (casos esperados) usada nos testes e no botão "Conferir os cálculos". Nova fórmula só com fonte (material ou referência em `fontes.ts`) e caso de verificação.
- Aprendizagem: `src/lib/aprendizagem` (lições, questões, casos, trilha, simulações). Todo conteúdo novo cita o material (M1–M4); sem material, não invente: marque como complementar com fonte. Correção e progresso são puros e testados.
- Gestão: `src/lib/gestao` (puro). O saldo é SEMPRE a soma das movimentações (`saldos(base, ate?)`); nunca guarde saldo. Regras recebem `Contexto` (agora, usuário, novoId, podeRegistrar, podeAprovar) e devolvem `Resultado`. Divergência no recebimento, ajuste e diferença de inventário exigem `podeAprovar`. Cadastro com histórico é inativado, nunca excluído. `sanearBase` valida tudo que vem do navegador ou de backup (ids e códigos com padrão fixo, porque viram atributos HTML).
- Fase 2 (`src/lib/gestao/transportes.ts`, `distribuicao.ts`, `planejamento.ts`, `ferramentas.ts`): a entrega nasce do romaneio; OTD/OTIF de entrega usam `viaCalculadora`; "não entregue" conta como falha. Devolução em bom estado = movimento de entrada com origem `devolucao`; nunca mais do que foi enviado. Metas e capacidade só com `podeAprovar`, e a plataforma não sugere valores de meta. Conteúdo de análises passa por `sanearConteudo`. Telas em `html-app/gestao-fase2.ts` (recebe os auxiliares de `gestao.ts`).
- Relatórios: `src/lib/gestao/relatorios.ts` calcula indicadores com `viaCalculadora` (mesmas calculadoras das ferramentas). CSV via `paraCSV` (ponto e vírgula, BOM, proteção contra fórmula).
- Indicadores: `src/lib/indicadores` (fichas). Cada ficha aponta `calculo` para um slug de `TODAS_CALCULADORAS`; não repita fórmula.
- App HTML de arquivo único: `html-app/` (app.ts, gestao.ts, gestao-fase2.ts, estilo.css, modelo.html, pwa/) + `scripts/gerar-html.mjs` (gera também a PWA em `dist-pwa/`); reusa calculadoras, menu e perfis de `src/lib`. Sem recursos externos (CSP bloqueia rede).

## Convenções de código
- Nomes de domínio em português (arquivos, funções, tabelas). Tabelas em snake_case via `@@map`.
- Lógica pura em `src/lib/**` sem acesso a banco, para teste unitário. Acesso a banco só em arquivos com `import "server-only"`.
- Componentes reutilizáveis: `Botao`, `Cartao`, `CampoFormulario`, `Selecao`, `Selo`, `Aviso`, `EstadoVazio`, `CartaoIndicador`, `TituloPagina`.
- Alvos de toque com no mínimo 44 px; foco visível; rótulos ligados aos campos.

## Comandos
- `npm run dev` — desenvolvimento. `npm run build` — build de produção.
- `npm run verificar` — lint + tipos + testes unitários.
- `npm run test:integracao` — banco de teste (`.env.test`, banco terminado em `_test`).
- `npm run test:e2e` — Playwright (sobe servidor na porta 3100 com o banco de teste). Em ambiente sem download de navegador, defina `CHROMIUM_PATH`.
- `npm run db:migrate` / `db:deploy` / `db:seed`.
- `npm run html` — gera `dist-html/integra-logistica.html`. `npm run test:html` — gera e testa o app HTML (desktop, celular, offline) e a PWA servida por HTTP.
