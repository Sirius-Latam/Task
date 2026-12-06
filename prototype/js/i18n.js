// =========================================================
// TaskOne — internationalisation (pt-BR default, en, es)
// ---------------------------------------------------------
// Keys are the Portuguese source strings (gettext style), so a
// missing translation always falls back to readable pt-BR.
//  - t('Texto {n}', { n: 3 })       → new code uses this directly
//  - translateDom(root)             → translates already-rendered
//    text nodes / attributes of the v0.1 screens (exact match +
//    PATTERNS for sentences with variables). A MutationObserver
//    keeps modals, toasts and re-renders translated.
// Adding a language = create js/locales/<code>.js and register it
// in LOCALES below. Nothing else changes.
// =========================================================
import en from './locales/en.js';
import es from './locales/es.js';

export const LOCALES = {
  'pt-BR': { label: 'Português (Brasil)', short: 'PT', intl: 'pt-BR', dict: {} },
  en: { label: 'English', short: 'EN', intl: 'en-US', dict: en },
  es: { label: 'Español', short: 'ES', intl: 'es-ES', dict: es },
};
export const DEFAULT_LANG = 'pt-BR';
const LS = 'taskone.lang';

let lang = DEFAULT_LANG;
export const getLang = () => lang;
export const intlLocale = () => LOCALES[lang].intl;
export function setLang(code) {
  lang = LOCALES[code] ? code : DEFAULT_LANG;
  localStorage.setItem(LS, lang);
  document.documentElement.lang = lang;
}
setLang(localStorage.getItem(LS) || DEFAULT_LANG);

const fill = (s, vars) => vars ? s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? '')) : s;
export function t(key, vars) {
  const d = LOCALES[lang].dict;
  return fill(d[key] ?? key, vars);
}

// Sentences of the v0.1 screens that embed variables. Each entry: [id, regex over pt text].
// Locale files provide `__patterns[id]` with $1, $2… placeholders.
const PATTERNS = [
  ['overdueDays', /^"(.+)" venceu há (\d+) dias?\.$/],
  ['dueToday', /^"(.+)" vence hoje\.$/],
  ['dueInDays', /^"(.+)" vence em (\d+) dias?\.$/],
  ['shared', /^(.+) compartilhou "(.+)" com você \((.+)\)\.$/],
  ['rate', /^taxa de conclusão (\d+)%$/],
  ['lateN', /^(\d+) atrasada\(s\)$/],
  ['deleteProject', /^"(.+)" e suas (\d+) tarefas serão excluídos permanentemente\.$/],
  ['deleteTask', /^"(.+)" será excluída permanentemente\.$/],
  ['csvN', /^(\d+) tarefas exportadas em CSV$/],
  ['createdBy', /^Criada em (.+) por (.+)$/],
  ['tooBig', /^"(.+)" excede 500 KB \(limite do protótipo\)$/],
  ['nDays', /^(\d+) dia\(s\)$/],
  ['colorN', /^Cor (#[0-9a-f]+)$/i],
  ['syncedAt', /^Sincronizado · (.+)$/],
  ['lateAt', /^Atrasada · (.+)$/],
  ['projDone', /^(.+): (\d+)\/(\d+) concluídas$/],
  ['nTasks', /^(\d+) tarefas?$/],
  ['nMembers', /^(\d+) membro\(s\)$/],
  ['nProjects', /^(\d+) projetos · próprios e compartilhados com você$/],
  ['hello', /^(Bom dia|Boa tarde|Boa noite), (.+)$/],
  ['youHave', /^Você tem (\d+) tarefas abertas e (\d+) vencendo nesta semana\.$/],
  ['ofTotal', /^de (\d+) no total$/],
  ['xOfY', /^(\d+) de (\d+) tarefas$/],
  ['ratio', /^(\d+)\/(\d+) tarefas$/],
  ['roleFrom', /^(Proprietário|Editor|Leitor) · de (.+)$/],
  ['membersOf', /^Membros de “(.+)”$/],
  ['unread', /^(\d+) não lida\(s\) · alertas/],
  ['lastSync', /^Última sincronização: (.+?)\. Dica do protótipo/],
];

export function tr(text) {
  if (lang === DEFAULT_LANG) return text;
  const d = LOCALES[lang].dict;
  const trimmed = text.trim();
  if (!trimmed) return text;
  let out = d[trimmed];
  if (out == null) {
    for (const [id, re] of PATTERNS) {
      const m = trimmed.match(re);
      const tpl = d.__patterns?.[id];
      if (m && tpl) { out = tpl.replace(/\$(\d)/g, (_, i) => d[m[+i]] ?? m[+i]); break; }
    }
  }
  if (out == null) return text;
  return text.replace(trimmed, out);
}

const ATTRS = ['placeholder', 'title', 'aria-label', 'data-tip'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
export function translateDom(root = document.body) {
  if (lang === DEFAULT_LANG || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && (SKIP.has(n.parentElement.tagName) || n.parentElement.closest('[data-i18n-skip]'))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((n) => { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  const els = root.querySelectorAll ? root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(',')) : [];
  [root, ...els].forEach((el) => {
    if (!el.getAttribute || el.closest?.('[data-i18n-skip]')) return;
    ATTRS.forEach((a) => { const v = el.getAttribute(a); if (v) { const x = tr(v); if (x !== v) el.setAttribute(a, x); } });
  });
}

let observing = false;
export function observe() {
  if (observing) return; observing = true;
  new MutationObserver((muts) => {
    if (lang === DEFAULT_LANG) return;
    muts.forEach((m) => {
      if (m.type === 'characterData') { const v = tr(m.target.nodeValue); if (v !== m.target.nodeValue) m.target.nodeValue = v; }
      m.addedNodes.forEach((n) => { if (n.nodeType === 1) translateDom(n); else if (n.nodeType === 3 && n.parentElement && !SKIP.has(n.parentElement.tagName)) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } });
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

// Language picker markup (used on the login screen, topbar and settings).
export const langSelect = (id = 'langSel', cls = 'select') =>
  `<select class="${cls}" id="${id}" aria-label="${t('Idioma')}" data-i18n-skip>${Object.entries(LOCALES).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v.label}</option>`).join('')}</select>`;
