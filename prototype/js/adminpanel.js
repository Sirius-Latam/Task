// =========================================================
// TaskOne — Painel administrativo (#/admin)
// Tabs are filtered by the admin's permissions; every action is
// re-checked in billing.js (need(admin, perm)).
// =========================================================
import * as S from './store.js';
import * as Bl from './billing.js';
import { webhookSecret } from './gateway.js';
import { t, LOCALES } from './i18n.js';
import { icon, esc, avatar, toast, modal, confirmDialog, columnChart, segmentedBar } from './ui.js';
import { statusBadge, invoiceTable, bindInvoiceLinks, ticketList, bindTickets, photoOrAvatar } from './account.js';

const fmtD = (iso) => iso ? new Date(iso).toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const ACTIONS = { 'subscription.create': 'Nova assinatura', 'subscription.cancel': 'Cancelamento', 'subscription.resume': 'Assinatura retomada', 'subscription.downgrade_scheduled': 'Downgrade agendado', 'invoice.paid': 'Pagamento aprovado', 'invoice.payment_failed': 'Pagamento recusado', 'pm.add': 'Cartão adicionado', 'pm.remove': 'Cartão removido', 'ticket.open': 'Solicitação de suporte', 'plan.create': 'Plano criado', 'plan.update': 'Plano alterado', 'plan.delete': 'Plano excluído', 'customer.block': 'Cliente bloqueado', 'customer.unblock': 'Cliente desbloqueado', 'customer.edit': 'Cliente editado', 'customer.delete': 'Cliente excluído', 'invoice.refund': 'Reembolso', broadcast: 'Aviso enviado', 'settings.update': 'Configurações alteradas', 'admin.perms': 'Permissões alteradas', 'clock.advance': 'Relógio avançado' };

