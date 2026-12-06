# TaskOne

Gerenciador simples de projetos e tarefas — **projeto de referência permanente da fábrica de software**.
Web, Android e iOS.

> **Fase atual: 02 · Protótipo** (aguardando aprovação de Denilson).
> O protótipo **não é** o sistema de produção: usa dados fictícios e armazenamento local do navegador.

## Estrutura

```
prototype/          Protótipo navegável (HTML/CSS/JS puro, sem build, sem dependências)
  css/tokens.css      Design System — tokens (cores, tipo, espaço, raio, sombra, tema escuro)
  css/components.css  Design System — componentes
  css/app.css         Layout das telas e responsividade (desktop / mobile)
  js/store.js         "Backend" simulado: auth, permissões, CRUD, notificações, CSV (localStorage)
  js/ui.js            Ícones, modal, toast, gráficos SVG
  js/app.js           Roteador + 8 telas
docs/
  design-system.md    Design System documentado
  requisitos.md       Requisitos, regras de negócio e matriz de funcionalidades
  infraestrutura.md   Verificação da infraestrutura da fábrica (seção 8 do briefing)
tests/
  prototype.e2e.mjs   Testes E2E (Playwright) — 25 verificações, desktop + mobile
```

## Executar localmente

```bash
cd prototype && python3 -m http.server 8080
# abrir http://localhost:8080
```

Contas de demonstração (senha `demo123`): `admin@taskone.app` (administrador) e `ana@taskone.app` (usuária).

## Testes

```bash
npm i -D playwright && npx playwright install chromium
BASE_URL=http://localhost:8080 node tests/prototype.e2e.mjs
```

## Telas

| # | Tela | Rota |
|---|---|---|
| 01 | Login, cadastro e recuperação de senha | `#/login` |
| 02 | Dashboard | `#/dashboard` |
| 03 | Projetos | `#/projects` |
| 04 | Tarefas (busca, filtros, anexos, CSV) | `#/tasks` |
| 05 | Equipe (convites e permissões) | `#/team` |
| 06 | Notificações (vencimentos) | `#/notifications` |
| 07 | Configurações (perfil, tema, notificações, dispositivos) | `#/settings` |
| 08 | Administração (usuários) | `#/admin` |
