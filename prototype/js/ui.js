// =========================================================
// TaskOne — UI primitives (icons, escaping, modal, toast, charts)
// =========================================================

const P = {
  logo: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/>',
  folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  checkSquare: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12.2l2.8 2.8L16 9.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8"/><path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  bell: '<path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 004 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  clip: '<path d="M20.5 11.5l-8.2 8.2a5 5 0 01-7-7l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12"/><path d="M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/>',
  logout: '<path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3"/><path d="M10 17l5-5-5-5M15 12H3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  sync: '<path d="M20 11a8 8 0 00-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0014.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/>',
  file: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 01-1 1H4a1 1 0 01-1-1z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;
export const logoMark = () => `<span class="brand-mark"><svg viewBox="0 0 24 24">${P.logo}</svg></span>`;

export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const avatar = (u, cls = '') => u ? `<span class="avatar ${cls}" style="background:${esc(u.color)}" title="${esc(u.name)}">${esc(initials(u.name))}</span>` : `<span class="avatar ${cls}" style="background:var(--border-strong)" title="Sem responsável">–</span>`;
export const fmtDate = (iso) => iso ? new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString(document.documentElement.lang || 'pt-BR', { day: '2-digit', month: 'short' }) : '—';
export const fmtDateTime = (iso) => new Date(iso).toLocaleString(document.documentElement.lang || 'pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const fmtSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';

// ---------- Toast ----------
export function toast(msg, kind = 'ok') {
  let wrap = document.querySelector('.toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; wrap.setAttribute('role', 'status'); document.body.appendChild(wrap); }
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `${icon(kind === 'error' ? 'alert' : 'check', 'icon-sm')}<span>${esc(msg)}</span>`;
  wrap.appendChild(el); setTimeout(() => el.remove(), 3200);
}

// ---------- Modal ----------
export function modal({ title, body, footer, onMount, wide }) {
  const back = document.createElement('div'); back.className = 'modal-backdrop';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${wide ? 'style="max-width:720px"' : ''}>
    <div class="modal-header"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Fechar">${icon('x')}</button></div>
    <div class="modal-body">${body}</div>
    ${footer ? `<div class="modal-footer">${footer}</div>` : ''}</div>`;
  const close = () => { back.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  const first = back.querySelector('input,select,textarea'); if (first) first.focus();
  onMount && onMount(back.querySelector('.modal'), close);
  return close;
}
export function confirmDialog(title, text, okLabel = 'Excluir') {
  return new Promise((resolve) => {
    modal({ title, body: `<p class="secondary">${esc(text)}</p>`,
      footer: `<button class="btn btn-secondary" data-close>Cancelar</button><button class="btn btn-danger" data-ok>${esc(okLabel)}</button>`,
      onMount: (m, close) => { m.querySelector('[data-ok]').onclick = () => { close(); resolve(true); }; m.closest('.modal-backdrop').addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target.classList.contains('modal-backdrop')) resolve(false); }); } });
  });
}

// ---------- Charts (SVG, tokens-driven) ----------
let tipEl;
function tip(e, html) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'chart-tip'; document.body.appendChild(tipEl); }
  if (!html) { tipEl.style.display = 'none'; return; }
  tipEl.innerHTML = html; tipEl.style.display = 'block';
  tipEl.style.left = Math.min(e.clientX + 12, innerWidth - 180) + 'px'; tipEl.style.top = (e.clientY - 36) + 'px';
}
export function bindChartTips(root) {
  root.querySelectorAll('[data-tip]').forEach((el) => {
    el.addEventListener('mousemove', (e) => tip(e, el.dataset.tip));
    el.addEventListener('mouseleave', () => tip(null, null));
  });
}

/** Single-series column chart. data: [{label, value}] */
export function columnChart(data, { height = 180, color = 'var(--series-1)', unit = '' } = {}) {
  const W = 560, H = height, padL = 28, padB = 24, padT = 12;
  const max = Math.max(4, ...data.map((d) => d.value));
  const step = Math.ceil(max / 4); const top = step * 4;
  const iw = W - padL, ih = H - padB - padT;
  const bw = Math.min(36, (iw / data.length) * 0.5);
  const grid = [0, 1, 2, 3, 4].map((i) => { const y = padT + ih - (ih * i) / 4; return `<line x1="${padL}" x2="${W}" y1="${y}" y2="${y}"/><text x="${padL - 8}" y="${y + 4}" text-anchor="end">${step * i}</text>`; }).join('');
  const bars = data.map((d, i) => {
    const cx = padL + (iw / data.length) * (i + 0.5);
    const h = (ih * d.value) / top; const y = padT + ih - h;
    const r = Math.min(4, h);
    const path = h > 0 ? `M${cx - bw / 2},${padT + ih} V${y + r} Q${cx - bw / 2},${y} ${cx - bw / 2 + r},${y} H${cx + bw / 2 - r} Q${cx + bw / 2},${y} ${cx + bw / 2},${y + r} V${padT + ih} Z` : '';
    const t = esc(`${d.label}: ${d.value}${unit}`);
    return `<g><rect class="hit" x="${cx - (iw / data.length) / 2}" y="${padT}" width="${iw / data.length}" height="${ih}" fill="transparent" data-tip="${t}"/>
      <path class="bar" d="${path}" fill="${color}" pointer-events="none"/>
      <text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(d.label)}</text></g>`;
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de colunas"><g class="grid axis">${grid}</g><g class="axis">${bars}</g></svg></div>`;
}

/** Segmented 100% bar with legend + values. parts: [{label, value, color}] */
export function segmentedBar(parts) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return `<div class="stack" style="gap:12px">
    <div class="seg-bar">${parts.filter((p) => p.value).map((p) => `<div style="width:${(p.value / total) * 100}%;background:${p.color}" data-tip="${esc(`${p.label}: ${p.value} (${Math.round((p.value / total) * 100)}%)`)}"></div>`).join('')}</div>
    <div class="legend">${parts.map((p) => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b style="color:var(--text-primary)">${p.value}</b></span>`).join('')}</div></div>`;
}