export function AdminPanel(view, u, ctx) {
  const perms = Bl.permsOf(u);
  const all = [['dashboard', 'Visão geral'], ['customers', 'Clientes'], ['plans', 'Planos'], ['subscriptions', 'Assinaturas'], ['payments', 'Pagamentos'], ['reports', 'Relatórios'], ['support', 'Suporte'], ['notifications', 'Avisos'], ['settings', 'Configurações'], ['permissions', 'Permissões']];
  const tabs = all.filter(([k]) => perms.includes(k));
  let tab = ctx.state.adminTab; if (!perms.includes(tab)) tab = tabs[0][0];
  const B = Bl.getBilling();
  const panes = { dashboard, customers, plans, subscriptions, payments, reports, support, notifications, settings, permissions };
  view.innerHTML = `<div class="page-head"><div><h1>${t('Administração')}</h1><p>${t('Clientes, assinaturas, faturamento e configurações da plataforma.')}</p></div></div>
    <div class="tabs" role="tablist" style="overflow-x:auto">${tabs.map(([k, l]) => `<button role="tab" class="${tab === k ? 'active' : ''}" data-adtab="${k}">${t(l)}</button>`).join('')}</div>${panes[tab]()}`;
  view.querySelectorAll('[data-adtab]').forEach((b) => b.onclick = () => { ctx.state.adminTab = b.dataset.adtab; ctx.render(); });
  const $ = (id) => view.querySelector('#' + id);
  const act = (fn, ok) => { try { fn(); if (ok) toast(t(ok)); } catch (ex) { toast(t(ex.message), 'error'); } ctx.render(); };
  const stat = (l, v, foot = '') => `<div class="card stat"><span class="stat-label">${t(l)}</span><span class="stat-value">${v}</span>${foot ? `<span class="stat-foot xs muted">${foot}</span>` : ''}</div>`;

  function dashboard() {
    const m = Bl.metrics(u);
    const bars = m.byPlan.filter((x) => x.count).map((x, i) => ({ label: t(x.plan.name), value: x.count, color: `var(--series-${i + 1})` }));
    return `<div class="kpis">${stat('Usuários', m.users, `${m.activeUsers} ${t('ativos')}`)}${stat('Assinaturas ativas', m.active, `${m.pastDue} ${t('com pagamento pendente')}`)}${stat('MRR', Bl.money(m.mrr), `ARR ${Bl.money(m.arr)}`)}${stat('Faturamento total', Bl.money(m.paidSum), `${m.failed} ${t('cobranças recusadas')}`)}</div>
      <div class="dash-grid"><div class="stack"><div class="card"><div class="card-header"><div class="card-title">${t('Receita por mês')}</div><span class="card-sub">${t('Últimos 6 meses')}</span></div>${columnChart(m.revenue, { unit: ' ' + Bl.getBilling().settings.currency })}</div>
        <div class="card"><div class="card-header"><div class="card-title">${t('Assinaturas por plano')}</div></div>${bars.length ? segmentedBar(bars) : `<p class="small muted">${t('Nenhuma assinatura ativa.')}</p>`}</div></div>
      <div class="stack"><div class="card"><div class="card-header"><div class="card-title">${t('Atividade recente')}</div></div>${activity(8)}</div>
        <div class="card stack"><div class="card-title">${t('Pendências')}</div><div class="row between small"><span>${t('Assinaturas pendentes')}</span><b>${m.pending + m.pastDue}</b></div><div class="row between small"><span>${t('Solicitações abertas')}</span><b>${m.openTickets}</b></div><div class="row between small"><span>${t('Canceladas')}</span><b>${m.canceled}</b></div></div></div></div>`;
  }
  function activity(n) {
    const list = B.activity.slice(0, n);
    return list.length ? `<div class="stack" style="gap:2px">${list.map((a) => `<div class="list-item" style="padding-left:0">${avatar(S.userById(a.userId))}<div class="grow"><div class="small truncate"><b>${esc(S.userById(a.userId)?.name || '—')}</b> · ${t(ACTIONS[a.action] || a.action)}</div><div class="xs muted">${new Date(a.at).toLocaleString(document.documentElement.lang)}</div></div></div>`).join('')}</div>` : `<p class="small muted">${t('Sem atividade ainda.')}</p>`;
  }
  function customers() {
    const q = (ctx.state.adminQ || '').toLowerCase();
    const users = S.getDb().users.filter((x) => !q || x.name.toLowerCase().includes(q) || x.email.includes(q));
    return `<div class="card"><div class="card-header"><div class="card-title">${t('Clientes')} <span class="small muted">(${users.length})</span></div><div class="input-icon" style="max-width:280px;flex:1">${icon('search')}<input class="input" id="aq" placeholder="${t('Buscar usuário')}" value="${esc(ctx.state.adminQ || '')}" style="height:36px"></div></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>${t('Usuário')}</th><th class="hide-mobile">${t('Plano')}</th><th class="hide-mobile">${t('Assinatura')}</th><th>${t('Papel')}</th><th>${t('Status')}</th><th></th></tr></thead><tbody>
      ${users.map((x) => { const s = Bl.subOf(x.id); return `<tr><td><div class="row">${photoOrAvatar(x, 32)}<div style="min-width:0"><div style="font-weight:500" class="truncate">${esc(x.name)}</div><div class="xs muted truncate">${esc(x.email)}</div></div></div></td>
        <td class="hide-mobile small">${esc(t(Bl.currentPlan(x.id).name))}</td><td class="hide-mobile">${s ? statusBadge(s.status) : '—'}</td>
        <td><select class="select" style="height:34px;width:auto" data-urole="${x.id}" ${x.id === u.id ? 'disabled' : ''}><option value="user" ${x.role === 'user' ? 'selected' : ''}>${t('Usuário')}</option><option value="admin" ${x.role === 'admin' ? 'selected' : ''}>${t('Admin')}</option></select></td>
        <td>${x.active ? `<span class="badge badge-good">${icon('check', 'icon-sm')} ${t('Ativo')}</span>` : `<span class="badge badge-critical">${icon('lock', 'icon-sm')} ${t('Bloqueado')}</span>`}</td>
        <td style="text-align:right;white-space:nowrap"><button class="btn btn-ghost btn-sm" data-cview="${x.id}">${t('Ver')}</button>${x.id === u.id ? `<span class="xs muted">${t('você')}</span>` : `<button class="btn btn-ghost btn-sm" data-active="${x.id}">${x.active ? t('Bloquear') : t('Desbloquear')}</button><button class="icon-btn" data-udel="${x.id}" aria-label="${t('Excluir usuário')}">${icon('trash', 'icon-sm')}</button>`}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }
  function plans() {
    return `<div class="row between" style="margin-bottom:12px"><span class="small secondary">${t('Planos ativos ficam disponíveis imediatamente na área do cliente.')}</span><button class="btn btn-primary" id="newPlan">${icon('plus', 'icon-sm')} ${t('Novo plano')}</button></div>
      <div class="proj-grid">${Bl.listPlans({ all: true }).map((p) => `<div class="card stack"><div class="row between"><div class="card-title">${esc(t(p.name))}</div>${p.active ? `<span class="badge badge-good">${t('Ativo')}</span>` : `<span class="badge">${t('Inativo')}</span>`}</div>
        <div class="small">${Bl.money(p.monthly)}/${t('mês')} · ${Bl.money(p.yearly)}/${t('ano')}</div><p class="xs muted">${esc(t(p.description))}</p>
        <div class="xs muted">${B.subscriptions.filter((s) => s.planId === p.id && s.status === 'active').length} ${t('assinaturas ativas')}</div>
        <div class="row"><button class="btn btn-secondary btn-sm" data-pedit="${p.id}">${t('Editar')}</button>${p.id === 'plan_free' ? '' : `<button class="btn btn-ghost btn-sm" data-pdel="${p.id}" style="color:var(--critical)">${t('Excluir')}</button>`}</div></div>`).join('')}</div>`;
  }
  function subscriptions() {
    const f = ctx.state.subFilter || '';
    const list = B.subscriptions.filter((s) => !f || s.status === f).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const count = (st) => B.subscriptions.filter((s) => s.status === st).length;
    return `<div class="segmented" role="group" style="margin-bottom:12px">${[['', 'Todas'], ['active', 'Ativa'], ['past_due', 'Pagamento pendente'], ['pending', 'Aguardando pagamento'], ['canceled', 'Cancelada']].map(([k, l]) => `<button class="${f === k ? 'active' : ''}" data-sf="${k}">${t(l)} (${k ? count(k) : B.subscriptions.length})</button>`).join('')}</div>
      <div class="card"><div class="table-wrap"><table class="table"><thead><tr><th>${t('Cliente')}</th><th>${t('Plano')}</th><th>${t('Status')}</th><th class="hide-mobile">${t('Próxima cobrança')}</th><th></th></tr></thead><tbody>
      ${list.map((s) => `<tr><td class="small">${esc(S.userById(s.userId)?.name || '—')}</td><td class="small">${esc(t(Bl.planById(s.planId)?.name || '—'))} · ${s.interval === 'year' ? t('anual') : t('mensal')}${s.pendingPlanId ? `<div class="xs muted">→ ${esc(t(Bl.planById(s.pendingPlanId).name))}</div>` : ''}</td>
        <td>${statusBadge(s.status)}${s.cancelAtPeriodEnd ? `<div class="xs muted">${t('cancela no fim do período')}</div>` : ''}</td><td class="hide-mobile small">${s.status === 'canceled' ? '—' : fmtD(s.currentPeriodEnd)}</td>
        <td style="text-align:right">${s.status !== 'canceled' && S.userById(s.userId) ? `<button class="btn btn-ghost btn-sm" data-scancel="${s.userId}" style="color:var(--critical)">${t('Cancelar')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function payments() {
    return `<div class="card"><div class="card-header"><div class="card-title">${t('Transações')}</div><span class="card-sub">${B.invoices.length}</span></div>${invoiceTable(B.invoices, { showUser: true, admin: true })}</div>
      <div class="card" style="margin-top:16px"><div class="card-header"><div class="card-title">${t('Webhooks recebidos')}</div><button class="btn btn-ghost btn-sm" id="forge">${t('Testar webhook falsificado')}</button></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>${t('Evento')}</th><th>${t('Assinatura HMAC')}</th><th>HTTP</th><th class="hide-mobile">${t('Data')}</th></tr></thead><tbody>
      ${B.events.slice(0, 15).map((e) => `<tr><td class="small"><code>${esc(e.type)}</code>${e.duplicate ? ` <span class="xs muted">(${t('duplicado')})</span>` : ''}</td><td>${e.verified ? `<span class="badge badge-good">${t('válida')}</span>` : `<span class="badge badge-critical">${t('inválida')}</span>`}</td><td class="small">${e.status}</td><td class="hide-mobile xs muted">${new Date(e.at).toLocaleString(document.documentElement.lang)}</td></tr>`).join('') || `<tr><td colspan="4" class="small muted">${t('Nenhum evento ainda.')}</td></tr>`}</tbody></table></div></div>`;
  }
  function reports() {
    const m = Bl.metrics(u); const inv = B.invoices;
    const churn = m.active + m.canceled ? Math.round((m.canceled / (m.active + m.canceled)) * 100) : 0;
    const ticket = m.active ? Math.round(m.mrr / m.active) : 0;
    return `<div class="kpis">${stat('Receita recebida', Bl.money(m.paidSum))}${stat('Reembolsos', Bl.money(m.refunded))}${stat('Ticket médio (MRR)', Bl.money(ticket))}${stat('Cancelamento', churn + '%')}</div>
      <div class="dash-grid"><div class="card"><div class="card-header"><div class="card-title">${t('Receita por mês')}</div></div>${columnChart(m.revenue, { unit: ' ' + B.settings.currency })}</div>
      <div class="card stack"><div class="card-title">${t('Cobranças por status')}</div>${segmentedBar(['paid', 'failed', 'refunded'].map((s, i) => ({ label: t(({ paid: 'Paga', failed: 'Recusada', refunded: 'Reembolsada' })[s]), value: inv.filter((x) => x.status === s).length, color: `var(--series-${i + 1})` })))}
        <button class="btn btn-secondary btn-sm" id="repCsv">${icon('download', 'icon-sm')} ${t('Exportar transações (CSV)')}</button></div></div>`;
  }
  function support() { return `<div class="card"><div class="card-header"><div class="card-title">${t('Solicitações de suporte')}</div></div>${ticketList(Bl.ticketsOf(u, true), u)}</div>`; }
  function notifications() {
    return `<div class="dash-grid"><div class="card"><form class="stack" id="bcf"><div class="card-title">${t('Enviar aviso')}</div>
      <div class="field"><label for="bct">${t('Título')}</label><input class="input" id="bct" maxlength="80"></div><div class="field"><label for="bcm">${t('Mensagem')}</label><textarea class="textarea" id="bcm" rows="3"></textarea></div>
      <div class="field"><label for="bca">${t('Público')}</label><select class="select" id="bca"><option value="all">${t('Todos os usuários')}</option><option value="subscribers">${t('Assinantes pagos')}</option><option value="free">${t('Plano Grátis')}</option></select></div>
      <div><button class="btn btn-primary" type="submit">${t('Enviar')}</button></div></form></div>
      <div class="card"><div class="card-title">${t('Avisos enviados')}</div>${B.broadcasts.map((b) => `<div class="list-item" style="padding-left:0"><div class="grow"><div class="small" style="font-weight:600">${esc(b.title)}</div><div class="xs muted">${b.count} ${t('destinatários')} · ${fmtD(b.at)}</div></div></div>`).join('') || `<p class="small muted">${t('Nenhum aviso enviado.')}</p>`}</div></div>`;
  }
  function settings() {
    const st = B.settings;
    return `<div class="dash-grid"><div class="card"><form class="stack" id="stf"><div class="card-title">${t('Configurações gerais')}</div>
      <div class="field"><label for="stn">${t('Nome da plataforma')}</label><input class="input" id="stn" value="${esc(st.platformName)}"></div>
      <div class="form-grid"><div class="field"><label for="stc">${t('Moeda')}</label><select class="select" id="stc">${['BRL', 'USD', 'EUR'].map((c) => `<option ${st.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label for="stl">${t('Idioma padrão')}</label><select class="select" id="stl" data-i18n-skip>${Object.entries(LOCALES).map(([k, v]) => `<option value="${k}" ${st.defaultLang === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div></div>
      <div class="form-grid"><div class="field"><label for="ste">${t('E-mail de suporte')}</label><input class="input" id="ste" type="email" value="${esc(st.supportEmail)}"></div>
      <div class="field"><label for="str">${t('Tentativas de cobrança')}</label><input class="input" id="str" type="number" min="1" max="6" value="${st.maxRetries}"></div></div>
      <label class="checkbox"><input type="checkbox" id="sts" ${st.allowSignup ? 'checked' : ''}> ${t('Permitir novos cadastros')}</label>
      <div><button class="btn btn-primary" type="submit">${t('Salvar')}</button></div></form></div>
      <div class="card stack"><div class="card-title">${t('Ferramentas do protótipo')}</div><p class="small secondary">${t('Simula a passagem do tempo para testar renovação automática, novas tentativas e fim de período.')}</p>
        <div class="small">${t('Relógio')}: <b>${fmtD(new Date(Bl.now()).toISOString())}</b> ${st.clockOffsetDays ? `(+${st.clockOffsetDays} ${t('dias')})` : ''}</div>
        <div class="row"><button class="btn btn-secondary btn-sm" data-clock="1">+1 ${t('dia')}</button><button class="btn btn-secondary btn-sm" data-clock="31">+31 ${t('dias')}</button><button class="btn btn-secondary btn-sm" data-clock="366">+366 ${t('dias')}</button></div>
        <div class="xs muted">${t('Segredo do webhook')}: <code>${esc(webhookSecret().slice(0, 10))}…</code></div></div></div>`;
  }
  function permissions() {
    const admins = S.getDb().users.filter((x) => x.role === 'admin');
    return `<div class="card"><div class="card-header"><div class="card-title">${t('Permissões administrativas')}</div><span class="card-sub">${t('Torne um usuário Admin na aba Clientes para atribuir permissões.')}</span></div>
      <div class="table-wrap"><table class="table"><thead><tr><th>${t('Administrador')}</th>${Bl.ADMIN_PERMS.map((p) => `<th class="xs" style="text-align:center">${t(Bl.PERM_LABELS[p])}</th>`).join('')}</tr></thead><tbody>
      ${admins.map((a) => `<tr><td class="small">${esc(a.name)}</td>${Bl.ADMIN_PERMS.map((p) => `<td style="text-align:center"><input type="checkbox" data-perm="${a.id}" value="${p}" ${Bl.permsOf(a).includes(p) ? 'checked' : ''} aria-label="${t(Bl.PERM_LABELS[p])}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  }

  // ---- bindings ----
  const aq = $('aq'); if (aq) aq.oninput = () => { ctx.state.adminQ = aq.value; ctx.render(); const n = document.getElementById('aq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  view.querySelectorAll('[data-urole]').forEach((s) => s.onchange = () => act(() => Bl.adminSetRole(u, s.dataset.urole, s.value), 'Papel atualizado'));
  view.querySelectorAll('[data-active]').forEach((b) => b.onclick = () => { const x = S.userById(b.dataset.active); act(() => Bl.adminSetActive(u, x.id, !x.active), x.active ? 'Usuário desativado' : 'Usuário ativado'); });
  view.querySelectorAll('[data-udel]').forEach((b) => b.onclick = async () => { const x = S.userById(b.dataset.udel); if (await confirmDialog(t('Excluir usuário'), t('A conta de {name} será excluída.', { name: x.name }), t('Excluir'))) act(() => Bl.adminDeleteCustomer(u, x.id), 'Usuário excluído'); });
  view.querySelectorAll('[data-cview]').forEach((b) => b.onclick = () => customerModal(S.userById(b.dataset.cview)));
  $('newPlan')?.addEventListener('click', () => planModal());
  view.querySelectorAll('[data-pedit]').forEach((b) => b.onclick = () => planModal(Bl.planById(b.dataset.pedit)));
  view.querySelectorAll('[data-pdel]').forEach((b) => b.onclick = async () => { if (await confirmDialog(t('Excluir plano'), t('O plano deixará de existir.'), t('Excluir'))) act(() => Bl.deletePlan(u, b.dataset.pdel), 'Plano excluído'); });
  view.querySelectorAll('[data-sf]').forEach((b) => b.onclick = () => { ctx.state.subFilter = b.dataset.sf; ctx.render(); });
  view.querySelectorAll('[data-scancel]').forEach((b) => b.onclick = async () => { const x = S.userById(b.dataset.scancel); if (await confirmDialog(t('Cancelar assinatura'), t('A assinatura de {name} será cancelada imediatamente.', { name: x.name }), t('Cancelar assinatura'))) { try { await Bl.cancelSubscription(x, { immediately: true, actor: u }); toast(t('Assinatura cancelada')); } catch (ex) { toast(ex.message, 'error'); } ctx.render(); } });
  view.querySelectorAll('[data-refund]').forEach((b) => b.onclick = async () => { if (await confirmDialog(t('Reembolsar'), t('O valor será devolvido ao cliente.'), t('Reembolsar'))) act(() => Bl.refundInvoice(u, b.dataset.refund), 'Reembolso emitido'); });
  $('forge')?.addEventListener('click', async () => { const r = await Bl.sendForgedWebhook(); toast(r.status === 400 ? t('Webhook falsificado rejeitado (HTTP 400)') : 'ERRO', r.status === 400 ? 'ok' : 'error'); ctx.render(); });
  $('repCsv')?.addEventListener('click', () => {
    const rows = [[t('Fatura'), t('Cliente'), t('Descrição'), t('Valor'), t('Moeda'), t('Status'), t('Data')], ...B.invoices.map((i) => [i.number, S.userById(i.userId)?.email || '', i.description, (i.amount / 100).toFixed(2), i.currency, t(i.status), i.createdAt.slice(0, 10)])];
    const csv = '﻿' + rows.map((r) => r.map((v) => /[";\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'taskone-transacoes.csv'; a.click();
  });
  $('bcf')?.addEventListener('submit', (e) => { e.preventDefault(); try { const n = Bl.broadcast(u, $('bct').value, $('bcm').value, $('bca').value); toast(t('Aviso enviado para {n} usuários', { n })); } catch (ex) { toast(ex.message, 'error'); } ctx.render(); });
  $('stf')?.addEventListener('submit', (e) => { e.preventDefault(); act(() => Bl.saveSettings(u, { platformName: $('stn').value, currency: $('stc').value, defaultLang: $('stl').value, supportEmail: $('ste').value, maxRetries: $('str').value, allowSignup: $('sts').checked }), 'Configurações salvas'); });
  view.querySelectorAll('[data-clock]').forEach((b) => b.onclick = async () => { b.disabled = true; try { const r = await Bl.advanceClock(u, +b.dataset.clock); toast(t('Ciclo executado: {r} renovadas, {f} recusadas, {c} encerradas', { r: r.renewed, f: r.failed, c: r.canceled })); } catch (ex) { toast(ex.message, 'error'); } ctx.render(); });
  view.querySelectorAll('[data-perm]').forEach((c) => c.onchange = () => { const id = c.dataset.perm; const ps = [...view.querySelectorAll(`[data-perm="${id}"]:checked`)].map((x) => x.value); act(() => Bl.setAdminPerms(u, id, ps), 'Permissões atualizadas'); });
  bindInvoiceLinks(view, u); bindTickets(view, u, ctx);

  function planModal(p) {
    modal({ title: p ? t('Editar plano') : t('Novo plano'),
      body: `<form class="stack" id="plf"><div class="field"><label for="pln">${t('Nome')}</label><input class="input" id="pln" value="${esc(p?.name || '')}"></div>
        <div class="field"><label for="pld">${t('Descrição')}</label><input class="input" id="pld" value="${esc(p?.description || '')}"></div>
        <div class="form-grid"><div class="field"><label for="plm">${t('Preço mensal')} (${B.settings.currency})</label><input class="input" id="plm" type="number" min="0" step="0.01" value="${p ? p.monthly / 100 : ''}"></div>
        <div class="field"><label for="ply">${t('Preço anual')} (${B.settings.currency})</label><input class="input" id="ply" type="number" min="0" step="0.01" value="${p ? p.yearly / 100 : ''}"></div></div>
        <div class="field"><label for="plf2">${t('Recursos (um por linha)')}</label><textarea class="textarea" id="plf2" rows="4">${esc((p?.features || []).join('\n'))}</textarea></div>
        <label class="checkbox"><input type="checkbox" id="pla" ${!p || p.active ? 'checked' : ''}> ${t('Disponível para contratação')}</label><div class="field-error" id="plerr"></div></form>`,
      footer: `<button class="btn btn-secondary" data-close>${t('Cancelar')}</button><button class="btn btn-primary" id="plsave">${t('Salvar')}</button>`,
      onMount: (m, close) => { m.querySelector('#plsave').onclick = () => { const q = (id) => m.querySelector('#' + id); try { Bl.savePlan(u, { id: p?.id, name: q('pln').value, description: q('pld').value, monthly: q('plm').value, yearly: q('ply').value, features: q('plf2').value, active: q('pla').checked }); close(); toast(t('Plano salvo')); ctx.render(); } catch (ex) { q('plerr').textContent = ex.message; } }; } });
  }
  function customerModal(x) {
    const s = Bl.subOf(x.id); const inv = Bl.invoicesOf(u, x.id);
    modal({ title: x.name, wide: true,
      body: `<div class="stack"><div class="row" style="gap:14px">${photoOrAvatar(x, 56)}<div class="grow"><div style="font-weight:600">${esc(x.email)}</div><div class="xs muted">${t('Cliente desde')} ${fmtD(x.createdAt)} · ${S.getDb().projects.filter((p) => p.members.some((mm) => mm.userId === x.id)).length} ${t('projetos')}</div></div>${s ? statusBadge(s.status) : ''}</div>
        <div class="form-grid"><div class="field"><label for="cmn">${t('Nome')}</label><input class="input" id="cmn" value="${esc(x.name)}"></div><div class="field"><label for="cmp">${t('Telefone')}</label><input class="input" id="cmp" value="${esc(x.phone || '')}"></div></div>
        <div class="small"><b>${t('Plano')}:</b> ${esc(t(Bl.currentPlan(x.id).name))}${s && s.status !== 'canceled' ? ` · ${t('Próxima cobrança')}: ${fmtD(s.currentPeriodEnd)}` : ''}</div>
        <div class="card-title">${t('Pagamentos')}</div>${invoiceTable(inv.slice(0, 5))}
        <div class="card-title">${t('Atividade')}</div><div>${B.activity.filter((a) => a.userId === x.id).slice(0, 6).map((a) => `<div class="xs">${new Date(a.at).toLocaleString(document.documentElement.lang)} · ${t(ACTIONS[a.action] || a.action)}</div>`).join('') || `<span class="xs muted">${t('Sem atividade ainda.')}</span>`}</div></div>`,
      footer: `<button class="btn btn-secondary" data-close>${t('Fechar')}</button><button class="btn btn-primary" id="cmsave">${t('Salvar')}</button>`,
      onMount: (m, close) => { bindInvoiceLinks(m, u); m.querySelector('#cmsave').onclick = () => { try { Bl.adminEditCustomer(u, x.id, { name: m.querySelector('#cmn').value, phone: m.querySelector('#cmp').value }); close(); toast(t('Cliente atualizado')); ctx.render(); } catch (ex) { toast(ex.message, 'error'); } }; } });
  }
}
