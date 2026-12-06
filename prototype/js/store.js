// =========================================================
// TaskOne prototype — local data store (localStorage)
// Simulates the backend: users, auth, projects, members,
// tasks, attachments, notifications, sync. Fictional data only.
// =========================================================

import { t } from './i18n.js';

const KEY = 'taskone.proto.v1';
const SESSION_KEY = 'taskone.session.v1';

export const STATUS = [
  { id: 'todo', label: 'A fazer' },
  { id: 'doing', label: 'Em andamento' },
  { id: 'done', label: 'Concluída' },
];
export const PRIORITY = [
  { id: 'high', label: 'Alta', badge: 'critical' },
  { id: 'medium', label: 'Média', badge: 'warning' },
  { id: 'low', label: 'Baixa', badge: 'info' },
];
export const PROJECT_COLORS = ['#5b5ff0', '#ff7a59', '#1baf7a', '#2a78d6', '#e87ba4', '#eda100', '#8b5cf6', '#14b8a6'];
export const ROLES = { owner: 'Proprietário', editor: 'Editor', viewer: 'Leitor' };

// Prototype-only hash (NOT secure). Production: Argon2id/bcrypt on the server.
export function fakeHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return 'fh_' + (h >>> 0).toString(16);
}
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const day = 86400000;
export const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const iso = (offsetDays) => { const d = today0(); d.setDate(d.getDate() + offsetDays); return d.toISOString().slice(0, 10); };

function seed() {
  const users = [
    { id: 'u_admin', name: 'Denilson Admin', email: 'admin@taskone.app', pass: fakeHash('demo123'), role: 'admin', active: true, color: '#5b5ff0', createdAt: iso(-60) },
    { id: 'u_ana', name: 'Ana Souza', email: 'ana@taskone.app', pass: fakeHash('demo123'), role: 'user', active: true, color: '#ff7a59', createdAt: iso(-40) },
    { id: 'u_bruno', name: 'Bruno Lima', email: 'bruno@taskone.app', pass: fakeHash('demo123'), role: 'user', active: true, color: '#1baf7a', createdAt: iso(-30) },
    { id: 'u_carla', name: 'Carla Mendes', email: 'carla@taskone.app', pass: fakeHash('demo123'), role: 'user', active: true, color: '#2a78d6', createdAt: iso(-12) },
    { id: 'u_diego', name: 'Diego Rocha', email: 'diego@taskone.app', pass: fakeHash('demo123'), role: 'user', active: false, color: '#e87ba4', createdAt: iso(-5) },
  ];
  const projects = [
    { id: 'p_site', name: 'Novo site institucional', description: 'Redesign e publicação do site da empresa.', color: '#5b5ff0', ownerId: 'u_admin', createdAt: iso(-30),
      members: [{ userId: 'u_admin', role: 'owner' }, { userId: 'u_ana', role: 'editor' }, { userId: 'u_bruno', role: 'viewer' }] },
    { id: 'p_mkt', name: 'Campanha de lançamento', description: 'Plano de marketing do Q1.', color: '#ff7a59', ownerId: 'u_admin', createdAt: iso(-20),
      members: [{ userId: 'u_admin', role: 'owner' }, { userId: 'u_carla', role: 'editor' }] },
    { id: 'p_pessoal', name: 'Pessoal', description: 'Tarefas pessoais e rotinas.', color: '#1baf7a', ownerId: 'u_admin', createdAt: iso(-60),
      members: [{ userId: 'u_admin', role: 'owner' }] },
    { id: 'p_app', name: 'App mobile', description: 'MVP do aplicativo para clientes.', color: '#2a78d6', ownerId: 'u_ana', createdAt: iso(-15),
      members: [{ userId: 'u_ana', role: 'owner' }, { userId: 'u_admin', role: 'editor' }] },
  ];
  const T = (title, projectId, status, priority, due, assigneeId, extra = {}) => ({
    id: uid('t'), title, description: extra.description || '', projectId, status, priority, dueDate: due, assigneeId,
    attachments: extra.attachments || [], createdBy: 'u_admin', createdAt: extra.createdAt || iso(-10),
    completedAt: status === 'done' ? (extra.completedAt || iso(-Math.floor(Math.random() * 6))) : null,
  });
  const tasks = [
    T('Definir arquitetura de informação', 'p_site', 'done', 'high', iso(-6), 'u_admin', { completedAt: iso(-6) }),
    T('Criar wireframes da home', 'p_site', 'done', 'medium', iso(-4), 'u_ana', { completedAt: iso(-4) }),
    T('Revisar textos da página Sobre', 'p_site', 'doing', 'medium', iso(1), 'u_ana', { description: 'Ajustar tom de voz conforme guia da marca.' }),
    T('Configurar domínio e HTTPS', 'p_site', 'todo', 'high', iso(-1), 'u_admin'),
    T('Otimizar imagens', 'p_site', 'todo', 'low', iso(6), 'u_bruno'),
    T('Briefing com a agência', 'p_mkt', 'done', 'high', iso(-3), 'u_carla', { completedAt: iso(-3) }),
    T('Calendário de posts', 'p_mkt', 'doing', 'high', iso(0), 'u_carla', { attachments: [{ id: uid('a'), name: 'calendario-q1.xlsx', size: 48213, type: 'application/vnd.ms-excel', dataUrl: null }] }),
    T('Aprovar orçamento de mídia', 'p_mkt', 'todo', 'high', iso(2), 'u_admin'),
    T('Roteiro do vídeo de lançamento', 'p_mkt', 'todo', 'medium', iso(9), 'u_carla'),
    T('Renovar CNH', 'p_pessoal', 'todo', 'medium', iso(-2), 'u_admin'),
    T('Academia 3x na semana', 'p_pessoal', 'doing', 'low', iso(4), 'u_admin'),
    T('Pagar fatura do cartão', 'p_pessoal', 'done', 'high', iso(-1), 'u_admin', { completedAt: iso(-1) }),
    T('Ler 1 capítulo por dia', 'p_pessoal', 'done', 'low', iso(-2), 'u_admin', { completedAt: iso(-2) }),
    T('Protótipo das telas principais', 'p_app', 'doing', 'high', iso(3), 'u_ana'),
    T('Definir stack mobile', 'p_app', 'done', 'medium', iso(-5), 'u_admin', { completedAt: iso(-5) }),
    T('Testes com 5 usuários', 'p_app', 'todo', 'medium', iso(12), 'u_admin'),
    T('Publicar na loja (beta)', 'p_app', 'todo', 'low', null, null),
  ];
  return {
    users, projects, tasks,
    invites: [{ id: uid('i'), projectId: 'p_mkt', email: 'eduardo@exemplo.com', role: 'viewer', invitedBy: 'u_admin', createdAt: iso(-1) }],
    readNotifs: {},
    dismissedNotifs: {},
    resetCodes: {},
    prefs: {}, // per user: { theme, notifyDays, emailNotif }
    sync: { lastSync: new Date().toISOString(), devices: ['Web · Chrome', 'Android · Pixel 7', 'iOS · iPhone 14'] },
  };
}

