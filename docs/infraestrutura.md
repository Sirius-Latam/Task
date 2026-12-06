# Verificação da infraestrutura da fábrica (seção 8 do briefing)

Verificado em 06/12/2026 pelo agente Tecnologia, antes de iniciar o experimento.

| Item | Situação | Evidência / observação |
|---|---|---|
| Paperclip com orquestrador | ✅ Disponível | Agentes ativos: Agente Executivo (CEO), Tecnologia, Comercial, Marketing, Audiovisual |
| Skills `design`, `prototype`, `development`, `release`, `security` | ❌ **Não existem** | A empresa tem 14 skills (paperclip, slack, agentmail…), nenhuma das 5 da fábrica. O protótipo seguiu o fluxo do AGENTS.md de Tecnologia. |
| GitHub | ⚠️ Parcial | Token com push no repositório privado `Sirius-Latam/Task` (código enviado). Sem permissão de **Pages** nem leitura de **Actions**. O segundo token configurado (`GH_TOKEN`) é inválido ("Bad credentials"). |
| Ambiente de execução isolado | ✅ Disponível | Workspace isolado por tarefa; Node 24, Python 3. Sem navegador do sistema (Chromium foi baixado localmente só para os testes). |
| Hospedagem | ❌ **Não disponível** | Nenhuma credencial de hospedagem. GitHub Pages em repositório privado exige plano pago da organização ou repositório público. |
| Contas Google Play / Apple Developer | ❌ Não encontradas | Necessárias só na fase de Release. |
| Credenciais protegidas | ✅ Paperclip Secrets em uso (`GITHUB_TOKEN`, `GITHUB_TOKEN_TASK`) | — |
| Limites de execução e orçamento | ⚠️ Não verificado | Não há orçamento de hospedagem definido. |

## O que bloqueia a próxima etapa

**Publicar o protótipo online** depende de uma destas opções (decisão do Denilson):

1. **GitHub Pages (custo zero, recomendado):** tornar `Sirius-Latam/Task` público **ou** ativar Pages no plano pago; em *Settings → Pages → Source* escolher **GitHub Actions**. O workflow `.github/workflows/pages.yml` já está no repositório e publica `prototype/` a cada push. Alternativa: dar ao `GITHUB_TOKEN_TASK` as permissões *Pages: write* e *Actions: read* para a fábrica fazer sozinha.
2. **Outra hospedagem** (ex.: o Easypanel já usado pelo Paperclip): cadastrar a credencial em Paperclip Secrets.

## Necessário antes das fases seguintes
- Desenvolvimento: banco de dados gerenciado + hospedagem de API (definir provedor e orçamento).
- Release: contas Google Play (US$ 25 único) e Apple Developer (US$ 99/ano).
- Criar as 5 skills da fábrica para que o fluxo seja padronizado e reprodutível.
