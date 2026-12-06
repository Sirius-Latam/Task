// =========================================================
// TaskOne — billing "backend": plans, subscriptions, payment
// methods, invoices, webhooks, support, admin permissions.
// Every exported operation validates the caller (role/permission
// and ownership) — the UI never decides access on its own.
// Subscription state changes ONLY through verified webhooks.
// =========================================================
import * as S from './store.js';
import * as G from './gateway.js';
import { t, intlLocale } from './i18n.js';

const day = 86400000;
const db = () => S.getDb();
const B = () => db().billing;
const fail = (msg, vars) => { throw new Error(t(msg, vars)); };
const assert = (c, msg = 'Você não tem permissão para esta ação.', vars) => { if (!c) fail(msg, vars); };

// ---------------- Admin permissions ----------------
export const ADMIN_PERMS = ['dashboard', 'customers', 'plans', 'subscriptions', 'payments', 'reports', 'support', 'notifications', 'settings', 'permissions'];
export const PERM_LABELS = { dashboard: 'Visão geral', customers: 'Clientes', plans: 'Planos', subscriptions: 'Assinaturas', payments: 'Pagamentos', reports: 'Relatórios', support: 'Suporte', notifications: 'Avisos', settings: 'Configurações', permissions: 'Permissões' };
export function permsOf(u) { if (!u || u.role !== 'admin') return []; return B().adminPerms[u.id] || ['dashboard']; }
export const hasPerm = (u, p) => permsOf(u).includes(p);
const need = (u, p) => assert(u && u.role === 'admin' && hasPerm(u, p), 'Seu perfil administrativo não tem acesso a esta área.');
export function setAdminPerms(admin, userId, perms) {
  need(admin, 'permissions');
  const target = S.userById(userId); assert(target && target.role === 'admin', 'O usuário precisa ser administrador.');
  if (userId === admin.id) assert(perms.includes('permissions'), 'Você não pode remover sua própria permissão de gerenciar permissões.');
  B().adminPerms[userId] = ADMIN_PERMS.filter((p) => perms.includes(p));
  log(admin.id, 'admin.perms', { userId }); S.save();
}

export function adminSetRole(admin, id, role) {
  need(admin, 'permissions'); assert(['user', 'admin'].includes(role), 'Papel inválido.');
  S.adminUpdateUser(admin, id, { role });
  if (role === 'admin' && !B().adminPerms[id]) B().adminPerms[id] = ['dashboard'];
  if (role === 'user') delete B().adminPerms[id];
  log(admin.id, 'admin.perms', { userId: id, role }); S.save();
}

// ---------------- Clock (simulated, for testing renewals) ----------------
export const now = () => Date.now() + (B().settings.clockOffsetDays || 0) * day;
const isoNow = () => new Date(now()).toISOString();

// ---------------- Helpers ----------------
export function money(cents, currency) { return new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: currency || B().settings.currency }).format((cents || 0) / 100); }
export const planById = (id) => B().plans.find((p) => p.id === id);
export const priceOf = (plan, interval) => (interval === 'year' ? plan.yearly : plan.monthly);
const monthly = (plan, interval) => (interval === 'year' ? plan.yearly / 12 : plan.monthly);
const addPeriod = (ts, interval) => { const d = new Date(ts); if (interval === 'year') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return d.toISOString(); };
function log(userId, action, meta = {}) { B().activity.unshift({ id: G.gid('act'), userId, action, meta, at: isoNow() }); B().activity.length = Math.min(B().activity.length, 300); }
function notify(userId, title, text, vars = {}, kind = 'billing') { db().notices.unshift({ id: G.gid('nt'), userId, kind, title, text, vars, date: isoNow().slice(0, 10) }); }
const nextInvoiceNumber = () => `TK-${String(++B().invoiceSeq).padStart(5, '0')}`;