let db = load();
const migrators = [];
// Modules (billing…) register migrations so old local data gains new collections.
export function registerMigration(fn) { migrators.push(fn); if (fn(db)) localStorage.setItem(KEY, JSON.stringify(db)); }
const listeners = new Set();

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* ignore */ }
  const s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
}
export function save() {
  db.sync.lastSync = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { throw new Error('Armazenamento local cheio. Remova anexos grandes.'); }
  listeners.forEach((fn) => fn());
}
export const onChange = (fn) => listeners.add(fn);
export const getDb = () => db;
export function resetDemo() { db = seed(); migrators.forEach((fn) => fn(db)); localStorage.setItem(KEY, JSON.stringify(db)); localStorage.removeItem(SESSION_KEY); }

// Cross-tab "sync" simulation: another tab writing = another device.
window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { db = JSON.parse(e.newValue); listeners.forEach((fn) => fn('remote')); } });

// ---------------- Auth ----------------
export function currentUser() {
  const id = localStorage.getItem(SESSION_KEY);
  const u = id && db.users.find((x) => x.id === id);
  return u && u.active ? u : null;
}
export function login(email, password) {
  const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  if (!u || u.pass !== fakeHash(password)) throw new Error('E-mail ou senha inválidos.');
  if (!u.active) throw new Error('Conta desativada. Fale com o administrador.');
  localStorage.setItem(SESSION_KEY, u.id);
  acceptInvites(u);
  return u;
}
export function logout() { localStorage.removeItem(SESSION_KEY); }
export function register({ name, email, password }) {
  if (db.billing && db.billing.settings.allowSignup === false) throw new Error('Novos cadastros estão desativados no momento.');
  email = email.trim().toLowerCase();
  if (!name.trim()) throw new Error('Informe seu nome.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('E-mail inválido.');
  if (password.length < 6) throw new Error('A senha deve ter pelo menos 6 caracteres.');
  if (db.users.some((u) => u.email === email)) throw new Error('Este e-mail já está cadastrado.');
  const u = { id: uid('u'), name: name.trim(), email, pass: fakeHash(password), role: 'user', active: true, color: PROJECT_COLORS[db.users.length % PROJECT_COLORS.length], createdAt: new Date().toISOString().slice(0, 10) };
  db.users.push(u);
  db.projects.push({ id: uid('p'), name: 'Pessoal', description: 'Seu primeiro projeto.', color: '#1baf7a', ownerId: u.id, createdAt: u.createdAt, members: [{ userId: u.id, role: 'owner' }] });
  save();
  localStorage.setItem(SESSION_KEY, u.id);
  acceptInvites(u);
  return u;
}
export function requestReset(email) {
  const u = db.users.find((x) => x.email === email.trim().toLowerCase());
  // Always respond the same way (no account enumeration). Code shown on screen only because this is a prototype.
  const code = String(Math.floor(100000 + Math.random() * 900000));
  if (u) { db.resetCodes[u.email] = { code, exp: Date.now() + 15 * 60000 }; save(); }
  return u ? code : null;
}
export function confirmReset(email, code, password) {
  email = email.trim().toLowerCase();
  const r = db.resetCodes[email];
  if (!r || r.code !== code.trim() || r.exp < Date.now()) throw new Error('Código inválido ou expirado.');
  if (password.length < 6) throw new Error('A senha deve ter pelo menos 6 caracteres.');
  const u = db.users.find((x) => x.email === email);
  u.pass = fakeHash(password); delete db.resetCodes[email]; save();
}
function acceptInvites(u) {
  const mine = db.invites.filter((i) => i.email === u.email);
  if (!mine.length) return;
  mine.forEach((i) => { const p = db.projects.find((x) => x.id === i.projectId); if (p && !p.members.some((m) => m.userId === u.id)) p.members.push({ userId: u.id, role: i.role }); });
  db.invites = db.invites.filter((i) => i.email !== u.email); save();
}

// ---------------- Permissions ----------------
export function projectRole(p, user) { const m = p.members.find((x) => x.userId === user.id); return m ? m.role : null; }
export const canView = (p, u) => !!projectRole(p, u);
export const canEdit = (p, u) => ['owner', 'editor'].includes(projectRole(p, u));
export const canManage = (p, u) => projectRole(p, u) === 'owner';

// ---------------- Queries ----------------
export const userById = (id) => db.users.find((u) => u.id === id);
export const projectById = (id) => db.projects.find((p) => p.id === id);
export const myProjects = (u) => db.projects.filter((p) => canView(p, u));
export function myTasks(u) { const ids = new Set(myProjects(u).map((p) => p.id)); return db.tasks.filter((t) => ids.has(t.projectId)); }
export function isOverdue(t) { return t.status !== 'done' && t.dueDate && new Date(t.dueDate + 'T23:59:59') < new Date(); }
export function daysUntil(t) { if (!t.dueDate) return null; return Math.round((new Date(t.dueDate + 'T00:00:00') - today0()) / day); }

export function filterTasks(tasks, f) {
  const q = (f.q || '').trim().toLowerCase();
  let out = tasks.filter((t) => {
    if (q && !(t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q))) return false;
    if (f.project && t.projectId !== f.project) return false;
    if (f.status && t.status !== f.status) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (f.assignee === 'me' && t.assigneeId !== f.userId) return false;
    if (f.due === 'overdue' && !isOverdue(t)) return false;
    if (f.due === 'today' && daysUntil(t) !== 0) return false;
    if (f.due === 'week') { const d = daysUntil(t); if (d === null || d < 0 || d > 7) return false; }
    if (f.due === 'none' && t.dueDate) return false;
    return true;
  });
  const prio = { high: 0, medium: 1, low: 2 };
  const sorters = {
    due: (a, b) => (a.dueDate || '9999') .localeCompare(b.dueDate || '9999'),
    priority: (a, b) => prio[a.priority] - prio[b.priority],
    title: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
    created: (a, b) => b.createdAt.localeCompare(a.createdAt),
  };
  return out.sort(sorters[f.sort || 'due']);
}

