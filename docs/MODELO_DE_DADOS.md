# Modelo de dados

Fonte da verdade: `prisma/schema.prisma`. Migrações em `prisma/migrations`.

## Princípios
- Toda tabela de dado empresarial tem `empresa_id`; toda consulta filtra pela empresa ativa da sessão.
- Cadastros não são apagados: `ativo = false`. Relações com histórico usam `ON DELETE RESTRICT`.
- Auditoria é somente inclusão.
- Movimentações de estoque (etapa 5) serão somente inclusão; correção por estorno; saldo alterado na mesma transação.

## Etapa 1 (implementado)
| Tabela | Finalidade | Regras |
| --- | --- | --- |
| empresas | Organização (inquilino) | `demonstracao` marca empresa fictícia; CNPJ único opcional |
| usuarios | Pessoa que acessa | E-mail único; `senha_hash` bcrypt; bloqueio por tentativas; tema preferido |
| papeis | Perfil de acesso por empresa | Único por (empresa, chave); `sistema` = perfil padrão |
| permissoes | Catálogo de permissões | Chave única (ex.: `gestao:ler`) |
| papel_permissoes | Permissões de cada perfil | Exclusão de permissão em uso é bloqueada |
| vinculos | Usuário × empresa × perfil | Um vínculo por usuário e empresa; `ativo` controla o acesso |
| sessoes | Sessões de login | Só o hash do token; empresa ativa; expiração |
| registros_auditoria | Operações relevantes | Índices por empresa/data e usuário/data |
| notificacoes | Avisos ao usuário | Lida/não lida; link opcional |
| favoritos | Atalhos do usuário | Único por (usuário, chave) |

## Etapas 5 e 6 no app HTML (implementado em `src/lib/gestao/tipos.ts`)
`Base` = categorias, produtos (código único, mínimo, peso, ONU/classe), endereços (rua-prédio-nível-posição),
movimentos (imutáveis: entrada, saída, transferência, ajuste ±, com origem e documento), fornecedores, pedidos de compra
(itens e recebido por produto), recebimentos (NF, itens da nota, contagem cega, divergências, aprovação),
pedidos de saída (prazo, separação por endereço, volumes, ruptura), romaneios, ocorrências, inventários (linhas
sistema × contado), execuções de checklist, auditoria e sequências de numeração. As mesmas entidades serão tabelas
no PostgreSQL com `empresa_id` quando a versão com servidor for publicada.

## Fase 2 no app HTML (implementado em `src/lib/gestao/tipos.ts`)
`Base` ganhou: transportadoras (modal, própria, ativo), veículos (identificação, tipo, capacidade em kg, transportadora),
entregas (romaneio, pedidos, destino, prazo combinado, peso, distância, custo frete/pedágio/outros, situação
em trânsito/entregue/não entregue, entregue em, completa, recebedor), devoluções (pedido, entrega, motivo, itens,
destino estoque/avaria, endereço), metas (indicador, alvo, tolerância), capacidade diária, ações 5W2H (o quê, por quê,
onde, quem, quando, como, quanto, situação, ocorrência ligada) e análises (ABC, GUT, Ishikawa, PDCA, SWOT, com conteúdo
saneado por tipo). Movimentos ganharam a origem "devolução"; ocorrências, os tipos extravio, recusa e devolução e as
referências entrega e devolução.

## Próximas etapas (planejado)
Cadastros (produto com densidade, classe e nº ONU, FDS; categoria; unidade de carga; fornecedor; cliente; transportadora; veículo),
armazenagem (armazém, doca, endereço com limite de peso, LPN), estoque (saldo, movimentação, inventário),
compras (pedido e itens), recebimento (agendamento, NF, item conferido, divergência, anexo),
expedição (pedido de venda, onda, lista de separação, volume, etiqueta, romaneio, evento de rastreio),
ocorrências, indicadores (definição, meta, medição), aprendizagem (área, conceito, conteúdo, fonte, trilha,
exercício, questão, avaliação, rubrica, tentativa, progresso), ligação de conceito e laboratório (base separada).