export const subOf = (userId) => B().subscriptions.filter((s) => s.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || null;
export const activeSub = (userId) => { const s = subOf(userId); return s && ['active', 'past_due', 'pending'].includes(s.status) ? s : null; };
export const currentPlan = (userId) => { const s = subOf(userId); return s && ['active', 'past_due'].includes(s.status) ? planById(s.planId) : planById('plan_free'); };

// ---------------- Seed / migration ----------------
function seedBilling(d) {
  const iso = (o) => new Date(Date.now() + o * day).toISOString();
  const plans = [
    { id: 'plan_free', name: 'Grátis', description: 'Para começar a se organizar.', monthly: 0, yearly: 0, features: ['3 projetos', 'Tarefas ilimitadas', 'Anexos até 500 KB'], active: true, order: 0 },
    { id: 'plan_pro', name: 'Pro', description: 'Para profissionais independentes.', monthly: 1990, yearly: 19900, features: ['Projetos ilimitados', 'Anexos até 25 MB', 'Exportação CSV', 'Suporte por e-mail'], active: true, order: 1 },
    { id: 'plan_team', name: 'Equipe', description: 'Para times que compartilham projetos.', monthly: 4990, yearly: 49900, features: ['Tudo do Pro', 'Convidados ilimitados', 'Permissões por projeto', 'Suporte prioritário'], active: true, order: 2 },
  ];
  const b = { settings: { platformName: 'TaskOne', currency: 'BRL', defaultLang: 'pt-BR', supportEmail: 'suporte@taskone.app', retryDays: 1, maxRetries: 3, allowSignup: true, clockOffsetDays: 0 },
    plans, paymentMethods: [], subscriptions: [], invoices: [], events: [], processedEvents: {}, tickets: [], broadcasts: [], activity: [], invoiceSeq: 0,
    adminPerms: { u_admin: [...ADMIN_PERMS] } };
  const pm = (userId, outcome, brand, last4) => { const id = G.gid('pm'); G.seedCard(id, outcome); b.paymentMethods.push({ id, userId, brand, last4, expMonth: 12, expYear: new Date().getFullYear() + 3, holder: S.userById(userId)?.name || '', isDefault: true, createdAt: iso(-90) }); return id; };
  const sub = (userId, planId, interval, status, startOffset, extra = {}) => { const s = { id: G.gid('sub'), userId, planId, interval, status, currentPeriodStart: iso(startOffset), currentPeriodEnd: addPeriod(Date.now() + startOffset * day, interval), cancelAtPeriodEnd: false, pendingPlanId: null, pendingInterval: null, retries: 0, createdAt: iso(startOffset - 60), ...extra }; b.subscriptions.push(s); return s; };
  const inv = (s, offset, status, pmId, extra = {}) => { const p = plans.find((x) => x.id === s.planId); const last4 = b.paymentMethods.find((x) => x.id === pmId)?.last4; b.invoices.push({ id: G.gid('in'), number: `TK-${String(++b.invoiceSeq).padStart(5, '0')}`, userId: s.userId, subscriptionId: s.id, planId: s.planId, interval: s.interval, amount: priceOf(p, s.interval), currency: 'BRL', status, reason: 'renewal', description: `${p.name} · ${s.interval === 'year' ? 'anual' : 'mensal'}`, createdAt: iso(offset), paidAt: status === 'paid' ? iso(offset) : null, last4, failureCode: status === 'failed' ? 'insufficient_funds' : null, ...extra }); };
  const ana = pm('u_ana', 'success', 'visa', '4242'); const bruno = pm('u_bruno', 'success', 'mastercard', '4444'); const carla = pm('u_carla', 'fail_later', 'visa', '0341');
  const sa = sub('u_ana', 'plan_pro', 'month', 'active', -20); [-140, -110, -80, -50, -20].forEach((o) => inv(sa, o, 'paid', ana));
  const sb = sub('u_bruno', 'plan_team', 'year', 'active', -100); inv(sb, -100, 'paid', bruno);
  const sc = sub('u_carla', 'plan_pro', 'month', 'past_due', -31, { retries: 1, lastAttemptAt: iso(0) }); [-91, -61].forEach((o) => inv(sc, o, 'paid', carla)); inv(sc, -1, 'failed', carla);
  const sd = sub('u_diego', 'plan_pro', 'month', 'canceled', -70, { canceledAt: iso(-40) }); inv(sd, -70, 'paid', null, { last4: '1881' });
  b.invoices.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  b.tickets.push({ id: G.gid('tk'), userId: 'u_carla', subject: 'Cobrança recusada', status: 'open', createdAt: iso(-1), messages: [{ by: 'u_carla', text: 'Meu cartão foi recusado na renovação. Como atualizo?', at: iso(-1) }] });
  d.billing = b; d.notices = d.notices || [];
  d.notices.push({ id: G.gid('nt'), userId: 'u_carla', kind: 'billing', title: 'Pagamento recusado', text: 'Não conseguimos cobrar {amount} do cartão final {last4}. Atualize seu método de pagamento.', vars: { amount: 'R$ 19,90', last4: '0341' }, date: iso(-1).slice(0, 10) });
}
S.registerMigration((d) => {
  let changed = false;
  if (!d.billing) { seedBilling(d); changed = true; }
  if (!d.notices) { d.notices = []; changed = true; }
  return changed;
});

// ---------------- Plans (admin) ----------------
export const listPlans = ({ all = false } = {}) => B().plans.filter((p) => all || p.active).sort((a, b) => a.order - b.order);
export function savePlan(admin, data) {
  need(admin, 'plans');
  const name = String(data.name || '').trim(); assert(name, 'Informe o nome do plano.');
  const m = Math.round(+data.monthly * 100), y = Math.round(+data.yearly * 100);
  assert(Number.isFinite(m) && Number.isFinite(y) && m >= 0 && y >= 0, 'Preços inválidos.');
  const features = String(data.features || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12);
  if (data.id) { const p = planById(data.id); assert(p, 'Plano não encontrado.'); Object.assign(p, { name, description: String(data.description || ''), monthly: m, yearly: y, features, active: !!data.active }); log(admin.id, 'plan.update', { planId: p.id }); }
  else { const p = { id: G.gid('plan'), name, description: String(data.description || ''), monthly: m, yearly: y, features, active: data.active !== false, order: B().plans.length }; B().plans.push(p); log(admin.id, 'plan.create', { planId: p.id }); }
  S.save();
}
export function deletePlan(admin, id) {
  need(admin, 'plans'); assert(id !== 'plan_free', 'O plano gratuito não pode ser excluído.');
  assert(!B().subscriptions.some((s) => s.planId === id && s.status !== 'canceled'), 'Há assinaturas neste plano. Desative-o em vez de excluir.');
  B().plans = B().plans.filter((p) => p.id !== id); log(admin.id, 'plan.delete', { planId: id }); S.save();
}

// ---------------- Payment methods (customer) ----------------
export const methodsOf = (userId) => B().paymentMethods.filter((m) => m.userId === userId);
export function addPaymentMethod(u, card) {
  let tok;
  try { tok = G.tokenize(card); } catch (e) { fail(e.message); }
  if (!G.attachCheck(tok.id)) { G.detach(tok.id); fail('Cartão recusado pelo emissor.'); }
  const first = methodsOf(u.id).length === 0;
  if (card.makeDefault || first) methodsOf(u.id).forEach((m) => { m.isDefault = false; });
  const pm = { ...tok, userId: u.id, isDefault: !!card.makeDefault || first, createdAt: isoNow() };
  B().paymentMethods.push(pm); log(u.id, 'pm.add', { last4: pm.last4 }); S.save();
  return pm;
}
export function setDefaultMethod(u, id) { const pm = B().paymentMethods.find((m) => m.id === id); assert(pm && pm.userId === u.id); methodsOf(u.id).forEach((m) => { m.isDefault = m.id === id; }); S.save(); }
export function removeMethod(u, id) {
  const pm = B().paymentMethods.find((m) => m.id === id); assert(pm && pm.userId === u.id);
  const s = activeSub(u.id); const paid = s && planById(s.planId)?.monthly > 0;
  assert(!(paid && pm.isDefault && methodsOf(u.id).length === 1), 'Cadastre outro cartão antes de remover o único método de uma assinatura ativa.');
  B().paymentMethods = B().paymentMethods.filter((m) => m.id !== id); G.detach(id);
  if (pm.isDefault) { const n = methodsOf(u.id)[0]; if (n) n.isDefault = true; }
  log(u.id, 'pm.remove', { last4: pm.last4 }); S.save();
}
const defaultMethod = (userId) => methodsOf(userId).find((m) => m.isDefault) || methodsOf(userId)[0];

// ---------------- Charging (result applied by webhook) ----------------
async function chargeInvoice(sub, plan, interval, amount, reason, description) {
  const pm = defaultMethod(sub.userId);
  const inv = { id: G.gid('in'), number: nextInvoiceNumber(), userId: sub.userId, subscriptionId: sub.id, planId: plan.id, interval, amount, currency: B().settings.currency, status: 'open', reason, description, createdAt: isoNow(), paidAt: null, last4: pm?.last4 || null, failureCode: null };
  B().invoices.unshift(inv); sub.lastAttemptAt = isoNow(); S.save();
  const r = pm ? G.charge({ paymentMethodId: pm.id, amount, currency: inv.currency, description }) : { status: 'failed', code: 'no_payment_method' };
  const res = await G.emit(r.status === 'succeeded' ? 'invoice.paid' : 'invoice.payment_failed', { id: inv.id, subscription: sub.id, charge: r.id, failure_code: r.code || null, amount });
  if (res.status !== 200) fail('Webhook rejeitado pelo servidor.');
  return B().invoices.find((i) => i.id === inv.id);
}

// ---------------- Subscriptions (customer) ----------------
export async function subscribe(u, planId, interval) {
  const plan = planById(planId); assert(plan && plan.active, 'Plano indisponível.');
  assert(['month', 'year'].includes(interval), 'Periodicidade inválida.');
  assert(!activeSub(u.id) || subOf(u.id).status === 'pending', 'Você já tem uma assinatura. Use alterar plano.');
  const prev = subOf(u.id); if (prev && prev.status === 'pending') prev.status = 'canceled';
  if (plan.monthly > 0) assert(defaultMethod(u.id), 'Cadastre um cartão para assinar.');
  const sub = { id: G.gid('sub'), userId: u.id, planId, interval, status: 'pending', currentPeriodStart: isoNow(), currentPeriodEnd: addPeriod(now(), interval), cancelAtPeriodEnd: false, pendingPlanId: null, pendingInterval: null, retries: 0, createdAt: isoNow() };
  B().subscriptions.push(sub); log(u.id, 'subscription.create', { planId }); S.save();
  await G.emit('customer.subscription.created', { id: sub.id, customer: u.id, plan: planId, interval });
  const inv = await chargeInvoice(sub, plan, interval, priceOf(plan, interval), 'subscription_create', `${plan.name} · ${interval === 'year' ? t('anual') : t('mensal')}`);
  return { sub: B().subscriptions.find((s) => s.id === sub.id), invoice: inv };
}

/** Upgrade = immediate, prorated charge. Downgrade = scheduled for the end of the period. */
export function previewChange(u, planId, interval) {
  const s = activeSub(u.id); const cur = planById(s.planId), next = planById(planId);
  const isUpgrade = monthly(next, interval) > monthly(cur, s.interval) || (interval === 'year' && s.interval === 'month' && next.monthly >= cur.monthly);
  const total = new Date(s.currentPeriodEnd) - new Date(s.currentPeriodStart);
  const left = Math.max(0, new Date(s.currentPeriodEnd) - now());
  const credit = s.status === 'active' ? Math.round(priceOf(cur, s.interval) * (left / total)) : 0;
  return { isUpgrade, credit, due: isUpgrade ? Math.max(0, priceOf(next, interval) - credit) : 0, effective: isUpgrade ? isoNow() : s.currentPeriodEnd };
}
export async function changePlan(u, planId, interval) {
  const s = activeSub(u.id); assert(s && s.status !== 'pending', 'Nenhuma assinatura ativa.');
  const next = planById(planId); assert(next && next.active, 'Plano indisponível.');
  assert(!(s.planId === planId && s.interval === interval), 'Este já é o seu plano atual.');
  const pv = previewChange(u, planId, interval);
  if (!pv.isUpgrade) {
    s.pendingPlanId = planId; s.pendingInterval = interval; s.cancelAtPeriodEnd = false;
    log(u.id, 'subscription.downgrade_scheduled', { planId }); notify(u.id, 'Mudança de plano agendada', 'Seu plano muda para {plan} em {date}.', { plan: next.name, date: s.currentPeriodEnd.slice(0, 10) }); S.save();
    await G.emit('customer.subscription.updated', { id: s.id, pending_plan: planId });
    return { scheduled: true };
  }
  assert(defaultMethod(u.id), 'Cadastre um cartão para assinar.');
  const inv = await chargeInvoice(s, next, interval, pv.due, 'upgrade', `${t('Upgrade')} → ${next.name} · ${interval === 'year' ? t('anual') : t('mensal')}`);
  return { scheduled: false, invoice: inv };
}
export async function cancelSubscription(u, { immediately = false, actor = u } = {}) {
  const s = activeSub(u.id); assert(s, 'Nenhuma assinatura ativa.');
  if (actor.id !== u.id) need(actor, 'subscriptions');
  if (immediately || s.status !== 'active') { s.status = 'canceled'; s.canceledAt = isoNow(); }
  else { s.cancelAtPeriodEnd = true; s.pendingPlanId = null; }
  log(actor.id, 'subscription.cancel', { userId: u.id, immediately }); S.save();
  await G.emit(s.status === 'canceled' ? 'customer.subscription.deleted' : 'customer.subscription.updated', { id: s.id, cancel_at_period_end: s.cancelAtPeriodEnd });
  return s;
}
export function resumeSubscription(u) { const s = activeSub(u.id); assert(s && s.cancelAtPeriodEnd, 'Nada para retomar.'); s.cancelAtPeriodEnd = false; log(u.id, 'subscription.resume'); S.save(); }
export async function retryPayment(u) {
  const s = activeSub(u.id); assert(s && ['past_due', 'pending'].includes(s.status), 'Não há cobrança pendente.');
  const open = B().invoices.find((i) => i.subscriptionId === s.id && i.status === 'failed');
  const plan = planById(s.planId);
  const inv = await chargeInvoice(s, plan, s.interval, open ? open.amount : priceOf(plan, s.interval), open?.reason === 'subscription_create' ? 'subscription_create' : 'retry', `${plan.name} · ${t('nova tentativa')}`);
  if (open && inv.status === 'paid') open.status = 'void';
  S.save(); return inv;
}

// ---------------- Scheduled job: renewals, retries, period end ----------------
export async function runBillingCycle() {
  const out = { renewed: 0, failed: 0, canceled: 0, downgraded: 0 };
  for (const s of B().subscriptions.filter((x) => ['active', 'past_due'].includes(x.status))) {
    if (new Date(s.currentPeriodEnd).getTime() > now()) continue;
    if (s.status === 'past_due' && s.lastAttemptAt && now() - new Date(s.lastAttemptAt).getTime() < B().settings.retryDays * day) continue;
    if (s.cancelAtPeriodEnd) { s.status = 'canceled'; s.canceledAt = isoNow(); out.canceled++; notify(s.userId, 'Assinatura encerrada', 'Sua assinatura terminou. Você voltou ao plano Grátis.'); S.save(); await G.emit('customer.subscription.deleted', { id: s.id }); continue; }
    if (s.status === 'past_due' && s.retries >= B().settings.maxRetries) { s.status = 'canceled'; s.canceledAt = isoNow(); out.canceled++; notify(s.userId, 'Assinatura cancelada', 'Cancelamos sua assinatura após {n} tentativas de cobrança sem sucesso.', { n: s.retries }); S.save(); await G.emit('customer.subscription.deleted', { id: s.id, reason: 'payment_failed' }); continue; }
    if (s.pendingPlanId && s.status === 'active') { s.planId = s.pendingPlanId; s.interval = s.pendingInterval; s.pendingPlanId = null; s.pendingInterval = null; out.downgraded++; }
    const plan = planById(s.planId);
    const inv = await chargeInvoice(s, plan, s.interval, priceOf(plan, s.interval), s.status === 'past_due' ? 'retry' : 'renewal', `${plan.name} · ${s.interval === 'year' ? t('anual') : t('mensal')}`);
    if (inv.status === 'paid') out.renewed++; else out.failed++;
  }
  return out;
}
export async function advanceClock(admin, days) { need(admin, 'settings'); B().settings.clockOffsetDays = (B().settings.clockOffsetDays || 0) + days; log(admin.id, 'clock.advance', { days }); S.save(); return runBillingCycle(); }

// ---------------- Webhook endpoint (server side) ----------------
export async function handleWebhook(payload, header) {
  const ok = await G.verifySignature(G.webhookSecret(), payload, header);
  let ev; try { ev = JSON.parse(payload); } catch { ev = { id: '?', type: 'invalid' }; }
  const rec = { id: ev.id, type: ev.type, at: isoNow(), verified: ok, status: ok ? 200 : 400, objectId: ev.data?.object?.id || null };
  B().events.unshift(rec); B().events.length = Math.min(B().events.length, 200);
  if (!ok) { S.save(); return { status: 400, error: 'invalid_signature' }; }
  if (B().processedEvents[ev.id]) { rec.status = 200; rec.duplicate = true; S.save(); return { status: 200, duplicate: true }; }
  B().processedEvents[ev.id] = true;
  const o = ev.data.object;
  if (ev.type === 'invoice.paid' || ev.type === 'invoice.payment_failed') {
    const inv = B().invoices.find((i) => i.id === o.id); const s = B().subscriptions.find((x) => x.id === o.subscription);
    if (inv && s) {
      const plan = planById(inv.planId);
      if (ev.type === 'invoice.paid') {
        inv.status = 'paid'; inv.paidAt = isoNow();
        if (inv.reason === 'upgrade' || inv.reason === 'subscription_create' || inv.reason === 'retry' && s.status === 'pending') { s.planId = inv.planId; s.interval = inv.interval; s.currentPeriodStart = isoNow(); s.currentPeriodEnd = addPeriod(now(), inv.interval); s.pendingPlanId = null; }
        else { s.currentPeriodStart = s.currentPeriodEnd; s.currentPeriodEnd = addPeriod(new Date(s.currentPeriodEnd).getTime(), s.interval); }
        s.status = 'active'; s.retries = 0;
        notify(s.userId, 'Pagamento confirmado', 'Recebemos {amount} referente a {desc}. Próxima cobrança em {date}.', { amount: money(inv.amount, inv.currency), desc: inv.description, date: s.currentPeriodEnd.slice(0, 10) });
      } else {
        inv.status = 'failed'; inv.failureCode = o.failure_code;
        if (s.status === 'active' && inv.reason !== 'upgrade') s.status = 'past_due';
        if (s.status === 'past_due') s.retries = (s.retries || 0) + 1;
        if (inv.reason === 'subscription_create') s.status = 'pending';
        notify(s.userId, 'Pagamento recusado', 'Não conseguimos cobrar {amount} do cartão final {last4}. Atualize seu método de pagamento.', { amount: money(inv.amount, inv.currency), last4: inv.last4 || '—' });
      }
      log(s.userId, ev.type, { invoice: inv.number, plan: plan?.name });
    }
  }
  S.save();
  return { status: 200 };
}
G.registerEndpoint(handleWebhook);
/** Prototype check that forged webhooks are rejected (used by tests/admin). */
export async function sendForgedWebhook() { const payload = JSON.stringify({ id: G.gid('evt'), type: 'invoice.paid', data: { object: { id: 'in_fake' } } }); return handleWebhook(payload, await G.sign('whsec_wrong', payload)); }

// ---------------- Customer queries (ownership enforced) ----------------
export function invoicesOf(viewer, userId = viewer.id) { if (viewer.id !== userId) need(viewer, 'payments'); return B().invoices.filter((i) => i.userId === userId); }
export function invoiceById(viewer, id) { const i = B().invoices.find((x) => x.id === id); assert(i && (i.userId === viewer.id || hasPerm(viewer, 'payments')), 'Fatura não encontrada.'); return i; }

// ---------------- Support ----------------
export function openTicket(u, subject, text) { assert(String(subject).trim() && String(text).trim(), 'Preencha assunto e mensagem.'); const tk = { id: G.gid('tk'), userId: u.id, subject: String(subject).trim().slice(0, 120), status: 'open', createdAt: isoNow(), messages: [{ by: u.id, text: String(text).trim().slice(0, 4000), at: isoNow() }] }; B().tickets.unshift(tk); log(u.id, 'ticket.open'); S.save(); return tk; }
export const ticketsOf = (viewer, all = false) => (all ? (need(viewer, 'support'), B().tickets) : B().tickets.filter((x) => x.userId === viewer.id));
export function replyTicket(viewer, id, text) {
  const tk = B().tickets.find((x) => x.id === id); assert(tk && (tk.userId === viewer.id || hasPerm(viewer, 'support')));
  assert(String(text).trim(), 'Escreva uma mensagem.');
  tk.messages.push({ by: viewer.id, text: String(text).trim().slice(0, 4000), at: isoNow() });
  if (viewer.id !== tk.userId) { tk.status = 'answered'; notify(tk.userId, 'Suporte respondeu', 'Há uma nova resposta em "{subject}".', { subject: tk.subject }); } else tk.status = 'open';
  S.save();
}
export function closeTicket(viewer, id) { const tk = B().tickets.find((x) => x.id === id); assert(tk && (tk.userId === viewer.id || hasPerm(viewer, 'support'))); tk.status = 'closed'; S.save(); }

// ---------------- Admin operations ----------------
export function broadcast(admin, title, text, audience) {
  need(admin, 'notifications'); assert(String(title).trim() && String(text).trim(), 'Preencha título e mensagem.');
  const targets = db().users.filter((x) => audience === 'all' || (audience === 'subscribers' ? currentPlan(x.id).monthly > 0 : currentPlan(x.id).monthly === 0));
  targets.forEach((x) => notify(x.id, String(title).trim(), String(text).trim(), {}, 'broadcast'));
  B().broadcasts.unshift({ id: G.gid('bc'), title, text, audience, count: targets.length, by: admin.id, at: isoNow() }); log(admin.id, 'broadcast', { count: targets.length }); S.save();
  return targets.length;
}
export function saveSettings(admin, patch) {
  need(admin, 'settings'); const s = B().settings;
  if (patch.platformName !== undefined) { assert(String(patch.platformName).trim(), 'Informe o nome da plataforma.'); s.platformName = String(patch.platformName).trim().slice(0, 40); }
  ['currency', 'defaultLang', 'supportEmail'].forEach((k) => { if (patch[k] !== undefined) s[k] = String(patch[k]); });
  if (patch.maxRetries !== undefined) s.maxRetries = Math.max(1, Math.min(6, +patch.maxRetries || 3));
  if (patch.allowSignup !== undefined) s.allowSignup = !!patch.allowSignup;
  log(admin.id, 'settings.update'); S.save();
}
export function adminEditCustomer(admin, id, data) { need(admin, 'customers'); S.adminUpdateUser({ ...admin, role: 'admin' }, id, { name: String(data.name).trim() || S.userById(id).name, phone: String(data.phone || '') }); log(admin.id, 'customer.edit', { userId: id }); }
export function adminSetActive(admin, id, active) { need(admin, 'customers'); S.adminUpdateUser(admin, id, { active }); log(admin.id, active ? 'customer.unblock' : 'customer.block', { userId: id }); S.save(); }
export function adminDeleteCustomer(admin, id) {
  need(admin, 'customers'); assert(!activeSub(id) || subOf(id).status === 'pending', 'Cancele a assinatura do cliente antes de excluí-lo.');
  S.adminDeleteUser(admin, id); B().paymentMethods = B().paymentMethods.filter((m) => m.userId !== id); log(admin.id, 'customer.delete', { userId: id }); S.save();
}
export function refundInvoice(admin, id) { need(admin, 'payments'); const i = B().invoices.find((x) => x.id === id); assert(i && i.status === 'paid', 'Só faturas pagas podem ser reembolsadas.'); i.status = 'refunded'; i.refundedAt = isoNow(); notify(i.userId, 'Reembolso emitido', 'Reembolsamos {amount} da fatura {number}.', { amount: money(i.amount, i.currency), number: i.number }); log(admin.id, 'invoice.refund', { invoice: i.number }); S.save(); }

export function metrics(admin) {
  need(admin, 'dashboard');
  const subs = B().subscriptions; const inv = B().invoices;
  const active = subs.filter((s) => s.status === 'active');
  const mrr = active.reduce((a, s) => a + Math.round(monthly(planById(s.planId) || { monthly: 0, yearly: 0 }, s.interval)), 0);
  const months = [...Array(6)].map((_, i) => { const d = new Date(now()); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toISOString().slice(0, 7); });
  const revenue = months.map((m) => ({ label: new Date(m + '-01T00:00:00').toLocaleDateString(intlLocale(), { month: 'short' }), value: inv.filter((i) => i.status === 'paid' && i.paidAt?.startsWith(m)).reduce((a, i) => a + i.amount, 0) / 100 }));
  const byPlan = listPlans({ all: true }).map((p) => ({ plan: p, count: active.filter((s) => s.planId === p.id).length }));
  const paidSum = inv.filter((i) => i.status === 'paid').reduce((a, i) => a + i.amount, 0);
  const refunded = inv.filter((i) => i.status === 'refunded').reduce((a, i) => a + i.amount, 0);
  const failed = inv.filter((i) => i.status === 'failed').length;
  return { users: db().users.length, activeUsers: db().users.filter((x) => x.active).length, mrr, arr: mrr * 12, active: active.length, pastDue: subs.filter((s) => s.status === 'past_due').length, pending: subs.filter((s) => s.status === 'pending').length, canceled: subs.filter((s) => s.status === 'canceled').length, revenue, byPlan, paidSum, refunded, failed, openTickets: B().tickets.filter((x) => x.status === 'open').length };
}
export const getBilling = () => B();
