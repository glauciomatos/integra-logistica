# Arquitetura

## Visão geral
Monólito modular em um único projeto Next.js: interface e servidor juntos, três ambientes como módulos
que compartilham um núcleo (login, perfis, empresas, auditoria e, a partir da etapa 4, o mapa de conceitos
que liga conteúdo, ferramenta, exercício e tela operacional). Banco PostgreSQL único, com isolamento por empresa.

```
Navegador (computador, tablet, celular / PWA)
        │
Next.js (App Router)
 ├─ src/proxy.ts              verificação otimista de sessão (redireciona para /login)
 ├─ src/app/(publico)         login, offline
 ├─ src/app/(app)             área autenticada (layout com menu, cabeçalho e navegação inferior)
 ├─ src/lib/acoes             Server Actions (validação Zod + sessão + permissão + auditoria)
 ├─ src/lib/auth              sessão, senha, bloqueio, contexto de acesso
 ├─ src/lib/acesso            catálogo de permissões e perfis, regras de proteção
 ├─ src/lib/dados             consultas reutilizáveis (sempre com escopo de empresa/usuário)
 └─ src/components            ui (genéricos), layout, dashboard
        │
PostgreSQL (Prisma 7)
```

## Decisões técnicas
| Decisão | Motivo |
| --- | --- |
| Next.js 16.5, React 19, TypeScript | Versões estáveis atuais; um só projeto para telas e regras |
| Cache Components **desativado** | Quase toda tela depende da sessão e da empresa; renderização dinâmica por requisição é mais simples e evita vazar dado entre usuários via cache |
| Sessão própria em vez de Auth.js | Auth.js v5 segue em beta; a sessão própria é pequena, auditável e sem dependência externa: token de 256 bits no cookie httpOnly/SameSite=Lax/Secure, só o hash no banco, expiração de 12 h, revogação ao trocar senha ou inativar acesso |
| bcrypt custo 12 | Hash de senha padrão de mercado; comparação com hash falso quando o e-mail não existe, para não revelar cadastros |
| Bloqueio após 5 falhas por 15 min | Proteção contra tentativa de senha |
| Permissões por papel, papéis por empresa | Perfis configuráveis por empresa; os 4 padrão são criados no seed |
| Isolamento por `empresa_id` na camada de acesso | `exigirEmpresa` devolve a empresa ativa; toda consulta filtra por ela. Row-Level Security no PostgreSQL fica como reforço planejado (ver STATUS) |
| Exclusão lógica + `onDelete: Restrict` | Nenhum cadastro com histórico pode ser apagado |
| Auditoria somente inclusão | Login, falhas, troca de empresa, usuários, perfis e configurações |
| Componentes próprios no padrão shadcn/ui | A CLI do shadcn depende de download externo; os componentes seguem o mesmo padrão (cva + tailwind-merge) e ficam no repositório |
| Temas por variáveis CSS | Azul-marinho (padrão, claro/escuro) e roxo escuro (alternativo, inspirado no app de referência do usuário) |
| PWA | Manifesto, ícones e service worker que guarda só arquivos estáticos e a página offline. Páginas com dados da empresa não são guardadas no aparelho |
| Cabeçalhos de segurança | nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy |

## App HTML de arquivo único (etapa 2)
Decisão do usuário (15/12/2026): enquanto não há publicação, o app é entregue como um HTML único. O build (`scripts/gerar-html.mjs`)
empacota com esbuild `html-app/app.ts` + `src/lib/calculadoras` + `src/lib/navegacao.ts` + `src/lib/acesso/permissoes.ts`,
injeta os temas de `globals.css` e só os ícones Lucide usados. Rotas por `#/caminho`, estado em localStorage (`integra-logistica:v1`)
saneado ao carregar e ao importar backup, todo texto do usuário escapado, CSP sem acesso à rede. Não há segurança real nem
dados compartilhados nessa versão: isso fica com a versão Next.js + PostgreSQL.

### Etapas 5 a 7 no app HTML
- `html-app/gestao.ts`: telas de estoque, armazenagem, compras, recebimento, expedição, ocorrências, checklists, modelos de
  documentos e relatórios. Recebe do `app.ts` um núcleo (escape, ícones, cabeçalho, permissões, usuário) e guarda a base de
  gestão em `localStorage` (`integra-logistica:gestao:v1`), separada do estado do app. O backup exporta e importa as duas.
- `html-app/gestao-fase2.ts`: telas da fase 2 (transportes, distribuição, planejamento operacional e ferramentas de
  gestão). Recebe de `gestao.ts` os auxiliares de tela (campos, tabelas, aplicar resultado), para não repetir código.
- Fase 2 em `src/lib/gestao`: `transportes.ts` (cadastros, entregas, custos, OTD/OTIF de entrega), `distribuicao.ts`
  (etapa do pedido, devoluções), `planejamento.ts` (metas, carga × capacidade, plano de ação 5W2H) e `ferramentas.ts`
  (ABC, GUT, Ishikawa, PDCA, SWOT). Tudo puro e testado; a mesma `Base` e o mesmo backup.
- `src/lib/gestao`: regras puras (as mesmas que a versão com servidor usará sobre o PostgreSQL), relatórios, demonstração
  e saneamento. O saldo é derivado do histórico; não existe campo de saldo para ficar inconsistente.
- Permissões aplicadas nas regras (`Contexto.podeRegistrar/podeAprovar`) e na interface. No arquivo único elas organizam
  o uso, mas não são segurança real: quem tem o arquivo tem os dados do navegador. Segurança real = versão com servidor.
- PWA (`dist-pwa/`): mesmo HTML com manifesto, ícones e service worker (cache do app, sem rede para dados).
  Precisa ser servida por HTTPS para instalar. O arquivo único continua funcionando direto do disco.

## Integrações pendentes
- **Assistente Inteligente de Logística**: sem API configurada. A tela de configurações mostra "pendente de configuração". A chave (`AI_API_KEY`) ficará só no servidor, numa camada `src/lib/ia/` a criar.
- **Consulta de NF-e**: a plataforma valida a chave de 44 dígitos pelo dígito verificador; a consulta na Sefaz depende de serviço externo não configurado.

## Ambientes
Desenvolvimento (local, `.env`), teste (`.env.test`, banco `*_test`), homologação e produção (cada um com banco e `.env` próprios). Publicação em produção só com autorização do responsável.
