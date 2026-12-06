// =========================================================
// TaskOne — Área do cliente (#/account)
// Resumo · Perfil · Assinatura · Pagamentos · Método · Suporte
// Every read/write goes through billing.js / store.js, which
// enforce ownership (a customer only ever sees their own data).
// =========================================================
import * as S from './store.js';
import * as Bl from './billing.js';
import { TEST_CARDS } from './gateway.js';
import { t, langSelect, setLang } from './i18n.js';
import { icon, esc, avatar, toast, modal, confirmDialog } from './ui.js';

const fmtD = (iso) => iso ? new Date(iso).toLocaleDateString(document.documentElement.lang, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const STATUS_BADGE = { active: 'badge-good', past_due: 'badge-critical', pending: 'badge-warning', canceled: '', paid: 'badge-good', failed: 'badge-critical', open: 'badge-warning', refunded: 'badge-info', void: '', answered: 'badge-info', closed: '' };
export const STATUS_LABEL = { active: 'Ativa', past_due: 'Pagamento pendente', pending: 'Aguardando pagamento', canceled: 'Cancelada', paid: 'Paga', failed: 'Recusada', open: 'Em aberto', refunded: 'Reembolsada', void: 'Substituída', answered: 'Respondido', closed: 'Fechado' };
export const statusBadge = (s) => `<span class="badge ${STATUS_BADGE[s] || ''}">${t(STATUS_LABEL[s] || s)}</span>`;
const intervalLabel = (i) => (i === 'year' ? t('anual') : t('mensal'));
const brandLabel = (b) => ({ visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex', elo: 'Elo', hipercard: 'Hipercard' }[b] || t('Cartão'));

export function Account(view, u, ctx) {
  const tab = ctx.state.accountTab || 'overview';
  const tabs = [['overview', 'Resumo'], ['profile', 'Meu perfil'], ['subscription', 'Minha assinatura'], ['payments', 'Meus pagamentos'], ['method', 'Método de pagamento'], ['support', 'Ajuda e suporte']];
  const sub = Bl.subOf(u.id); const plan = Bl.currentPlan(u.id); const pm = Bl.methodsOf(u.id);
  const invoices = Bl.invoicesOf(u);
  const panes = { overview, profile, subscription, payments, method, support };
  view.innerHTML = `<div class="page-head"><div><h1>${t('Minha conta')}</h1><p>${t('Seus dados, assinatura e pagamentos — visíveis somente para você.')}</p></div></div>
    <div class="tabs" role="tablist" style="overflow-x:auto">${tabs.map(([k, l]) => `<button role="tab" class="${tab === k ? 'active' : ''}" data-atab="${k}">${t(l)}</button>`).join('')}</div>
    <div id="apane">${panes[tab]()}</div>`;
  view.querySelectorAll('[data-atab]').forEach((b) => b.onclick = () => { ctx.state.accountTab = b.dataset.atab; ctx.render(); });
  const $ = (id) => view.querySelector('#' + id);
  const busy = async (btn, fn) => { btn.disabled = true; const o = btn.innerHTML; btn.textContent = t('Processando…'); try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { btn.disabled = false; btn.innerHTML = o; ctx.render(); } };

  function subSummary() {
    if (!sub || sub.status === 'canceled') return `<div class="row between"><div><div class="stat-label">${t('Plano atual')}</div><div class="stat-value" style="font-size:var(--fs-xl)">${esc(t(plan.name))}</div></div>${statusBadge('active')}</div><p class="small secondary">${t('Você está no plano gratuito. Faça upgrade quando precisar de mais recursos.')}</p>`;
    const p = Bl.planById(sub.planId);
    return `<div class="row between"><div><div class="stat-label">${t('Plano atual')}</div><div class="stat-value" style="font-size:var(--fs-xl)">${esc(t(p.name))} <span class="small muted">· ${intervalLabel(sub.interval)}</span></div></div>${statusBadge(sub.status)}</div>
      <div class="row between small"><span class="secondary">${t('Preço')}</span><b>${Bl.money(Bl.priceOf(p, sub.interval))}/${sub.interval === 'year' ? t('ano') : t('mês')}</b></div>
      <div class="row between small"><span class="secondary">${sub.cancelAtPeriodEnd ? t('Acesso até') : t('Próxima cobrança')}</span><b>${fmtD(sub.currentPeriodEnd)}</b></div>
      ${sub.pendingPlanId ? `<div class="small">${icon('calendar', 'icon-sm')} ${t('Muda para {plan} em {date}.', { plan: esc(t(Bl.planById(sub.pendingPlanId).name)), date: fmtD(sub.currentPeriodEnd) })}</div>` : ''}
      ${sub.cancelAtPeriodEnd ? `<div class="small" style="color:var(--critical)">${t('Cancelamento agendado para o fim do período.')}</div>` : ''}
      ${['past_due', 'pending'].includes(sub.status) ? `<div class="row"><span class="small" style="color:var(--critical)">${icon('alert', 'icon-sm')} ${t('A última cobrança foi recusada.')}</span><button class="btn btn-primary btn-sm" id="retry">${t('Tentar novamente')}</button></div>` : ''}`;
  }
  function overview() {
    const tasks = S.myTasks(u);
    const def = pm.find((m) => m.isDefault);
    return `<div class="dash-grid"><div class="stack">
      <div class="card stack">${subSummary()}<div class="row"><button class="btn btn-secondary btn-sm" data-goto="subscription">${t('Gerenciar assinatura')}</button></div></div>
      <div class="card"><div class="card-header"><div class="card-title">${t('Últimos pagamentos')}</div><button class="btn btn-ghost btn-sm" data-goto="payments">${t('Ver todos')}</button></div>${invoiceTable(invoices.slice(0, 4))}</div></div>
      <div class="stack">
      <div class="card stack"><div class="row" style="gap:14px">${photoOrAvatar(u)}<div class="grow"><div style="font-weight:600">${esc(u.name)}</div><div class="xs muted">${esc(u.email)}</div></div></div>
        <div class="row between small"><span class="secondary">${t('Projetos')}</span><b>${S.myProjects(u).length}</b></div><div class="row between small"><span class="secondary">${t('Tarefas')}</span><b>${tasks.length}</b></div>
        <div class="row between small"><span class="secondary">${t('Cartão padrão')}</span><b>${def ? `${brandLabel(def.brand)} •••• ${esc(def.last4)}` : '—'}</b></div>
        <button class="btn btn-secondary btn-sm" data-goto="profile">${t('Editar perfil')}</button></div>
      <div class="card stack"><div class="card-title">${t('Idioma e notificações')}</div>${langSelect('acctLang')}<a class="btn btn-ghost btn-sm" href="#/notifications">${icon('bell', 'icon-sm')} ${t('Central de notificações')}</a></div>
      </div></div>`;
  }
  function profile() {
    return `<div class="card stack" style="max-width:620px"><div class="row" style="gap:16px">${photoOrAvatar(u, 64)}<div class="stack" style="gap:6px"><label class="btn btn-secondary btn-sm" style="cursor:pointer">${icon('user', 'icon-sm')} ${t('Alterar foto')}<input type="file" id="photo" accept="image/png,image/jpeg,image/webp" hidden></label>${u.photo ? `<button class="btn btn-ghost btn-sm" id="rmPhoto">${t('Remover foto')}</button>` : ''}<span class="xs muted">${t('PNG, JPG ou WebP até 300 KB.')}</span></div></div>
      <form class="stack" id="aprof"><div class="form-grid"><div class="field"><label for="an">${t('Nome')}</label><input class="input" id="an" value="${esc(u.name)}" autocomplete="name"></div>
      <div class="field"><label for="ap">${t('Telefone')}</label><input class="input" id="ap" value="${esc(u.phone || '')}" autocomplete="tel" placeholder="+55 11 90000-0000"></div></div>
      <div class="field"><label for="ae">${t('E-mail')}</label><input class="input" id="ae" type="email" value="${esc(u.email)}" autocomplete="email"></div>
      <div class="field-error" id="aerr"></div><div><button class="btn btn-primary" type="submit">${t('Salvar perfil')}</button></div></form></div>
      <div class="card" style="max-width:620px;margin-top:16px"><form class="stack" id="apw"><div class="card-title">${t('Alterar senha')}</div>
      <div class="form-grid"><div class="field"><label for="apc">${t('Senha atual')}</label><input class="input" id="apc" type="password" autocomplete="current-password"></div>
      <div class="field"><label for="apn">${t('Nova senha')}</label><input class="input" id="apn" type="password" autocomplete="new-password" placeholder="${t('Mínimo 6 caracteres')}"></div></div>
      <div class="field-error" id="apwerr"></div><div><button class="btn btn-primary" type="submit">${t('Alterar senha')}</button></div></form></div>`;
  }
  function subscription() {
    const plans = Bl.listPlans(); const iv = ctx.state.billInterval || sub?.interval || 'month';
    const active = Bl.activeSub(u.id);
    return `<div class="stack"><div class="card stack" style="max-width:620px">${subSummary()}
      <div class="row">${active && active.status !== 'pending' ? (active.cancelAtPeriodEnd ? `<button class="btn btn-secondary btn-sm" id="resume">${t('Retomar assinatura')}</button>` : `<button class="btn btn-ghost btn-sm" id="cancelSub" style="color:var(--critical)">${t('Cancelar assinatura')}</button>`) : ''}</div></div>
      <div class="row between"><div class="card-title">${t('Planos')}</div><div class="segmented" role="group">${['month', 'year'].map((k) => `<button class="${iv === k ? 'active' : ''}" data-iv="${k}">${k === 'month' ? t('Mensal') : t('Anual')}</button>`).join('')}</div></div>
      <div class="proj-grid">${plans.map((p) => { const isCur = active && active.status !== 'pending' && active.planId === p.id && active.interval === iv; const isFreeCur = !active && p.monthly === 0;
        return `<div class="card stack" style="${isCur || isFreeCur ? 'outline:2px solid var(--accent)' : ''}"><div class="row between"><div class="card-title">${esc(t(p.name))}</div>${isCur || isFreeCur ? `<span class="badge badge-info">${t('Atual')}</span>` : ''}</div>
          <div><span class="stat-value" style="font-size:var(--fs-xl)">${Bl.money(Bl.priceOf(p, iv))}</span><span class="small muted">/${iv === 'year' ? t('ano') : t('mês')}</span></div>
          ${iv === 'year' && p.monthly ? `<span class="xs" style="color:var(--good)">${t('Economize {pct}%', { pct: Math.round((1 - p.yearly / (p.monthly * 12)) * 100) })}</span>` : ''}
          <p class="small secondary">${esc(t(p.description))}</p><ul class="small" style="margin:0;padding-left:18px">${p.features.map((f) => `<li>${esc(t(f))}</li>`).join('')}</ul>
          ${p.monthly === 0 ? '' : isCur ? '' : `<button class="btn ${active ? 'btn-secondary' : 'btn-primary'}" data-plan="${p.id}">${active && active.status !== 'pending' ? t('Mudar para este plano') : t('Assinar')}</button>`}</div>`; }).join('')}</div>
      <p class="xs muted">${icon('lock', 'icon-sm')} ${t('Pagamento processado pelo gateway. Não armazenamos o número do cartão — apenas bandeira e 4 últimos dígitos.')}</p></div>`;
  }
  function payments() { return `<div class="card"><div class="card-header"><div class="card-title">${t('Histórico de cobranças')}</div><span class="card-sub">${invoices.length} ${t('faturas')}</span></div>${invoiceTable(invoices)}</div>`; }
  function method() {
    return `<div class="card stack" style="max-width:620px"><div class="card-header"><div class="card-title">${t('Cartões cadastrados')}</div><button class="btn btn-primary btn-sm" id="addCard">${icon('plus', 'icon-sm')} ${t('Adicionar cartão')}</button></div>
      ${pm.length ? pm.map((m) => `<div class="list-item" style="padding-left:0"><span class="stat-icon">${icon('lock')}</span><div class="grow"><div class="small" style="font-weight:600">${brandLabel(m.brand)} •••• ${esc(m.last4)}</div><div class="xs muted">${t('Validade')} ${String(m.expMonth).padStart(2, '0')}/${m.expYear} · ${esc(m.holder || '')}</div></div>
        ${m.isDefault ? `<span class="badge badge-good">${t('Padrão')}</span>` : `<button class="btn btn-ghost btn-sm" data-def="${m.id}">${t('Tornar padrão')}</button>`}<button class="icon-btn" data-rmpm="${m.id}" aria-label="${t('Remover')}">${icon('trash', 'icon-sm')}</button></div>`).join('') : `<div class="empty">${icon('lock')}<p>${t('Nenhum cartão cadastrado.')}</p></div>`}</div>`;
  }
  function support() {
    const tks = Bl.ticketsOf(u);
    return `<div class="dash-grid"><div class="card"><form class="stack" id="tkf"><div class="card-title">${t('Abrir solicitação')}</div>
      <div class="field"><label for="tks">${t('Assunto')}</label><input class="input" id="tks" maxlength="120"></div>
      <div class="field"><label for="tkm">${t('Mensagem')}</label><textarea class="textarea" id="tkm" rows="4"></textarea></div>
      <div class="field-error" id="tkerr"></div><div><button class="btn btn-primary" type="submit">${t('Enviar')}</button></div></form>
      <p class="xs muted">${t('Também atendemos em')} ${esc(Bl.getBilling().settings.supportEmail)}</p></div>
      <div class="card"><div class="card-title">${t('Minhas solicitações')}</div>${ticketList(tks, u)}</div></div>`;
  }

  // ---- bindings ----
  view.querySelectorAll('[data-goto]').forEach((b) => b.onclick = () => { ctx.state.accountTab = b.dataset.goto; ctx.render(); });
  $('acctLang')?.addEventListener('change', (e) => { S.setPrefs(u, { lang: e.target.value }); setLang(e.target.value); ctx.render(); });
  $('retry')?.addEventListener('click', (e) => busy(e.currentTarget, async () => { const inv = await Bl.retryPayment(u); toast(inv.status === 'paid' ? t('Pagamento confirmado') : t('Pagamento recusado'), inv.status === 'paid' ? 'ok' : 'error'); }));
  $('aprof')?.addEventListener('submit', (e) => { e.preventDefault(); try { S.updateProfile(u, { name: $('an').value, email: $('ae').value, phone: $('ap').value }); toast(t('Perfil atualizado')); ctx.render(); } catch (ex) { $('aerr').textContent = t(ex.message); } });
  $('apw')?.addEventListener('submit', (e) => { e.preventDefault(); try { S.changePassword(u, $('apc').value, $('apn').value); toast(t('Senha alterada')); ctx.render(); } catch (ex) { $('apwerr').textContent = t(ex.message); } });
  $('photo')?.addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 300 * 1024) return toast(t('Imagem acima de 300 KB.'), 'error'); if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast(t('Formato não suportado.'), 'error'); const r = new FileReader(); r.onload = () => { S.updateProfile(u, { name: u.name, email: u.email, photo: r.result }); toast(t('Foto atualizada')); ctx.render(); }; r.readAsDataURL(f); });
  $('rmPhoto')?.addEventListener('click', () => { S.updateProfile(u, { name: u.name, email: u.email, photo: null }); ctx.render(); });
  view.querySelectorAll('[data-iv]').forEach((b) => b.onclick = () => { ctx.state.billInterval = b.dataset.iv; ctx.render(); });
  view.querySelectorAll('[data-plan]').forEach((b) => b.onclick = () => checkout(u, b.dataset.plan, ctx.state.billInterval || sub?.interval || 'month', ctx));
  $('cancelSub')?.addEventListener('click', async (e) => { const btn = e.currentTarget; if (await confirmDialog(t('Cancelar assinatura'), t('Você mantém o acesso até {date}. Depois disso, a conta volta ao plano Grátis.', { date: fmtD(sub.currentPeriodEnd) }), t('Cancelar assinatura'))) busy(btn, async () => { await Bl.cancelSubscription(u); toast(t('Cancelamento agendado')); }); });
  $('resume')?.addEventListener('click', () => { try { Bl.resumeSubscription(u); toast(t('Assinatura retomada')); } catch (ex) { toast(ex.message, 'error'); } ctx.render(); });
  $('addCard')?.addEventListener('click', () => cardModal(u, ctx));
  view.querySelectorAll('[data-def]').forEach((b) => b.onclick = () => { Bl.setDefaultMethod(u, b.dataset.def); toast(t('Cartão padrão atualizado')); ctx.render(); });
  view.querySelectorAll('[data-rmpm]').forEach((b) => b.onclick = async () => { if (await confirmDialog(t('Remover cartão'), t('O cartão será removido da sua conta e do gateway.'), t('Remover'))) { try { Bl.removeMethod(u, b.dataset.rmpm); toast(t('Cartão removido')); } catch (ex) { toast(ex.message, 'error'); } ctx.render(); } });
  $('tkf')?.addEventListener('submit', (e) => { e.preventDefault(); try { Bl.openTicket(u, $('tks').value, $('tkm').value); toast(t('Solicitação enviada')); ctx.render(); } catch (ex) { $('tkerr').textContent = ex.message; } });
  bindInvoiceLinks(view, u);
  bindTickets(view, u, ctx);
}