// ---------------- Mutations ----------------
function assert(cond, msg = 'Você não tem permissão para esta ação.') { if (!cond) throw new Error(msg); }

export function saveProject(u, data) {
  if (!data.name || !data.name.trim()) throw new Error('Informe o nome do projeto.');
  if (data.id) {
    const p = projectById(data.id); assert(canManage(p, u));
    Object.assign(p, { name: data.name.trim(), description: data.description || '', color: data.color });
  } else {
    db.projects.push({ id: uid('p'), name: data.name.trim(), description: data.description || '', color: data.color || PROJECT_COLORS[0], ownerId: u.id, createdAt: new Date().toISOString().slice(0, 10), members: [{ userId: u.id, role: 'owner' }] });
  }
  save();
}
export function deleteProject(u, id) {
  const p = projectById(id); assert(canManage(p, u));
  db.projects = db.projects.filter((x) => x.id !== id);
  db.tasks = db.tasks.filter((t) => t.projectId !== id);
  db.invites = db.invites.filter((i) => i.projectId !== id);
  save();
}
export function saveTask(u, data) {
  if (!data.title || !data.title.trim()) throw new Error('Informe o título da tarefa.');
  const p = projectById(data.projectId); assert(p, 'Selecione um projeto.'); assert(canEdit(p, u));
  if (data.id) {
    const t = db.tasks.find((x) => x.id === data.id); assert(canEdit(projectById(t.projectId), u));
    const wasDone = t.status === 'done';
    Object.assign(t, data, { title: data.title.trim() });
    if (t.status === 'done' && !wasDone) t.completedAt = new Date().toISOString().slice(0, 10);
    if (t.status !== 'done') t.completedAt = null;
  } else {
    db.tasks.push({ attachments: [], description: '', ...data, title: data.title.trim(), id: uid('t'), createdBy: u.id, createdAt: new Date().toISOString().slice(0, 10), completedAt: data.status === 'done' ? new Date().toISOString().slice(0, 10) : null });
  }
  save();
}
export function toggleDone(u, id) {
  const t = db.tasks.find((x) => x.id === id); assert(canEdit(projectById(t.projectId), u));
  t.status = t.status === 'done' ? 'todo' : 'done';
  t.completedAt = t.status === 'done' ? new Date().toISOString().slice(0, 10) : null;
  save();
}
export function deleteTask(u, id) {
  const t = db.tasks.find((x) => x.id === id); assert(canEdit(projectById(t.projectId), u));
  db.tasks = db.tasks.filter((x) => x.id !== id); save();
}
export function invite(u, projectId, email, role) {
  const p = projectById(projectId); assert(canManage(p, u), 'Apenas o proprietário pode convidar.');
  email = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('E-mail inválido.');
  const existing = db.users.find((x) => x.email === email);
  if (existing) {
    if (p.members.some((m) => m.userId === existing.id)) throw new Error('Usuário já é membro.');
    p.members.push({ userId: existing.id, role });
  } else {
    if (db.invites.some((i) => i.projectId === projectId && i.email === email)) throw new Error('Convite já enviado.');
    db.invites.push({ id: uid('i'), projectId, email, role, invitedBy: u.id, createdAt: new Date().toISOString().slice(0, 10) });
  }
  save();
  return !!existing;
}
export function setMemberRole(u, projectId, userId, role) { const p = projectById(projectId); assert(canManage(p, u)); const m = p.members.find((x) => x.userId === userId); assert(m.role !== 'owner', 'Não é possível alterar o proprietário.'); m.role = role; save(); }
export function removeMember(u, projectId, userId) { const p = projectById(projectId); assert(canManage(p, u) || userId === u.id); assert(p.ownerId !== userId, 'O proprietário não pode ser removido.'); p.members = p.members.filter((m) => m.userId !== userId); save(); }
export function cancelInvite(u, id) { const i = db.invites.find((x) => x.id === id); assert(canManage(projectById(i.projectId), u)); db.invites = db.invites.filter((x) => x.id !== id); save(); }

