// =========================================================
// TaskOne prototype — router + screens
// =========================================================
import * as S from './store.js';
import { icon, logoMark, esc, avatar, fmtDate, fmtDateTime, fmtSize, toast, modal, confirmDialog, columnChart, segmentedBar, bindChartTips } from './ui.js';

const app = document.getElementById('app');
const state = { filters: { q: '', project: '', status: '', priority: '', due: '', assignee: '', sort: 'due' }, group: 'status', teamProject: '', authMode: 'login', resetEmail: '', settingsTab: 'profile' };

// ---------------- Theme ----------------
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const u = S.currentUser();
  const pref = u ? S.getPrefs(u).theme : (localStorage.getItem('taskone.theme') || 'system');
  const dark = pref === 'dark' || (pref === 'system' && mq.matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e0f1a' : '#f5f6fa');
}
mq.addEventListener('change', applyTheme);

// ---------------- Router ----------------
const routes = {
  dashboard: { title: 'Dashboard', icon: 'home', render: Dashboard },
  projects: { title: 'Projetos', icon: 'folder', render: Projects },
  tasks: { title: 'Tarefas', icon: 'checkSquare', render: Tasks },
  team: { title: 'Equipe', icon: 'users', render: Team },
  notifications: { title: 'Notificações', icon: 'bell', render: Notifications },
  settings: { title: 'Configurações', icon: 'settings', render: Settings },
  admin: { title: 'Administração', icon: 'shield', render: Admin, admin: true },
};
function parseHash() { const [path, query] = location.hash.replace(/^#\/?/, '').split('?'); return { path: path || 'dashboard', params: new URLSearchParams(query || '') }; }
export function go(path) { location.hash = '#/' + path; }
window.addEventListener('hashchange', render);
S.onChange((src) => { if (src === 'remote') { render(); toast('Alterações sincronizadas de outro dispositivo'); } });

function render() {
  applyTheme();
  const u = S.currentUser();
  const { path, params } = parseHash();
  if (!u) return Auth(params);
  if (path === 'login') return go('dashboard');
  const route = routes[path] || routes.dashboard;
  if (path.startsWith('tasks') && params.get('project')) state.filters.project = params.get('project');
  Shell(u, path in routes ? path : 'dashboard', route);
}

// ---------------- Shell ----------------
function Shell(u, path, route) {
  const notifs = S.notifications(u); const unread = notifs.filter((n) => !n.read).length;
  const projs = S.myProjects(u);
  const navItem = (key, label, ic, badge) => `<a href="#/${key}" class="${path === key ? 'active' : ''}">${icon(ic)}<span>${label}</span>${badge ? `<span class="badge badge-critical">${badge}</span>` : ''}</a>`;
  const sync = S.getDb().sync;
  app.innerHTML = `
  <div class="shell">
    <aside class="sidebar" aria-label="Navegação principal">
      <div class="brand">${logoMark()} TaskOne</div>
      <nav class="nav">
        ${navItem('dashboard', 'Dashboard', 'home')}
        ${navItem('tasks', 'Tarefas', 'checkSquare')}
        ${navItem('projects', 'Projetos', 'folder')}
        ${navItem('team', 'Equipe', 'users')}
        ${navItem('notifications', 'Notificações', 'bell', unread)}
        <div class="nav-label">Projetos</div>
        ${projs.slice(0, 6).map((p) => `<a class="proj-link" href="#/tasks?project=${p.id}"><span class="proj-dot" style="background:${esc(p.color)}"></span><span class="truncate">${esc(p.name)}</span></a>`).join('')}
        <div class="nav-label">Conta</div>
        ${navItem('settings', 'Configurações', 'settings')}
        ${u.role === 'admin' ? navItem('admin', 'Administração', 'shield') : ''}
      </nav>
      <div class="sidebar-foot stack">
        <button class="sync-pill" id="syncBtn" style="border:0;cursor:pointer" title="Sincronizar agora"><span class="live"></span><span class="grow" style="text-align:left">Sincronizado · ${fmtDateTime(sync.lastSync)}</span>${icon('sync', 'icon-sm')}</button>
        <div class="row">${avatar(u)}<div class="grow"><div class="small truncate" style="font-weight:600">${esc(u.name)}</div><div class="xs muted truncate">${esc(u.email)}</div></div>
        <button class="icon-btn" id="logoutBtn" title="Sair" aria-label="Sair">${icon('logout')}</button></div>
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div class="mobile-brand brand">${logoMark()}</div>
        <h1 class="hide-mobile" style="font-size:var(--fs-lg)">${route.title}</h1>
        <div class="mobile-brand grow" style="font-weight:600">${route.title}</div>
        <div class="grow hide-mobile"></div>
        <div class="search input-icon">${icon('search')}<input class="input" id="globalSearch" placeholder="Buscar tarefas…" value="${esc(state.filters.q)}" aria-label="Buscar tarefas"></div>
        <button class="icon-btn" id="themeToggle" aria-label="Alternar tema" title="Alternar tema">${icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button>
        <a class="icon-btn" href="#/notifications" aria-label="Notificações">${icon('bell')}${unread ? `<span class="count-dot">${unread}</span>` : ''}</a>
        <button class="btn btn-primary desk-only" id="newTaskTop">${icon('plus', 'icon-sm')} Nova tarefa</button>
        <a class="mobile-brand" href="#/settings" aria-label="Perfil">${avatar(u)}</a>
      </header>
      <main class="content" id="view"></main>
    </div>
    <nav class="bottomnav" aria-label="Navegação">
      <a href="#/dashboard" class="${path === 'dashboard' ? 'active' : ''}">${icon('home')}Início</a>
      <a href="#/tasks" class="${path === 'tasks' ? 'active' : ''}">${icon('checkSquare')}Tarefas</a>
      <a href="#/tasks" id="fab" aria-label="Nova tarefa"><span class="fab">${icon('plus')}</span></a>
      <a href="#/projects" class="${path === 'projects' ? 'active' : ''}">${icon('folder')}Projetos</a>
      <a href="#/${u.role === 'admin' ? 'admin' : 'team'}" class="${['team', 'admin', 'settings'].includes(path) ? 'active' : ''}">${icon(u.role === 'admin' ? 'shield' : 'users')}${u.role === 'admin' ? 'Admin' : 'Equipe'}</a>
    </nav>
  </div>`;
  document.getElementById('logoutBtn').onclick = () => { S.logout(); go('login'); render(); };
  document.getElementById('themeToggle').onclick = () => { const dark = document.documentElement.dataset.theme === 'dark'; S.setPrefs(u, { theme: dark ? 'light' : 'dark' }); render(); };
  document.getElementById('newTaskTop').onclick = () => taskModal(u);
  document.getElementById('fab').onclick = (e) => { e.preventDefault(); taskModal(u); };
  document.getElementById('syncBtn').onclick = (e) => { const b = e.currentTarget; b.classList.add('syncing'); setTimeout(() => { S.syncNow(); render(); toast('Sincronizado com Web, Android e iOS'); }, 700); };
  const gs = document.getElementById('globalSearch');
  gs.addEventListener('keydown', (e) => { if (e.key === 'Enter') { state.filters.q = gs.value; if (path !== 'tasks') go('tasks'); else render(); } });
  const view = document.getElementById('view');
  if (route.admin && u.role !== 'admin') { view.innerHTML = Forbidden(); return; }
  route.render(view, u);
  bindChartTips(view);
}

function Forbidden() {
  return `<div class="card empty">${icon('lock')}<h2 style="color:var(--text-primary)">Acesso restrito</h2><p>Esta área é exclusiva para administradores.</p><a class="btn btn-secondary" href="#/dashboard">Voltar ao Dashboard</a></div>`;
}

// =========================================================
// Tela 01 — Login, cadastro e recuperação de senha
// =========================================================
function Auth() {
  const m = state.authMode;
  const forms = {
    login: `
      <div><h1>Bem-vindo de volta</h1><p class="secondary" style="margin-top:6px">Entre para organizar seus projetos e tarefas.</p></div>
      <div class="field"><label for="email">E-mail</label><div class="input-icon">${icon('mail')}<input class="input" id="email" type="email" autocomplete="email" placeholder="voce@exemplo.com" required></div></div>
      <div class="field"><div class="row between"><label for="pass" class="small secondary" style="font-weight:500">Senha</label><a href="#" data-mode="forgot" class="small">Esqueceu a senha?</a></div><div class="input-icon">${icon('lock')}<input class="input" id="pass" type="password" autocomplete="current-password" placeholder="••••••" required></div></div>
      <div class="field-error" id="err" role="alert"></div>
      <button class="btn btn-primary btn-block" type="submit">Entrar</button>
      <p class="small secondary" style="text-align:center">Não tem conta? <a href="#" data-mode="register">Criar conta</a></p>
      <div class="demo-box"><b>Protótipo — contas de demonstração</b> (senha <code>demo123</code>)<br>
        <button type="button" class="btn btn-secondary btn-sm" data-demo="admin@taskone.app">Entrar como Admin</button>
        <button type="button" class="btn btn-secondary btn-sm" data-demo="ana@taskone.app">Entrar como Ana (usuária)</button></div>`,
    register: `
      <div><h1>Crie sua conta</h1><p class="secondary" style="margin-top:6px">Leva menos de um minuto.</p></div>
      <div class="field"><label for="name">Nome</label><div class="input-icon">${icon('user')}<input class="input" id="name" autocomplete="name" placeholder="Seu nome" required></div></div>
      <div class="field"><label for="email">E-mail</label><div class="input-icon">${icon('mail')}<input class="input" id="email" type="email" autocomplete="email" placeholder="voce@exemplo.com" required></div></div>
      <div class="field"><label for="pass">Senha</label><div class="input-icon">${icon('lock')}<input class="input" id="pass" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required minlength="6"></div></div>
      <div class="field-error" id="err" role="alert"></div>
      <button class="btn btn-primary btn-block" type="submit">Criar conta</button>
      <p class="small secondary" style="text-align:center">Já tem conta? <a href="#" data-mode="login">Entrar</a></p>`,
    forgot: `
      <div><h1>Recuperar senha</h1><p class="secondary" style="margin-top:6px">Enviaremos um código de verificação para o seu e-mail.</p></div>
      <div class="field"><label for="email">E-mail</label><div class="input-icon">${icon('mail')}<input class="input" id="email" type="email" placeholder="voce@exemplo.com" required></div></div>
      <div class="field-error" id="err" role="alert"></div>
      <button class="btn btn-primary btn-block" type="submit">Enviar código</button>
      <p class="small secondary" style="text-align:center"><a href="#" data-mode="login">Voltar ao login</a></p>`,
    reset: `
      <div><h1>Definir nova senha</h1><p class="secondary" style="margin-top:6px">Se <b>${esc(state.resetEmail)}</b> estiver cadastrado, você receberá um código.</p></div>
      <div class="demo-box" id="codeBox"></div>
      <div class="field"><label for="code">Código</label><input class="input" id="code" inputmode="numeric" maxlength="6" placeholder="000000" required></div>
      <div class="field"><label for="pass">Nova senha</label><input class="input" id="pass" type="password" autocomplete="new-password" required minlength="6"></div>
      <div class="field-error" id="err" role="alert"></div>
      <button class="btn btn-primary btn-block" type="submit">Salvar nova senha</button>
      <p class="small secondary" style="text-align:center"><a href="#" data-mode="login">Voltar ao login</a></p>`,
  };
  app.innerHTML = `
  <div class="auth">
    <section class="auth-art" aria-hidden="true">
      <div class="brand">${logoMark()} TaskOne</div>
      <div><h2>Um lugar para tudo o que precisa ser feito.</h2><p>Projetos, prazos e prioridades organizados — na web, no Android e no iOS.</p></div>
      <div class="auth-preview">
        <div class="small" style="opacity:.8;margin-bottom:4px">Hoje</div>
        <div class="pv-row"><span class="pv-check on"></span><s style="opacity:.7">Revisar proposta</s></div>
        <div class="pv-row"><span class="pv-check"></span>Reunião com o time · 14h</div>
        <div class="pv-row"><span class="pv-check"></span>Enviar relatório semanal</div>
      </div>
    </section>
    <section class="auth-form-wrap">
      <form class="auth-form" novalidate>
        <div class="brand" style="margin-bottom:8px">${logoMark()} TaskOne</div>
        ${forms[m]}
      </form>
    </section>
  </div>`;
  const f = app.querySelector('form'); const err = f.querySelector('#err');
  const val = (id) => f.querySelector('#' + id)?.value || '';
  f.querySelectorAll('[data-mode]').forEach((a) => a.onclick = (e) => { e.preventDefault(); state.authMode = a.dataset.mode; render(); });
  f.querySelectorAll('[data-demo]').forEach((b) => b.onclick = () => { S.login(b.dataset.demo, 'demo123'); state.authMode = 'login'; go('dashboard'); render(); });
  if (m === 'reset' && state.resetCode) f.querySelector('#codeBox').innerHTML = `<b>Simulação de e-mail:</b> seu código é <code style="font-size:1rem">${esc(state.resetCode)}</code> (válido por 15 min).`;
  else if (m === 'reset') f.querySelector('#codeBox').remove();
  f.onsubmit = (e) => {
    e.preventDefault(); err.textContent = '';
    try {
      if (m === 'login') { S.login(val('email'), val('pass')); go('dashboard'); render(); }
      if (m === 'register') { S.register({ name: val('name'), email: val('email'), password: val('pass') }); toast('Conta criada! Bem-vindo ao TaskOne.'); state.authMode = 'login'; go('dashboard'); render(); }
      if (m === 'forgot') { if (!val('email').includes('@')) throw new Error('Informe um e-mail válido.'); state.resetEmail = val('email').trim().toLowerCase(); state.resetCode = S.requestReset(val('email')); state.authMode = 'reset'; render(); }
      if (m === 'reset') { S.confirmReset(state.resetEmail, val('code'), val('pass')); toast('Senha alterada. Faça login.'); state.authMode = 'login'; render(); }
    } catch (ex) { err.textContent = ex.message; }
  };
}

// =========================================================
// Tela 02 — Dashboard
// =========================================================
function Dashboard(view, u) {
  const tasks = S.myTasks(u);
  const open = tasks.filter((t) => t.status !== 'done');
  const done = tasks.filter((t) => t.status === 'done');
  const overdue = tasks.filter(S.isOverdue);
  const dueWeek = open.filter((t) => { const d = S.daysUntil(t); return d !== null && d >= 0 && d <= 7; });
  const rate = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0;
  const days = [...Array(7)].map((_, i) => { const d = S.today0(); d.setDate(d.getDate() - (6 - i)); const k = d.toISOString().slice(0, 10); return { label: d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''), value: done.filter((t) => t.completedAt === k).length }; });
  const byStatus = S.STATUS.map((s, i) => ({ label: s.label, value: tasks.filter((t) => t.status === s.id).length, color: `var(--series-${i + 1})` }));
  const upcoming = open.filter((t) => t.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6);
  const hello = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  const kpi = (label, value, ic, foot, badge) => `<div class="card stat"><div class="row between"><span class="stat-label">${label}</span><span class="stat-icon">${icon(ic)}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${badge || ''}${foot}</div></div>`;
  view.innerHTML = `
    <div class="page-head"><div><h1>${hello}, ${esc(u.name.split(' ')[0])}</h1><p>Você tem ${open.length} tarefas abertas e ${dueWeek.length} vencendo nesta semana.</p></div>
      <div class="row"><a class="btn btn-secondary" href="#/tasks">${icon('list', 'icon-sm')} Ver tarefas</a></div></div>
    <div class="kpis">
      ${kpi('Tarefas abertas', open.length, 'checkSquare', `de ${tasks.length} no total`)}
      ${kpi('Concluídas', done.length, 'check', ` taxa de conclusão ${rate}%`)}
      ${kpi('Vencem em 7 dias', dueWeek.length, 'calendar', 'próximos prazos')}
      ${kpi('Atrasadas', overdue.length, 'alert', '', overdue.length ? `<span class="badge badge-critical">${icon('alert', 'icon-sm')} Requer atenção</span>` : `<span class="badge badge-good">${icon('check', 'icon-sm')} Tudo em dia</span>`)}
    </div>
    <div class="dash-grid">
      <div class="stack">
        <div class="card"><div class="card-header"><div><div class="card-title">Tarefas concluídas</div><div class="card-sub">Últimos 7 dias</div></div><span class="badge badge-info">${icon('trend', 'icon-sm')} ${days.reduce((a, d) => a + d.value, 0)} na semana</span></div>
          ${columnChart(days, { unit: ' concluída(s)' })}</div>
        <div class="card"><div class="card-header"><div class="card-title">Distribuição por status</div><span class="card-sub">${tasks.length} tarefas</span></div>${segmentedBar(byStatus)}</div>
        <div class="card"><div class="card-header"><div class="card-title">Progresso dos projetos</div><a class="small" href="#/projects">Ver todos</a></div>
          <div class="proj-progress">${S.myProjects(u).map((p) => { const pt = tasks.filter((t) => t.projectId === p.id); const pd = pt.filter((t) => t.status === 'done').length; const pc = pt.length ? Math.round((pd / pt.length) * 100) : 0; return `<a href="#/tasks?project=${p.id}" style="color:inherit;text-decoration:none" class="stack" data-tip="${esc(`${p.name}: ${pd}/${pt.length} concluídas`)}"><div class="row between small"><span class="row"><span class="proj-dot" style="background:${esc(p.color)}"></span>${esc(p.name)}</span><span class="muted">${pd}/${pt.length} · ${pc}%</span></div><div class="progress"><span style="width:${pc}%;background:${esc(p.color)}"></span></div></a>`; }).join('') || '<p class="muted small">Nenhum projeto.</p>'}</div></div>
      </div>
      <div class="stack">
        <div class="card"><div class="card-header"><div class="card-title">Próximos prazos</div><a class="small" href="#/tasks">Ver todas</a></div>
          <div class="stack" style="gap:4px">${upcoming.map((t) => `<div class="list-item" data-task="${t.id}" style="cursor:pointer"><span class="proj-dot" style="background:${esc(S.projectById(t.projectId).color)}"></span><div class="grow"><div class="small truncate" style="font-weight:500">${esc(t.title)}</div><div class="xs muted">${esc(S.projectById(t.projectId).name)}</div></div>${dueBadge(t)}</div>`).join('') || '<div class="empty">' + icon('calendar') + 'Sem prazos próximos</div>'}</div></div>
        <div class="card"><div class="card-header"><div class="card-title">Por prioridade</div><span class="card-sub">abertas</span></div>
          <div class="stack">${S.PRIORITY.map((p) => { const n = open.filter((t) => t.priority === p.id).length; return `<div class="row between small"><span class="badge badge-${p.badge}"><span class="dot"></span>${p.label}</span><b>${n}</b></div>`; }).join('')}</div></div>
      </div>
    </div>`;
  view.querySelectorAll('[data-task]').forEach((el) => el.onclick = () => taskModal(u, S.getDb().tasks.find((t) => t.id === el.dataset.task)));
}

function dueBadge(t) {
  if (!t.dueDate) return '<span class="badge">Sem prazo</span>';
  if (t.status === 'done') return `<span class="badge">${icon('calendar', 'icon-sm')} ${fmtDate(t.dueDate)}</span>`;
  const d = S.daysUntil(t);
  if (d < 0) return `<span class="badge badge-critical">${icon('alert', 'icon-sm')} Atrasada · ${fmtDate(t.dueDate)}</span>`;
  if (d === 0) return `<span class="badge badge-serious">${icon('clock', 'icon-sm')} Hoje</span>`;
  if (d === 1) return `<span class="badge badge-warning">${icon('clock', 'icon-sm')} Amanhã</span>`;
  return `<span class="badge">${icon('calendar', 'icon-sm')} ${fmtDate(t.dueDate)}</span>`;
}
const prioBadge = (id) => { const p = S.PRIORITY.find((x) => x.id === id); return `<span class="badge badge-${p.badge}">${icon('flag', 'icon-sm')} ${p.label}</span>`; };
const statusBadge = (id) => { const i = S.STATUS.findIndex((x) => x.id === id); return `<span class="badge"><span class="dot" style="color:var(--series-${i + 1})"></span>${S.STATUS[i].label}</span>`; };

// =========================================================
// Tela 03 — Projetos
// =========================================================
function Projects(view, u) {
  const projs = S.myProjects(u); const tasks = S.myTasks(u);
  view.innerHTML = `
    <div class="page-head"><div><h1>Projetos</h1><p>${projs.length} projetos · próprios e compartilhados com você</p></div>
      <button class="btn btn-primary" id="newProj">${icon('plus', 'icon-sm')} Novo projeto</button></div>
    <div class="proj-grid">${projs.map((p) => {
      const pt = tasks.filter((t) => t.projectId === p.id); const pd = pt.filter((t) => t.status === 'done').length; const pc = pt.length ? Math.round((pd / pt.length) * 100) : 0;
      const role = S.projectRole(p, u); const late = pt.filter(S.isOverdue).length;
      return `<div class="card proj-card" data-open="${p.id}">
        <div class="row between"><div class="row"><span class="proj-icon" style="background:${esc(p.color)}">${esc(p.name[0].toUpperCase())}</span><div><div style="font-weight:600">${esc(p.name)}</div><div class="xs muted">${S.ROLES[role]}${p.ownerId !== u.id ? ' · de ' + esc(S.userById(p.ownerId)?.name || '') : ''}</div></div></div>
          ${S.canManage(p, u) ? `<div class="row" style="gap:0"><button class="icon-btn" data-edit="${p.id}" aria-label="Editar">${icon('edit', 'icon-sm')}</button><button class="icon-btn" data-del="${p.id}" aria-label="Excluir">${icon('trash', 'icon-sm')}</button></div>` : ''}</div>
        <p class="small secondary" style="min-height:20px">${esc(p.description) || '<span class="muted">Sem descrição</span>'}</p>
        <div class="stack" style="gap:6px"><div class="row between xs muted"><span>${pd}/${pt.length} tarefas</span><span>${pc}%</span></div><div class="progress"><span style="width:${pc}%;background:${esc(p.color)}"></span></div></div>
        <div class="row between"><div class="avatar-stack">${p.members.slice(0, 4).map((m) => avatar(S.userById(m.userId))).join('')}</div>${late ? `<span class="badge badge-critical">${icon('alert', 'icon-sm')} ${late} atrasada(s)</span>` : ''}</div>
      </div>`;
    }).join('')}
    ${projs.length ? '' : `<div class="card empty">${icon('folder')}<p>Você ainda não tem projetos.</p></div>`}</div>`;
  view.querySelector('#newProj').onclick = () => projectModal(u);
  view.querySelectorAll('[data-open]').forEach((el) => el.onclick = (e) => { if (e.target.closest('button')) return; go('tasks?project=' + el.dataset.open); });
  view.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => projectModal(u, S.projectById(b.dataset.edit)));
  view.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    const p = S.projectById(b.dataset.del); const n = S.getDb().tasks.filter((t) => t.projectId === p.id).length;
    if (await confirmDialog('Excluir projeto', `"${p.name}" e suas ${n} tarefas serão excluídos permanentemente.`)) { try { S.deleteProject(u, p.id); toast('Projeto excluído'); render(); } catch (ex) { toast(ex.message, 'error'); } }
  });
}
function projectModal(u, p) {
  let color = p?.color || S.PROJECT_COLORS[0];
  modal({ title: p ? 'Editar projeto' : 'Novo projeto',
    body: `<div class="field"><label for="pn">Nome</label><input class="input" id="pn" value="${esc(p?.name || '')}" maxlength="60" placeholder="Ex.: Reforma do escritório"></div>
      <div class="field"><label for="pd">Descrição</label><textarea class="textarea" id="pd" maxlength="300">${esc(p?.description || '')}</textarea></div>
      <div class="field"><label>Cor</label><div class="color-pick">${S.PROJECT_COLORS.map((c) => `<button type="button" data-c="${c}" style="background:${c}" class="${c === color ? 'active' : ''}" aria-label="Cor ${c}"></button>`).join('')}</div></div>
      <div class="field-error" id="perr"></div>`,
    footer: `<button class="btn btn-secondary" data-close>Cancelar</button><button class="btn btn-primary" id="psave">${p ? 'Salvar' : 'Criar projeto'}</button>`,
    onMount: (m, close) => {
      m.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { color = b.dataset.c; m.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('active', x === b)); });
      m.querySelector('#psave').onclick = () => { try { S.saveProject(u, { id: p?.id, name: m.querySelector('#pn').value, description: m.querySelector('#pd').value, color }); close(); toast(p ? 'Projeto atualizado' : 'Projeto criado'); render(); } catch (ex) { m.querySelector('#perr').textContent = ex.message; } };
    } });
}