export function photoOrAvatar(u, size = 44) { return u.photo ? `<img src="${esc(u.photo)}" alt="" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover">` : avatar(u, size > 50 ? 'avatar-lg' : ''); }

export function invoiceTable(list, { showUser = false, admin = false } = {}) {
  if (!list.length) return `<div class="empty"><p>${t('Nenhuma cobrança ainda.')}</p></div>`;
  return `<div class="table-wrap"><table class="table"><thead><tr><th>${t('Fatura')}</th>${showUser ? `<th>${t('Cliente')}</th>` : ''}<th class="hide-mobile">${t('Data')}</th><th>${t('Valor')}</th><th>${t('Status')}</th><th></th></tr></thead><tbody>
    ${list.map((i) => `<tr><td><div style="font-weight:500">${esc(i.number)}</div><div class="xs muted truncate">${esc(i.description)}</div></td>${showUser ? `<td class="small">${esc(S.userById(i.userId)?.name || '—')}</td>` : ''}
      <td class="hide-mobile small">${fmtD(i.createdAt)}</td><td class="small" style="font-weight:600">${Bl.money(i.amount, i.currency)}</td><td>${statusBadge(i.status)}${i.failureCode ? `<div class="xs muted">${t(i.failureCode)}</div>` : ''}</td>
      <td style="text-align:right;white-space:nowrap"><button class="btn btn-ghost btn-sm" data-inv="${i.id}">${t('Comprovante')}</button>${admin && i.status === 'paid' ? `<button class="btn btn-ghost btn-sm" data-refund="${i.id}">${t('Reembolsar')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
export function bindInvoiceLinks(root, viewer) {
  root.querySelectorAll('[data-inv]').forEach((b) => b.onclick = () => {
    const i = Bl.invoiceById(viewer, b.dataset.inv); const cu = S.userById(i.userId); const st = Bl.getBilling().settings;
    const html = `<div class="stack" id="receipt"><div class="row between"><b>${esc(st.platformName)}</b>${statusBadge(i.status)}</div>
      <div class="small secondary">${t('Fatura')} ${esc(i.number)} · ${fmtD(i.createdAt)}</div>
      <div class="row between small"><span>${t('Cliente')}</span><b>${esc(cu?.name || '—')} · ${esc(cu?.email || '')}</b></div>
      <div class="row between small"><span>${t('Descrição')}</span><b>${esc(i.description)}</b></div>
      <div class="row between small"><span>${t('Pagamento')}</span><b>${i.last4 ? `•••• ${esc(i.last4)}` : '—'}${i.paidAt ? ` · ${fmtD(i.paidAt)}` : ''}</b></div>
      <div class="row between"><span>${t('Total')}</span><b style="font-size:var(--fs-lg)">${Bl.money(i.amount, i.currency)}</b></div></div>`;
    modal({ title: t('Comprovante'), body: html, footer: `<button class="btn btn-secondary" data-close>${t('Fechar')}</button><button class="btn btn-primary" id="dlr">${icon('download', 'icon-sm')} ${t('Baixar')}</button>`,
      onMount: (m) => { m.querySelector('#dlr').onclick = () => { const blob = new Blob([`<!doctype html><meta charset="utf-8"><title>${esc(i.number)}</title><body style="font-family:system-ui;max-width:520px;margin:40px auto">${m.querySelector('#receipt').innerHTML}</body>`], { type: 'text/html' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${i.number}.html`; a.click(); URL.revokeObjectURL(a.href); }; } });
  });
}
export function ticketList(tks, viewer) {
  if (!tks.length) return `<div class="empty"><p>${t('Nenhuma solicitação.')}</p></div>`;
  return `<div class="stack" style="gap:4px">${tks.map((k) => `<div class="list-item" data-tk="${k.id}" style="cursor:pointer"><div class="grow"><div class="small truncate" style="font-weight:600">${esc(k.subject)}</div><div class="xs muted">${esc(S.userById(k.userId)?.name || '—')} · ${fmtD(k.createdAt)} · ${k.messages.length} ${t('mensagens')}</div></div>${statusBadge(k.status)}</div>`).join('')}</div>`;
}
export function bindTickets(root, viewer, ctx) {
  root.querySelectorAll('[data-tk]').forEach((el) => el.onclick = () => {
    const k = Bl.getBilling().tickets.find((x) => x.id === el.dataset.tk);
    modal({ title: esc(k.subject), wide: true,
      body: `<div class="stack">${k.messages.map((m) => `<div class="card" style="padding:12px;${m.by === k.userId ? '' : 'background:var(--surface-2,transparent);border-color:var(--accent)'}"><div class="xs muted">${esc(S.userById(m.by)?.name || '—')} · ${new Date(m.at).toLocaleString(document.documentElement.lang)}</div><div class="small" style="white-space:pre-wrap">${esc(m.text)}</div></div>`).join('')}
        ${k.status === 'closed' ? '' : `<textarea class="textarea" id="tkr" rows="3" placeholder="${t('Escreva uma resposta…')}"></textarea>`}</div>`,
      footer: `<button class="btn btn-secondary" data-close>${t('Fechar')}</button>${k.status === 'closed' ? '' : `<button class="btn btn-ghost" id="tkc">${t('Encerrar')}</button><button class="btn btn-primary" id="tks2">${t('Responder')}</button>`}`,
      onMount: (m) => {
        m.querySelector('#tks2')?.addEventListener('click', () => { try { Bl.replyTicket(viewer, k.id, m.querySelector('#tkr').value); m.querySelector('[data-close]').click(); toast(t('Resposta enviada')); ctx.render(); } catch (ex) { toast(ex.message, 'error'); } });
        m.querySelector('#tkc')?.addEventListener('click', () => { Bl.closeTicket(viewer, k.id); m.querySelector('[data-close]').click(); ctx.render(); });
      } });
  });
}