export function updateProfile(u, { name, email, phone, photo }) {
  email = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('E-mail inválido.');
  if (!name.trim()) throw new Error('Informe seu nome.');
  if (db.users.some((x) => x.email === email && x.id !== u.id)) throw new Error('E-mail já em uso.');
  const me = userById(u.id); me.name = name.trim(); me.email = email;
  if (phone !== undefined) me.phone = String(phone).slice(0, 30);
  if (photo !== undefined) me.photo = photo; // data URL (prototype) — object storage in production
  save();
}
export function changePassword(u, current, next) {
  const me = userById(u.id);
  if (me.pass !== fakeHash(current)) throw new Error('Senha atual incorreta.');
  if (next.length < 6) throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
  me.pass = fakeHash(next); save();
}
export function getPrefs(u) { return { theme: 'system', lang: 'pt-BR', notifyDays: 2, emailNotif: true, pushNotif: true, ...(db.prefs[u.id] || {}) }; }
export function setPrefs(u, patch) { db.prefs[u.id] = { ...getPrefs(u), ...patch }; save(); }

// Admin
export function adminUpdateUser(admin, id, patch) {
  assert(admin.role === 'admin', 'Acesso restrito a administradores.');
  assert(id !== admin.id || (patch.role !== 'user' && patch.active !== false), 'Você não pode remover seu próprio acesso de administrador.');
  Object.assign(userById(id), patch); save();
}
export function adminDeleteUser(admin, id) {
  assert(admin.role === 'admin', 'Acesso restrito a administradores.'); assert(id !== admin.id, 'Você não pode excluir a si mesmo.');
  assert(!db.projects.some((p) => p.ownerId === id), 'Transfira ou exclua os projetos deste usuário antes.');
  db.users = db.users.filter((u) => u.id !== id);
  db.projects.forEach((p) => { p.members = p.members.filter((m) => m.userId !== id); });
  db.tasks.forEach((t) => { if (t.assigneeId === id) t.assigneeId = null; });
  save();
}

