# Plano de desenvolvimento

Plano aprovado em 15/12/2026. Documento de origem (matriz, arquitetura e MVP):
https://claude.ai/artifact/RAQWLJbtpW54ost1Ck2Md7

## Decisões aprovadas
1. Fórmulas que os materiais não trazem vêm da literatura clássica de logística, com a obra citada e o selo "conteúdo complementar".
2. MVP: estrutura central + calculadoras + indicadores + trilha de Recebimento e Expedição + gestão de estoque, recebimento e expedição.
3. Repositório: o responsável cria e informa o nome. Banco PostgreSQL; nenhum serviço pago sem autorização.
4. Cenários fictícios das aulas (Base Atlântica, CD Rápido, Casa Perfumada) usados como demonstração, sempre identificados.
5. Tema padrão azul-marinho; roxo escuro do app de referência como tema alternativo.

## Etapas
| Etapa | Entrega | Critério de conclusão |
| --- | --- | --- |
| 1. Estrutura central | Projeto, banco, login, empresas e perfis, layout, dashboard, documentação | Login e permissões testados; navegação responsiva |
| 2. Calculadoras | 12 calculadoras pedidas + 4 dos materiais (carga por posição, tempo de recebimento, separação × corte, conferência por peso) | Teste unitário por fórmula, com os exemplos dos materiais |
| 3. Indicadores | Biblioteca com 10 KPIs nos 9 campos exigidos | Fonte citada e cálculo testado |
| 4. Aprendizagem | Biblioteca, glossário, trilha básica de Recebimento e Expedição, exercícios, 2 estudos de caso com rubrica, progresso | Fluxo "do conceito à prática" ponta a ponta |
| 5. Gestão empresarial | Produtos, endereços, estoque e movimentações, pedido de compra básico, recebimento completo, expedição até o romaneio, ocorrências | Fluxos de recebimento e expedição; saldo coerente com o histórico |
| 6. Relatórios e integração | Relatórios, exportação PDF/planilha, atalhos "Aplicar na prática" | Fluxo do gestor; revisão de segurança |
| 7. Publicação | PWA offline nas ferramentas, instalação, hospedagem, backup | Homologação no ar; produção só com autorização |

Fase 2: transportes, distribuição, planejamento e ferramentas de gestão (ABC, GUT, Ishikawa, 5W2H, PDCA, SWOT) **concluídos no app HTML em 18/12/2026**. Restam: laboratório ampliado, segregação, leitura por câmera, aviso de envio e assistente de IA.
