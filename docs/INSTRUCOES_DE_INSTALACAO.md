# Instruções de instalação

## Requisitos
- Node.js 22 ou superior e npm.
- PostgreSQL 15 ou superior.

## Passo a passo (desenvolvimento)
1. Instale as dependências: `npm install` (gera o cliente Prisma automaticamente).
2. Crie os bancos (exemplo com usuário próprio):
   ```sql
   CREATE USER logistica WITH PASSWORD 'escolha-uma-senha' CREATEDB;
   CREATE DATABASE logistica_dev OWNER logistica;
   CREATE DATABASE logistica_test OWNER logistica;
   ```
3. Copie `.env.example` para `.env` e preencha `DATABASE_URL`, `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`.
   Copie `.env.test.example` para `.env.test` apontando para o banco `*_test`.
4. Aplique as migrações e o seed: `npm run db:deploy && npm run db:seed`.
5. Rode: `npm run dev` e abra http://localhost:3000.

O seed cria a "Empresa de demonstração (fictícia)", os quatro perfis padrão e quatro usuários de demonstração
(administrador com o e-mail de `SEED_ADMIN_EMAIL`, e `gestor@`, `profissional@` e `estudante@` no mesmo domínio),
todos com a senha de `SEED_ADMIN_PASSWORD`. Troque as senhas depois do primeiro acesso.

## Testes
- `npm run verificar` — lint, tipos e testes unitários.
- `npm run test:integracao` — testes no banco de teste.
- `npm run test:e2e` — testes de interface (desktop e celular). Primeira vez: `npx playwright install chromium`.

## App HTML de arquivo único (sem servidor)
- Para usar: abra `integra-logistica.html` em qualquer navegador moderno (Chrome, Edge, Safari, Firefox), no computador ou no celular. Não precisa de internet nem de instalação.
- Os dados (histórico, favoritos, tema, perfil) ficam só naquele navegador. Use Configurações → Exportar dados para guardar uma cópia.
- Para gerar de novo a partir do código: `npm install` e `npm run html` (saída em `dist-html/`).

## Produção (resumo; guia completo na etapa 7)
`npm run build`, `npm run db:deploy` e `npm start`, com `NODE_ENV=production` e HTTPS obrigatório (o cookie de sessão é `Secure` em produção).
Backup diário do PostgreSQL (`pg_dump`) com retenção definida pelo responsável.
