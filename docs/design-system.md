# TaskOne Design System — v0.1

> Fonte única de verdade: [`prototype/css/tokens.css`](../prototype/css/tokens.css) (tokens) e [`prototype/css/components.css`](../prototype/css/components.css) (componentes).
> Telas de referência usadas para estabelecer o sistema: **Login**, **Dashboard** e **Tarefas**. As outras 5 telas foram construídas apenas com esses padrões.

## 1. Princípios

| Princípio | Na prática |
|---|---|
| **Minimalista** | Superfícies claras, bordas de 1px, sombra discreta; cor só onde carrega significado. |
| **Uma ação primária por tela** | Só um botão `btn-primary` visível por contexto (ex.: “Nova tarefa”). |
| **Estado nunca só por cor** | Badges de status/prazo sempre têm ícone + texto (acessibilidade e daltonismo). |
| **Tokens, não valores** | Componentes usam papéis (`--surface-1`, `--text-secondary`), nunca hex direto. |
| **Mobile-first na interação** | Alvos ≥ 40px; no mobile, navegação inferior + FAB e modais viram *bottom sheet*. |

## 2. Identidade

- **Nome/Marca:** TaskOne — marca quadrada arredondada com “check” branco.
- **Cor primária:** *One Iris* `#5b5ff0` (escala `--brand-50…700`).
- **Acento:** coral `#ff7a59` (uso pontual: ilustração do login, cor de projeto).
- **Tipografia:** Inter → fallback `system-ui` (sem download obrigatório; baixo custo e desempenho).

## 3. Tokens

### Cores (papéis)
| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| `--bg` | `#f5f6fa` | `#0e0f1a` | Fundo da aplicação |
| `--surface-1` | `#ffffff` | `#171828` | Cards, painéis, modais |
| `--surface-2` | `#f0f1f6` | `#1f2134` | Inputs, hover |
| `--border` | `#e3e5ee` | `#2a2c42` | Divisórias |
| `--text-primary` | `#14152b` | `#eef0fb` | Texto principal |
| `--text-secondary` | `#55576f` | `#b3b6cf` | Texto de apoio |
| `--text-muted` | `#8b8da3` | `#7d80a0` | Metadados |

O tema escuro é **selecionado** (valores próprios), não uma inversão automática. Preferência: Claro / Escuro / Sistema, salva por usuário.

### Status (reservados — sempre com ícone + rótulo)
| Token | Significado no TaskOne |
|---|---|
| `--good` | Concluída, conta ativa, “tudo em dia” |
| `--warning` | Vence amanhã, prioridade média, convite pendente |
| `--serious` | Vence hoje |
| `--critical` | Atrasada, prioridade alta, ações destrutivas |
| `--info` | Prioridade baixa, informativo |

### Visualização de dados
Paleta categórica de ordem fixa (`--series-1…4`: azul, laranja, água, amarelo), validada para daltonismo nos 3 primeiros slots (usados para os 3 status de tarefa). Regras: um eixo só, barras finas com topo arredondado 4px, gap de 2px entre segmentos, legenda sempre presente com ≥2 séries, tooltip ao passar o mouse.

### Escalas
- **Espaçamento:** grade de 4px — `--sp-1` (4) … `--sp-10` (40).
- **Raio:** `--r-sm` 6 · `--r-md` 10 (controles) · `--r-lg` 14 (cards) · `--r-xl` 20 (modais) · `--r-full`.
- **Tipo:** 12 / 13 / 15 (corpo) / 18 / 22 (título) / 28 (número-destaque).
- **Elevação:** `--shadow-1` (repouso) · `--shadow-2` (hover) · `--shadow-3` (modal/toast).
- **Movimento:** 120ms / 200ms, `cubic-bezier(.2,.8,.2,1)`.

## 4. Componentes

| Componente | Classe | Variações |
|---|---|---|
| Botão | `.btn` | `-primary`, `-secondary`, `-ghost`, `-danger`, `-sm`, `-block`; `.icon-btn` |
| Campo | `.field` + `.input/.select/.textarea` | `.input-icon` (ícone à esquerda), `.field-error` |
| Card | `.card`, `.card-header`, `.card-title`, `.card-sub` | — |
| Indicador (KPI) | `.stat`, `.stat-value`, `.stat-icon` | — |
| Badge | `.badge` | `-good`, `-warning`, `-serious`, `-critical`, `-info`; `.dot` |
| Avatar | `.avatar` | `-lg`, `.avatar-stack` |
| Progresso | `.progress > span` | cor do projeto |
| Linha de tarefa | `.task-row`, `.task-check`, `.task-meta` | `.done` |
| Tabela | `.table` | `.table-wrap` (scroll no mobile) |
| Modal / bottom sheet | `modal()` em `ui.js` | `wide`; vira *sheet* < 768px |
| Toast | `toast()` | ok / error |
| Abas / Segmentado | `.tabs`, `.segmented` | — |
| Estado vazio | `.empty` | — |
| Gráficos | `columnChart()`, `segmentedBar()` | tooltip via `data-tip` |

## 5. Layout responsivo

| Faixa | Navegação | Conteúdo |
|---|---|---|
| ≥ 1100px | Sidebar fixa 248px + topbar com busca | KPIs 4 colunas, grid 2/3 + 1/3 |
| 768–1100px | Sidebar + topbar | KPIs 2 colunas, grid 1 coluna |
| < 768px (Android/iOS) | Topbar compacta + **barra inferior com FAB** | 1 coluna, modais como *bottom sheet*, safe-area iOS |

## 6. Padrões de tela (reutilização)

1. **Cabeçalho de página** (`.page-head`): título + subtítulo contextual à esquerda, ação primária à direita.
2. **Barra de filtros** (`.toolbar`): busca + selects em uma linha acima da lista/gráfico.
3. **Lista agrupada** (`.task-group`): grupo com título + contador + itens.
4. **Formulário em modal**: título, campos em grid 2 colunas (1 no mobile), rodapé com ação destrutiva à esquerda e primária à direita.
5. **Confirmação destrutiva**: sempre diálogo explícito com o nome do item.

## 7. Acessibilidade (checklist)
- Contraste AA para texto; foco visível (`--focus-ring`) em todos os controles.
- `aria-label` em botões só-ícone; `role="alert"` nos erros de formulário; `Esc` fecha modais.
- Status nunca só por cor; gráficos com tooltip e números visíveis na legenda.