function cardModal(u, ctx, onDone) {
  modal({ title: t('Adicionar cartão'),
    body: `<form class="stack" id="cardf" autocomplete="off"><div class="field"><label for="cn">${t('Número do cartão')}</label><input class="input" id="cn" inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="23"></div>
      <div class="form-grid"><div class="field"><label for="cx">${t('Validade (MM/AA)')}</label><input class="input" id="cx" placeholder="12/30" maxlength="5"></div><div class="field"><label for="cc">CVC</label><input class="input" id="cc" inputmode="numeric" placeholder="123" maxlength="4"></div></div>
      <div class="field"><label for="ch">${t('Nome no cartão')}</label><input class="input" id="ch" value="${esc(u.name)}"></div>
      <label class="checkbox"><input type="checkbox" id="cdef" checked> ${t('Usar como padrão')}</label><div class="field-error" id="cerr"></div>
      <details class="xs muted"><summary>${t('Cartões de teste do protótipo')}</summary>${TEST_CARDS.map((c) => `<div><code>${c.number}</code> — ${t(c.label)}</div>`).join('')}</details></form>`,
    footer: `<button class="btn btn-secondary" data-close>${t('Cancelar')}</button><button class="btn btn-primary" id="csave">${t('Salvar cartão')}</button>`,
    onMount: (m) => {
      const q = (id) => m.querySelector('#' + id);
      q('cn').oninput = () => { q('cn').value = q('cn').value.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim(); };
      q('cx').oninput = () => { const v = q('cx').value.replace(/\D/g, '').slice(0, 4); q('cx').value = v.length > 2 ? v.slice(0, 2) + '/' + v.slice(2) : v; };
      q('csave').onclick = () => {
        const [mm, yy] = q('cx').value.split('/');
        try { Bl.addPaymentMethod(u, { number: q('cn').value, expMonth: mm, expYear: yy, cvc: q('cc').value, holder: q('ch').value, makeDefault: q('cdef').checked }); q('cn').value = ''; q('cc').value = ''; m.querySelector('[data-close]').click(); toast(t('Cartão adicionado')); if (onDone) onDone(); else ctx.render(); }
        catch (ex) { q('cerr').textContent = t(ex.message); }
      };
    } });
}