// ---------------- Notifications (derived from deadlines = "scheduled job") ----------------
export function notifications(u) {
  const prefs = getPrefs(u);
  const out = [];
  myTasks(u).filter((t) => t.status !== 'done' && t.dueDate && (t.assigneeId === u.id || !t.assigneeId || projectById(t.projectId).ownerId === u.id)).forEach((t) => {
    const d = daysUntil(t);
    if (d < 0) out.push({ id: `od_${t.id}`, kind: 'overdue', taskId: t.id, title: 'Tarefa atrasada', text: `"${t.title}" venceu há ${-d} dia${d === -1 ? '' : 's'}.`, date: t.dueDate });
    else if (d === 0) out.push({ id: `td_${t.id}`, kind: 'today', taskId: t.id, title: 'Vence hoje', text: `"${t.title}" vence hoje.`, date: t.dueDate });
    else if (d <= prefs.notifyDays) out.push({ id: `sn_${t.id}_${t.dueDate}`, kind: 'soon', taskId: t.id, title: 'Vencimento próximo', text: `"${t.title}" vence em ${d} dia${d === 1 ? '' : 's'}.`, date: t.dueDate });
  });
  myProjects(u).filter((p) => p.ownerId !== u.id).forEach((p) => {
    out.push({ id: `sh_${p.id}_${u.id}`, kind: 'share', projectId: p.id, title: 'Projeto compartilhado', text: `${userById(p.ownerId)?.name || 'Alguém'} compartilhou "${p.name}" com você (${ROLES[projectRole(p, u)]}).`, date: p.createdAt });
  });
  (db.notices || []).filter((n) => n.userId === u.id || n.userId === '*').forEach((n) => out.push({ ...n, title: t(n.title, n.vars), text: t(n.text, n.vars) }));
  const dismissed = db.dismissedNotifs[u.id] || {};
  const read = db.readNotifs[u.id] || {};
  return out.filter((n) => !dismissed[n.id]).map((n) => ({ ...n, read: !!read[n.id] })).sort((a, b) => (a.read - b.read) || a.date.localeCompare(b.date));
}
export function markRead(u, ids) { db.readNotifs[u.id] = db.readNotifs[u.id] || {}; ids.forEach((i) => { db.readNotifs[u.id][i] = true; }); save(); }
export function dismissNotif(u, id) { db.dismissedNotifs[u.id] = db.dismissedNotifs[u.id] || {}; db.dismissedNotifs[u.id][id] = true; save(); }

// ---------------- Export ----------------
export function tasksToCsv(tasks) {
  const esc = (v) => { v = v == null ? '' : String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const head = ['Título', 'Descrição', 'Projeto', 'Status', 'Prioridade', 'Prazo', 'Responsável', 'Criada em', 'Concluída em', 'Anexos'];
  const rows = tasks.map((t) => [t.title, t.description, projectById(t.projectId)?.name, STATUS.find((s) => s.id === t.status).label, PRIORITY.find((p) => p.id === t.priority).label, t.dueDate || '', userById(t.assigneeId)?.name || '', t.createdAt, t.completedAt || '', t.attachments.length]);
  return '﻿' + [head, ...rows].map((r) => r.map(esc).join(';')).join('\r\n');
}

export function syncNow() { save(); return db.sync.lastSync; }
