# TaskOne — Requisitos e regras de negócio (v0.1)

Escopo fechado conforme o briefing. **Nenhuma funcionalidade além das solicitadas** foi adicionada; os únicos complementos são de suporte necessário (justificados abaixo).

## Matriz de funcionalidades × protótipo

| Módulo | Requisito | No protótipo | Na produção (fase 2) |
|---|---|---|---|
| Autenticação | Cadastro, login, recuperação de senha | ✅ Funcional; código de recuperação exibido na tela (simula e-mail) | Hash Argon2id, sessão JWT/refresh, e-mail transacional, rate limit |
| Dashboard | Indicadores | ✅ 4 KPIs, concluídas/7 dias, status, progresso por projeto, próximos prazos, prioridade | Consultas agregadas no banco |
| Projetos | Criar, editar, excluir | ✅ CRUD com cor e descrição; exclusão em cascata com confirmação | Banco relacional |
| Tarefas | Prazos, prioridades, status | ✅ Prazo, prioridade (alta/média/baixa), status (a fazer/em andamento/concluída), responsável | Idem + validação no servidor |
| Equipe | Convidar usuários para projetos | ✅ Convite por e-mail; papéis Proprietário/Editor/Leitor; convite pendente vira membro no cadastro | Convite por e-mail com token |
| Pesquisa | Buscar e filtrar | ✅ Texto + projeto, status, prioridade, prazo, “atribuídas a mim”, ordenação, agrupamento | Índices / busca textual |
| Anexos | Anexar arquivos | ✅ Upload/arrastar, download e remoção (≤500 KB, no navegador) | Object storage (S3 compatível), URLs assinadas, antivírus |
| Notificações | Alertas de vencimento | ✅ Atrasada / vence hoje / vence em N dias (configurável) + projeto compartilhado | Job agendado diário + push (FCM/APNs) + e-mail |
| Configurações | Perfil, tema claro/escuro | ✅ Perfil, senha, tema Claro/Escuro/Sistema, preferências de alerta | Idem, persistido na conta |
| Administração | Gerenciar usuários | ✅ Listar/buscar, papel admin/usuário, ativar/desativar, excluir; rota bloqueada a não-admins | RBAC no servidor + auditoria |
| Exportação | CSV | ✅ Exporta a lista filtrada (UTF-8 com BOM, `;` — abre direto no Excel pt-BR) | Idem / geração no servidor |
| Sincronização | Web, Android, iOS | ✅ Simulada: indicador de sincronização; alterações em outra aba aparecem automaticamente; layout mobile + PWA | API única + apps nativos/híbridos |

## Regras de negócio

1. Toda tarefa pertence a exatamente um projeto; o criador do projeto é o **Proprietário**.
2. **Proprietário**: tudo, inclusive convidar, mudar papéis, editar/excluir projeto. **Editor**: cria/edita/conclui/exclui tarefas e anexos. **Leitor**: somente visualiza.
3. Excluir projeto exclui suas tarefas e convites (com confirmação explícita).
4. Concluir tarefa registra `completedAt`; reabrir limpa a data.
5. Tarefa é **atrasada** se não concluída e o prazo já passou (fim do dia).
6. Alertas: atrasada, vence hoje, vence em ≤ N dias (N = 1, 2, 3 ou 7; padrão 2). Só para o responsável, tarefas sem responsável ou o proprietário do projeto.
7. Responsável deve ser membro do projeto.
8. Administrador não pode remover o próprio acesso nem excluir a si mesmo; usuário dono de projetos não pode ser excluído sem transferir/excluir os projetos.
9. Conta desativada não consegue entrar.
10. Recuperação de senha responde da mesma forma para e-mails existentes ou não (evita enumeração de contas); código expira em 15 min.

## Complementos de suporte (justificados)
- **Alterar senha** em Configurações — parte de “perfil/segurança” e necessário com recuperação de senha.
- **Restaurar dados de demonstração** — apenas no protótipo, para testes repetíveis.
- **Agrupar lista por status/projeto** — forma de apresentar a pesquisa/filtros, sem nova regra de negócio.