function checkout(u, planId, interval, ctx) {
  const plan = Bl.planById(planId); const active = Bl.activeSub(u.id); const changing = active && active.status !== 'pending';
  const pv = changing ? Bl.previewChange(u, planId, interval) : null;
  const def = Bl.methodsOf(u.id).find((m) => m.isDefault);
  const amount = changing ? pv.due : Bl.priceOf(plan, interval);
  modal({ title: changing ? t('Mudar de plano') : t('Assinar {plan}', { plan: esc(t(plan.name)) }),
    body: `<div class="stack"><div class="row between"><span>${esc(t(plan.name))} · ${intervalLabel(interval)}</span><b>${Bl.money(Bl.priceOf(plan, interval))}</b></div>
      ${changing ? (pv.isUpgrade ? `<div class="row between small"><span class="secondary">${t('Crédito do período atual')}</span><span>− ${Bl.money(pv.credit)}</span></div><div class="row between"><b>${t('Cobrado agora')}</b><b>${Bl.money(pv.due)}</b></div><p class="xs muted">${t('Upgrade imediato com cobrança proporcional.')}</p>`
        : `<p class="small">${t('Downgrade: o novo plano começa em {date}, sem cobrança agora.', { date: fmtD(pv.effective) })}</p>`) : `<div class="row between"><b>${t('Cobrado agora')}</b><b>${Bl.money(amount)}</b></div><p class="xs muted">${t('Renovação automática a cada {p}. Cancele quando quiser.', { p: interval === 'year' ? t('ano') : t('mês') })}</p>`}
      <div class="row between small"><span class="secondary">${t('Cartão')}</span>${def ? `<b>${brandLabel(def.brand)} •••• ${esc(def.last4)}</b>` : `<span style="color:var(--critical)">${t('Nenhum cartão cadastrado.')}</span>`}</div></div>`,
    footer: `<button class="btn btn-secondary" data-close>${t('Cancelar')}</button>${def ? '' : `<button class="btn btn-secondary" id="ckcard">${t('Adicionar cartão')}</button>`}<button class="btn btn-primary" id="ckgo" ${def || (changing && !pv.isUpgrade) ? '' : 'disabled'}>${t('Confirmar')}</button>`,
    onMount: (m) => {
      m.querySelector('#ckcard')?.addEventListener('click', () => { m.querySelector('[data-close]').click(); cardModal(u, ctx, () => checkout(u, planId, interval, ctx)); });
      m.querySelector('#ckgo').onclick = async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = t('Processando…');
        try {
          if (changing) { const r = await Bl.changePlan(u, planId, interval); toast(r.scheduled ? t('Mudança de plano agendada') : r.invoice.status === 'paid' ? t('Plano atualizado') : t('Pagamento recusado'), r.invoice?.status === 'failed' ? 'error' : 'ok'); }
          else { const r = await Bl.subscribe(u, planId, interval); toast(r.invoice.status === 'paid' ? t('Assinatura ativada') : t('Pagamento recusado'), r.invoice.status === 'paid' ? 'ok' : 'error'); }
        } catch (ex) { toast(ex.message, 'error'); }
        m.querySelector('[data-close]')?.click(); ctx.render();
      };
    } });
}