// =========================================================
// Tela 04 — Tarefas (pesquisa, filtros, anexos, CSV)
// =========================================================
function Tasks(view, u) {
  const f = { ...state.filters, userId: u.id };
  const all = S.myTasks(u); const list = S.filterTasks(all, f);
  const projs = S.myProjects(u);
  const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
  const activeFilters = ['q', 'project', 'status', 'priority', 'due', 'assignee'].filter((k) => f[k]).length;
  let groups;
  if (state.group === 'status') groups = S.STATUS.map((s) => ({ title: s.label, key: s.id, items: list.filter((t) => t.status === s.id) }));
  else if (state.group === 'project') groups = projs.map((p) => ({ title: p.name, color: p.color, items: list.filter((t) => t.projectId === p.id) }));
  else groups = [{ title: 'Todas', items: list }];
  view.innerHTML = `
    <div class="page-head"><div><h1>Tarefas</h1><p>${list.length} de ${all.length} tarefas${activeFilters ? ` · ${activeFilters} filtro(s) ativo(s)` : ''}</p></div>
      <div class="row wrap"><button class="btn btn-secondary" id="csv">${icon('download', 'icon-sm')} Exportar CSV</button><button class="btn btn-primary" id="newTask">${icon('plus', 'icon-sm')} Nova tarefa</button></div></div>
    <div class="toolbar">
      <div class="input-icon">${icon('search')}<input class="input" id="q" placeholder="Buscar por título ou descrição" value="${esc(f.q)}" aria-label="Buscar"></div>
      <select class="select" id="fproject" aria-label="Projeto">${opt('', 'Todos os projetos', f.project)}${projs.map((p) => opt(p.id, esc(p.name), f.project)).join('')}</select>
      <select class="select" id="fstatus" aria-label="Status">${opt('', 'Qualquer status', f.status)}${S.STATUS.map((s) => opt(s.id, s.label, f.status)).join('')}</select>
      <select class="select" id="fpriority" aria-label="Prioridade">${opt('', 'Qualquer prioridade', f.priority)}${S.PRIORITY.map((p) => opt(p.id, p.label, f.priority)).join('')}</select>
      <select class="select" id="fdue" aria-label="Prazo">${opt('', 'Qualquer prazo', f.due)}${opt('overdue', 'Atrasadas', f.due)}${opt('today', 'Vencem hoje', f.due)}${opt('week', 'Próximos 7 dias', f.due)}${opt('none', 'Sem prazo', f.due)}</select>
      <select class="select" id="fassignee" aria-label="Responsável">${opt('', 'Todos', f.assignee)}${opt('me', 'Atribuídas a mim', f.assignee)}</select>
      <select class="select" id="fsort" aria-label="Ordenar">${opt('due', 'Ordenar: prazo', f.sort)}${opt('priority', 'Ordenar: prioridade', f.sort)}${opt('title', 'Ordenar: título', f.sort)}${opt('created', 'Ordenar: mais recentes', f.sort)}</select>
      ${activeFilters ? `<button class="btn btn-ghost btn-sm" id="clear">${icon('x', 'icon-sm')} Limpar</button>` : ''}
    </div>
    <div class="row between" style="margin-bottom:16px"><div class="segmented" role="tablist" aria-label="Agrupar por">
      <button class="${state.group === 'status' ? 'active' : ''}" data-g="status">Por status</button>
      <button class="${state.group === 'project' ? 'active' : ''}" data-g="project">Por projeto</button>
      <button class="${state.group === 'none' ? 'active' : ''}" data-g="none">Lista</button></div></div>
    ${list.length ? groups.filter((g) => g.items.length || state.group === 'status').map((g) => `
      <section class="task-group"><h3>${g.color ? `<span class="proj-dot" style="background:${esc(g.color)}"></span>` : ''}${esc(g.title)} <span class="badge">${g.items.length}</span></h3>
        <div class="task-list">${g.items.map((t) => taskRow(t, u)).join('') || '<p class="xs muted" style="padding:8px 4px">Nenhuma tarefa</p>'}</div></section>`).join('')
      : `<div class="card empty">${icon('inbox')}<h3 style="color:var(--text-primary)">Nenhuma tarefa encontrada</h3><p>Ajuste os filtros ou crie uma nova tarefa.</p></div>`}`;
  const bind = (id, key, ev = 'change') => { const el = view.querySelector('#' + id); el.addEventListener(ev, () => { state.filters[key] = el.value; if (key === 'project') history.replaceState(null, '', '#/tasks'); render(); if (ev === 'input') { const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }); };
  bind('q', 'q', 'input'); bind('fproject', 'project'); bind('fstatus', 'status'); bind('fpriority', 'priority'); bind('fdue', 'due'); bind('fassignee', 'assignee'); bind('fsort', 'sort');
  view.querySelector('#clear')?.addEventListener('click', () => { state.filters = { q: '', project: '', status: '', priority: '', due: '', assignee: '', sort: f.sort }; history.replaceState(null, '', '#/tasks'); render(); });
  view.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => { state.group = b.dataset.g; render(); });
  view.querySelector('#newTask').onclick = () => taskModal(u, null, f.project);
  view.querySelector('#csv').onclick = () => {
    const blob = new Blob([S.tasksToCsv(list)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `taskone-tarefas-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
    toast(`${list.length} tarefas exportadas em CSV`);
  };
  bindTaskRows(view, u);
}
function taskRow(t, u) {
  const p = S.projectById(t.projectId); const editable = S.canEdit(p, u);
  return `<div class="task-row ${t.status === 'done' ? 'done' : ''}" data-task="${t.id}">
    <button class="task-check" data-toggle="${t.id}" aria-label="${t.status === 'done' ? 'Reabrir' : 'Concluir'} tarefa" ${editable ? '' : 'disabled title="Somente leitura"'}>${icon('check', 'icon-sm')}</button>
    <div style="min-width:0"><div class="task-title truncate">${esc(t.title)}</div>
      <div class="task-meta"><span class="row"><span class="proj-dot" style="background:${esc(p.color)}"></span>${esc(p.name)}</span>
        ${t.attachments.length ? `<span class="row">${icon('clip', 'icon-sm')} ${t.attachments.length}</span>` : ''}
        ${!editable ? `<span class="row">${icon('eye', 'icon-sm')} Leitura</span>` : ''}
        <span class="hide-mobile">${statusBadge(t.status)}</span></div></div>
    <div class="row">${prioBadge(t.priority)}${dueBadge(t)}<span class="hide-mobile">${avatar(S.userById(t.assigneeId))}</span></div>
  </div>`;
}
function bindTaskRows(root, u) {
  root.querySelectorAll('[data-toggle]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); try { S.toggleDone(u, b.dataset.toggle); render(); } catch (ex) { toast(ex.message, 'error'); } });
  root.querySelectorAll('.task-row').forEach((r) => r.onclick = () => taskModal(u, S.getDb().tasks.find((t) => t.id === r.dataset.task)));
}

function taskModal(u, t, defaultProject) {
  const projs = S.myProjects(u).filter((p) => S.canEdit(p, u) || (t && p.id === t.projectId));
  if (!projs.length) return toast('Crie um projeto antes de adicionar tarefas.', 'error');
  const p0 = t ? S.projectById(t.projectId) : (S.projectById(defaultProject) && S.canEdit(S.projectById(defaultProject), u) ? S.projectById(defaultProject) : projs[0]);
  const ro = t && !S.canEdit(p0, u);
  let attachments = t ? [...t.attachments] : [];
  const membersOf = (pid) => S.projectById(pid).members.map((m) => S.userById(m.userId)).filter(Boolean);
  const opts = (arr, cur) => arr.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const dis = ro ? 'disabled' : '';
  modal({ title: t ? (ro ? 'Tarefa (somente leitura)' : 'Editar tarefa') : 'Nova tarefa', wide: true,
    body: `<div class="form-grid">
      <div class="field full"><label for="tt">Título</label><input class="input" id="tt" value="${esc(t?.title || '')}" maxlength="120" placeholder="O que precisa ser feito?" ${dis}></div>
      <div class="field full"><label for="td">Descrição</label><textarea class="textarea" id="td" maxlength="2000" placeholder="Detalhes, links, checklist…" ${dis}>${esc(t?.description || '')}</textarea></div>
      <div class="field"><label for="tp">Projeto</label><select class="select" id="tp" ${dis}>${opts(projs.map((p) => [p.id, p.name]), p0.id)}</select></div>
      <div class="field"><label for="ta">Responsável</label><select class="select" id="ta" ${dis}></select></div>
      <div class="field"><label for="ts">Status</label><select class="select" id="ts" ${dis}>${opts(S.STATUS.map((s) => [s.id, s.label]), t?.status || 'todo')}</select></div>
      <div class="field"><label for="tpr">Prioridade</label><select class="select" id="tpr" ${dis}>${opts(S.PRIORITY.map((s) => [s.id, s.label]), t?.priority || 'medium')}</select></div>
      <div class="field"><label for="tdue">Prazo</label><input class="input" type="date" id="tdue" value="${t?.dueDate || ''}" ${dis}></div>
      <div class="field"><label>&nbsp;</label><div class="xs muted" style="padding-top:10px">${t ? `Criada em ${fmtDate(t.createdAt)} por ${esc(S.userById(t.createdBy)?.name || '—')}` : ''}</div></div>
      <div class="field full"><label>Anexos</label><div class="attach-list" id="alist"></div>
        ${ro ? '' : `<label class="dropzone" id="drop">${icon('clip', 'icon-sm')} Arraste arquivos ou <u>clique para anexar</u><br><span class="xs">Protótipo: até 500 KB por arquivo (armazenado no navegador)</span><input type="file" id="afile" multiple hidden></label>`}</div>
      <div class="field-error full" id="terr"></div></div>`,
    footer: `${t && !ro ? `<button class="btn btn-ghost left" id="tdel" style="color:var(--critical)">${icon('trash', 'icon-sm')} Excluir</button>` : ''}<button class="btn btn-secondary" data-close>${ro ? 'Fechar' : 'Cancelar'}</button>${ro ? '' : `<button class="btn btn-primary" id="tsave">${t ? 'Salvar' : 'Criar tarefa'}</button>`}`,
    onMount: (m, close) => {
      const $ = (id) => m.querySelector('#' + id);
      const fillAssignees = () => { $('ta').innerHTML = `<option value="">Sem responsável</option>` + opts(membersOf($('tp').value).map((x) => [x.id, x.name]), t?.assigneeId ?? u.id); };
      fillAssignees(); $('tp').onchange = fillAssignees;
      const drawA = () => { $('alist').innerHTML = attachments.map((a) => `<div class="attach">${icon('file', 'icon-sm')}<span class="grow truncate">${esc(a.name)}</span><span class="xs muted">${fmtSize(a.size)}</span>
        ${a.dataUrl ? `<a class="btn btn-ghost btn-sm" href="${a.dataUrl}" download="${esc(a.name)}" aria-label="Baixar">${icon('download', 'icon-sm')}</a>` : `<span class="xs muted" title="Arquivo de exemplo">exemplo</span>`}
        ${ro ? '' : `<button class="btn btn-ghost btn-sm" data-rm="${a.id}" aria-label="Remover">${icon('x', 'icon-sm')}</button>`}</div>`).join('') || '<span class="xs muted">Nenhum anexo</span>';
        m.querySelectorAll('[data-rm]').forEach((b) => b.onclick = (e) => { e.preventDefault(); attachments = attachments.filter((a) => a.id !== b.dataset.rm); drawA(); }); };
      drawA();
      const addFiles = (files) => [...files].forEach((file) => {
        if (file.size > 500 * 1024) { toast(`"${file.name}" excede 500 KB (limite do protótipo)`, 'error'); return; }
        const r = new FileReader(); r.onload = () => { attachments.push({ id: S.uid('a'), name: file.name, size: file.size, type: file.type, dataUrl: r.result }); drawA(); }; r.readAsDataURL(file);
      });
      if (!ro) {
        $('afile').onchange = (e) => addFiles(e.target.files);
        const d = $('drop'); d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
        d.ondrop = (e) => { e.preventDefault(); d.classList.remove('over'); addFiles(e.dataTransfer.files); };
        $('tsave').onclick = () => { try { S.saveTask(u, { id: t?.id, title: $('tt').value, description: $('td').value, projectId: $('tp').value, assigneeId: $('ta').value || null, status: $('ts').value, priority: $('tpr').value, dueDate: $('tdue').value || null, attachments }); close(); toast(t ? 'Tarefa atualizada' : 'Tarefa criada'); render(); } catch (ex) { $('terr').textContent = ex.message; } };
        $('tdel') && ($('tdel').onclick = async () => { close(); if (await confirmDialog('Excluir tarefa', `"${t.title}" será excluída permanentemente.`)) { S.deleteTask(u, t.id); toast('Tarefa excluída'); render(); } });
      }
    } });
}

// =========================================================
// Tela 05 — Equipe (compartilhamento e permissões)
// =========================================================
function Team(view, u) {
  const projs = S.myProjects(u);
  if (!projs.length) { view.innerHTML = `<div class="card empty">${icon('users')}<p>Crie um projeto para convidar pessoas.</p></div>`; return; }
  if (!projs.some((p) => p.id === state.teamProject)) state.teamProject = projs[0].id;
  const p = S.projectById(state.teamProject); const manage = S.canManage(p, u);
  const invites = S.getDb().invites.filter((i) => i.projectId === p.id);
  view.innerHTML = `
    <div class="page-head"><div><h1>Equipe</h1><p>Convide pessoas e defina o que cada uma pode fazer em cada projeto.</p></div>
      <select class="select" id="tproj" style="width:auto">${projs.map((x) => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    <div class="dash-grid">
      <div class="card"><div class="card-header"><div><div class="card-title">Membros de “${esc(p.name)}”</div><div class="card-sub">${p.members.length} membro(s)</div></div></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Pessoa</th><th>Papel</th><th></th></tr></thead><tbody>
        ${p.members.map((m) => { const mu = S.userById(m.userId); if (!mu) return ''; return `<tr><td><div class="row">${avatar(mu)}<div><div style="font-weight:500">${esc(mu.name)}${mu.id === u.id ? ' <span class="xs muted">(você)</span>' : ''}</div><div class="xs muted">${esc(mu.email)}</div></div></div></td>
          <td>${manage && m.role !== 'owner' ? `<select class="select" style="height:34px;width:auto" data-role="${mu.id}">${['editor', 'viewer'].map((r) => `<option value="${r}" ${r === m.role ? 'selected' : ''}>${S.ROLES[r]}</option>`).join('')}</select>` : `<span class="badge ${m.role === 'owner' ? 'badge-info' : ''}">${S.ROLES[m.role]}</span>`}</td>
          <td style="text-align:right">${(manage && m.role !== 'owner') || (mu.id === u.id && m.role !== 'owner') ? `<button class="btn btn-ghost btn-sm" data-remove="${mu.id}">${mu.id === u.id ? 'Sair' : 'Remover'}</button>` : ''}</td></tr>`; }).join('')}
        ${invites.map((i) => `<tr><td><div class="row"><span class="avatar" style="background:var(--surface-3);color:var(--text-muted)">${icon('mail', 'icon-sm')}</span><div><div style="font-weight:500">${esc(i.email)}</div><div class="xs muted">Convite pendente · ${fmtDate(i.createdAt)}</div></div></div></td><td><span class="badge badge-warning">${S.ROLES[i.role]}</span></td><td style="text-align:right">${manage ? `<button class="btn btn-ghost btn-sm" data-cancel="${i.id}">Cancelar</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="stack">
        <div class="card"><div class="card-title" style="margin-bottom:12px">Convidar pessoa</div>
          ${manage ? `<form class="stack" id="inv"><div class="field"><label for="iemail">E-mail</label><input class="input" id="iemail" type="email" placeholder="pessoa@exemplo.com" required></div>
            <div class="field"><label for="irole">Permissão</label><select class="select" id="irole"><option value="editor">Editor — cria e edita tarefas</option><option value="viewer">Leitor — apenas visualiza</option></select></div>
            <div class="field-error" id="ierr"></div><button class="btn btn-primary" type="submit">${icon('share', 'icon-sm')} Enviar convite</button>
            <p class="xs muted">Dica: convide <code>carla@taskone.app</code> (já cadastrada) ou um e-mail novo (fica pendente até o cadastro).</p></form>`
            : `<p class="small secondary">${icon('lock', 'icon-sm')} Apenas o proprietário do projeto pode convidar pessoas. Seu papel: <b>${S.ROLES[S.projectRole(p, u)]}</b>.</p>`}</div>
        <div class="card"><div class="card-title" style="margin-bottom:12px">Permissões</div>
          <table class="table"><thead><tr><th>Ação</th><th>Prop.</th><th>Editor</th><th>Leitor</th></tr></thead><tbody>
          ${[['Ver tarefas', 1, 1, 1], ['Criar/editar tarefas', 1, 1, 0], ['Anexar arquivos', 1, 1, 0], ['Convidar pessoas', 1, 0, 0], ['Editar/excluir projeto', 1, 0, 0]].map((r) => `<tr><td>${r[0]}</td>${r.slice(1).map((v) => `<td>${v ? `<span style="color:var(--good)">${icon('check', 'icon-sm')}</span>` : '<span class="muted">—</span>'}</td>`).join('')}</tr>`).join('')}
          </tbody></table></div>
      </div></div>`;
  view.querySelector('#tproj').onchange = (e) => { state.teamProject = e.target.value; render(); };
  view.querySelector('#inv')?.addEventListener('submit', (e) => { e.preventDefault(); try { const existed = S.invite(u, p.id, view.querySelector('#iemail').value, view.querySelector('#irole').value); toast(existed ? 'Usuário adicionado ao projeto' : 'Convite enviado por e-mail (simulado)'); render(); } catch (ex) { view.querySelector('#ierr').textContent = ex.message; } });
  view.querySelectorAll('[data-role]').forEach((s) => s.onchange = () => { S.setMemberRole(u, p.id, s.dataset.role, s.value); toast('Permissão atualizada'); render(); });
  view.querySelectorAll('[data-remove]').forEach((b) => b.onclick = async () => { const self = b.dataset.remove === u.id; if (await confirmDialog(self ? 'Sair do projeto' : 'Remover membro', self ? 'Você perderá acesso a este projeto.' : 'A pessoa perderá acesso a este projeto.', self ? 'Sair' : 'Remover')) { try { S.removeMember(u, p.id, b.dataset.remove); toast('Membro removido'); render(); } catch (ex) { toast(ex.message, 'error'); } } });
  view.querySelectorAll('[data-cancel]').forEach((b) => b.onclick = () => { S.cancelInvite(u, b.dataset.cancel); toast('Convite cancelado'); render(); });
}

// =========================================================
// Tela 06 — Notificações (alertas de vencimento)
// =========================================================
function Notifications(view, u) {
  const list = S.notifications(u); const unread = list.filter((n) => !n.read);
  const kinds = { overdue: ['alert', 'critical'], today: ['clock', 'serious'], soon: ['calendar', 'warning'], share: ['share', 'info'] };
  view.innerHTML = `
    <div class="page-head"><div><h1>Notificações</h1><p>${unread.length} não lida(s) · alertas gerados a partir dos prazos (verificação agendada diária às 08:00 no produto final)</p></div>
      ${unread.length ? `<button class="btn btn-secondary" id="readAll">${icon('check', 'icon-sm')} Marcar todas como lidas</button>` : ''}</div>
    <div class="card" style="padding:0;overflow:hidden">
      ${list.map((n) => { const [ic, k] = kinds[n.kind]; return `<div class="notif ${n.read ? '' : 'unread'}">
        <span class="notif-icon" style="background:var(--${k}-bg);color:var(--${k})">${icon(ic)}</span>
        <div class="grow"><div class="row between"><b class="small">${esc(n.title)}</b><span class="xs muted">${fmtDate(n.date)}</span></div>
          <p class="small secondary" style="margin-top:2px">${esc(n.text)}</p>
          <div class="row" style="margin-top:8px">${n.taskId ? `<button class="btn btn-secondary btn-sm" data-open="${n.taskId}" data-id="${n.id}">Abrir tarefa</button>` : `<a class="btn btn-secondary btn-sm" href="#/tasks?project=${n.projectId}">Ver projeto</a>`}
          ${n.read ? '' : `<button class="btn btn-ghost btn-sm" data-read="${n.id}">Marcar como lida</button>`}<button class="btn btn-ghost btn-sm" data-dismiss="${n.id}">Dispensar</button></div></div></div>`; }).join('')
      || `<div class="empty">${icon('bell')}<h3 style="color:var(--text-primary)">Tudo em dia!</h3><p>Nenhuma notificação no momento.</p></div>`}
    </div>`;
  view.querySelector('#readAll')?.addEventListener('click', () => { S.markRead(u, unread.map((n) => n.id)); render(); });
  view.querySelectorAll('[data-read]').forEach((b) => b.onclick = () => { S.markRead(u, [b.dataset.read]); render(); });
  view.querySelectorAll('[data-dismiss]').forEach((b) => b.onclick = () => { S.dismissNotif(u, b.dataset.dismiss); render(); });
  view.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => { S.markRead(u, [b.dataset.id]); taskModal(u, S.getDb().tasks.find((t) => t.id === b.dataset.open)); });
}

// =========================================================
// Tela 07 — Configurações (perfil, tema, notificações, sync)
// =========================================================
function Settings(view, u) {
  const prefs = S.getPrefs(u); const sync = S.getDb().sync; const tab = state.settingsTab;
  const tabs = [['profile', 'Perfil'], ['appearance', 'Aparência'], ['notifs', 'Notificações'], ['security', 'Segurança'], ['sync', 'Dispositivos']];
  const panes = {
    profile: `<div class="card stack" style="max-width:560px"><div class="row" style="gap:16px">${avatar(u, 'avatar-lg')}<div><div style="font-weight:600">${esc(u.name)}</div><div class="small muted">${u.role === 'admin' ? 'Administrador' : 'Usuário'} · desde ${fmtDate(u.createdAt)}</div></div></div>
      <form class="stack" id="prof"><div class="field"><label for="sn">Nome</label><input class="input" id="sn" value="${esc(u.name)}"></div>
      <div class="field"><label for="se">E-mail</label><input class="input" id="se" type="email" value="${esc(u.email)}"></div>
      <div class="field-error" id="serr"></div><div><button class="btn btn-primary" type="submit">Salvar perfil</button></div></form></div>`,
    appearance: `<div class="card stack" style="max-width:560px"><div class="card-title">Tema</div><div class="theme-opts">
      ${[['light', 'Claro', 'pv-light'], ['dark', 'Escuro', 'pv-dark'], ['system', 'Sistema', 'pv-system']].map(([v, l, c]) => `<button class="theme-opt ${prefs.theme === v ? 'active' : ''}" data-theme-opt="${v}"><div class="pv ${c}"><i style="width:30%"></i><i style="flex:1"></i></div>${l}</button>`).join('')}</div>
      <p class="xs muted">A preferência é salva na sua conta e aplicada em todos os dispositivos.</p></div>`,
    notifs: `<div class="card stack" style="max-width:560px"><div class="card-title">Alertas de vencimento</div>
      <div class="field"><label for="nd">Avisar com antecedência de</label><select class="select" id="nd">${[1, 2, 3, 7].map((d) => `<option value="${d}" ${prefs.notifyDays === d ? 'selected' : ''}>${d} dia(s)</option>`).join('')}</select></div>
      <label class="checkbox"><input type="checkbox" id="np" ${prefs.pushNotif ? 'checked' : ''}> Notificações push (Android/iOS)</label>
      <label class="checkbox"><input type="checkbox" id="ne" ${prefs.emailNotif ? 'checked' : ''}> Resumo diário por e-mail</label></div>`,
    security: `<div class="card" style="max-width:560px"><form class="stack" id="pw"><div class="card-title">Alterar senha</div>
      <div class="field"><label for="pc">Senha atual</label><input class="input" id="pc" type="password" autocomplete="current-password"></div>
      <div class="field"><label for="pn1">Nova senha</label><input class="input" id="pn1" type="password" autocomplete="new-password"></div>
      <div class="field-error" id="pwerr"></div><div><button class="btn btn-primary" type="submit">Alterar senha</button></div></form></div>`,
    sync: `<div class="card stack" style="max-width:560px"><div class="row between"><div class="card-title">Sincronização</div><span class="badge badge-good">${icon('check', 'icon-sm')} Ativa</span></div>
      <p class="small secondary">Última sincronização: ${fmtDateTime(sync.lastSync)}. Dica do protótipo: abra o TaskOne em outra aba — as alterações aparecem automaticamente, simulando outro dispositivo.</p>
      ${sync.devices.map((d) => `<div class="list-item" style="padding-left:0">${icon(d.startsWith('Web') ? 'home' : 'user')}<span class="grow small">${esc(d)}</span><span class="xs muted">conectado</span></div>`).join('')}
      <div class="row"><button class="btn btn-secondary" id="syncNow">${icon('sync', 'icon-sm')} Sincronizar agora</button><button class="btn btn-ghost" id="resetDemo" style="color:var(--critical)">Restaurar dados de demonstração</button></div></div>`,
  };
  view.innerHTML = `<div class="page-head"><div><h1>Configurações</h1><p>Perfil, aparência e preferências da conta.</p></div></div>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" class="${tab === k ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>${panes[tab]}`;
  view.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { state.settingsTab = b.dataset.tab; render(); });
  const $ = (id) => view.querySelector('#' + id);
  $('prof')?.addEventListener('submit', (e) => { e.preventDefault(); try { S.updateProfile(u, { name: $('sn').value, email: $('se').value }); toast('Perfil atualizado'); render(); } catch (ex) { $('serr').textContent = ex.message; } });
  view.querySelectorAll('[data-theme-opt]').forEach((b) => b.onclick = () => { S.setPrefs(u, { theme: b.dataset.themeOpt }); render(); });
  $('nd')?.addEventListener('change', (e) => { S.setPrefs(u, { notifyDays: +e.target.value }); toast('Preferência salva'); });
  $('np')?.addEventListener('change', (e) => S.setPrefs(u, { pushNotif: e.target.checked }));
  $('ne')?.addEventListener('change', (e) => S.setPrefs(u, { emailNotif: e.target.checked }));
  $('pw')?.addEventListener('submit', (e) => { e.preventDefault(); try { S.changePassword(u, $('pc').value, $('pn1').value); toast('Senha alterada'); render(); } catch (ex) { $('pwerr').textContent = ex.message; } });
  $('syncNow')?.addEventListener('click', () => { S.syncNow(); toast('Sincronizado'); render(); });
  $('resetDemo')?.addEventListener('click', async () => { if (await confirmDialog('Restaurar demonstração', 'Todos os dados locais do protótipo serão apagados e recriados.', 'Restaurar')) { S.resetDemo(); state.authMode = 'login'; go('login'); render(); } });
}

// =========================================================
// Tela 08 — Administração (gerenciar usuários)
// =========================================================
function Admin(view, u) {
  const db = S.getDb(); const q = (state.adminQ || '').toLowerCase();
  const users = db.users.filter((x) => !q || x.name.toLowerCase().includes(q) || x.email.includes(q));
  const stat = (l, v) => `<div class="card stat"><span class="stat-label">${l}</span><span class="stat-value">${v}</span></div>`;
  view.innerHTML = `<div class="page-head"><div><h1>Administração</h1><p>Gerencie contas, papéis e acesso à plataforma.</p></div></div>
    <div class="kpis">${stat('Usuários', db.users.length)}${stat('Ativos', db.users.filter((x) => x.active).length)}${stat('Administradores', db.users.filter((x) => x.role === 'admin').length)}${stat('Projetos', db.projects.length)}</div>
    <div class="card"><div class="card-header"><div class="card-title">Usuários</div><div class="input-icon" style="max-width:280px;flex:1">${icon('search')}<input class="input" id="aq" placeholder="Buscar usuário" value="${esc(state.adminQ || '')}" style="height:36px"></div></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>Usuário</th><th class="hide-mobile">Criado em</th><th class="hide-mobile">Projetos</th><th>Papel</th><th>Status</th><th></th></tr></thead><tbody>
      ${users.map((x) => `<tr><td><div class="row">${avatar(x)}<div style="min-width:0"><div style="font-weight:500" class="truncate">${esc(x.name)}</div><div class="xs muted truncate">${esc(x.email)}</div></div></div></td>
        <td class="hide-mobile">${fmtDate(x.createdAt)}</td><td class="hide-mobile">${db.projects.filter((p) => p.members.some((m) => m.userId === x.id)).length}</td>
        <td><select class="select" style="height:34px;width:auto" data-urole="${x.id}" ${x.id === u.id ? 'disabled' : ''}><option value="user" ${x.role === 'user' ? 'selected' : ''}>Usuário</option><option value="admin" ${x.role === 'admin' ? 'selected' : ''}>Admin</option></select></td>
        <td>${x.active ? `<span class="badge badge-good">${icon('check', 'icon-sm')} Ativo</span>` : `<span class="badge badge-critical">${icon('lock', 'icon-sm')} Inativo</span>`}</td>
        <td style="text-align:right;white-space:nowrap">${x.id === u.id ? '<span class="xs muted">você</span>' : `<button class="btn btn-ghost btn-sm" data-active="${x.id}">${x.active ? 'Desativar' : 'Ativar'}</button><button class="icon-btn" data-udel="${x.id}" aria-label="Excluir usuário">${icon('trash', 'icon-sm')}</button>`}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  const aq = view.querySelector('#aq'); aq.oninput = () => { state.adminQ = aq.value; render(); const n = document.getElementById('aq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  view.querySelectorAll('[data-urole]').forEach((s) => s.onchange = () => { try { S.adminUpdateUser(u, s.dataset.urole, { role: s.value }); toast('Papel atualizado'); } catch (ex) { toast(ex.message, 'error'); } render(); });
  view.querySelectorAll('[data-active]').forEach((b) => b.onclick = () => { const x = S.userById(b.dataset.active); try { S.adminUpdateUser(u, x.id, { active: !x.active }); toast(x.active ? 'Usuário ativado' : 'Usuário desativado'); } catch (ex) { toast(ex.message, 'error'); } render(); });
  view.querySelectorAll('[data-udel]').forEach((b) => b.onclick = async () => { const x = S.userById(b.dataset.udel); if (await confirmDialog('Excluir usuário', `A conta de ${x.name} será excluída.`)) { try { S.adminDeleteUser(u, x.id); toast('Usuário excluído'); } catch (ex) { toast(ex.message, 'error'); } render(); } });
}

render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
