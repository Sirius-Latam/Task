// =========================================================
// TaskOne — simulated payment gateway (Stripe test-mode rules)
// ---------------------------------------------------------
// This module plays the role of the EXTERNAL provider. It keeps
// its own storage (separate from the app "database") and only
// talks to the app through:
//   1. tokenize()  → card number never leaves this module; the app
//                    receives only a token + brand/last4/expiry.
//   2. charge()    → result of a payment attempt.
//   3. webhooks    → JSON events signed with HMAC-SHA256
//                    (header "t=<ts>,v1=<hex>"), delivered to the
//                    registered endpoint, which MUST verify them.
// Production: swap for Stripe (PaymentIntents/Subscriptions) or
// Mercado Pago (Preapproval) — same contract.
// =========================================================
const GKEY = 'taskone.gateway.v1';
const load = () => { try { return JSON.parse(localStorage.getItem(GKEY)) || null; } catch { return null; } };
let g = load() || { cards: {}, secret: 'whsec_' + rand(24), deliveries: 0 };
const persist = () => localStorage.setItem(GKEY, JSON.stringify(g));
persist();
function rand(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map((b) => (b % 36).toString(36)).join(''); }
export const gid = (p) => `${p}_${rand(14)}`;

// Stripe-documented test numbers and their behaviour.
export const TEST_CARDS = [
  { number: '4242 4242 4242 4242', outcome: 'success', label: 'Aprovado' },
  { number: '5555 5555 5555 4444', outcome: 'success', label: 'Aprovado (Mastercard)' },
  { number: '4000 0000 0000 0002', outcome: 'card_declined', label: 'Recusado' },
  { number: '4000 0000 0000 9995', outcome: 'insufficient_funds', label: 'Saldo insuficiente' },
  { number: '4000 0000 0000 0341', outcome: 'fail_later', label: 'Aceito, mas falha nas cobranças' },
];
const behaviour = (digits) => (TEST_CARDS.find((c) => c.number.replace(/\s/g, '') === digits) || { outcome: 'success' }).outcome;

function luhn(d) { let s = 0; for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; } return s % 10 === 0; }
function brandOf(d) { return /^4/.test(d) ? 'visa' : /^(5[1-5]|2[2-7])/.test(d) ? 'mastercard' : /^3[47]/.test(d) ? 'amex' : /^(606282|3841)/.test(d) ? 'hipercard' : /^(4011|4312|4389|4514|5041|5066|5067|6277|6362|6363|650|6516|6550)/.test(d) ? 'elo' : 'card'; }

export class GatewayError extends Error { constructor(code, message) { super(message); this.code = code; } }

/** Tokenise card data. Raw PAN/CVC are validated and discarded here. */
export function tokenize({ number, expMonth, expYear, cvc, holder }) {
  const d = String(number || '').replace(/\D/g, '');
  if (d.length < 13 || d.length > 19 || !luhn(d)) throw new GatewayError('invalid_number', 'Número de cartão inválido.');
  const m = +expMonth, y = +expYear < 100 ? 2000 + +expYear : +expYear;
  const now = new Date();
  if (!(m >= 1 && m <= 12) || y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth() + 1)) throw new GatewayError('invalid_expiry', 'Validade inválida.');
  if (!/^\d{3,4}$/.test(String(cvc || ''))) throw new GatewayError('invalid_cvc', 'CVC inválido.');
  if (!String(holder || '').trim()) throw new GatewayError('invalid_holder', 'Informe o nome impresso no cartão.');
  const pm = gid('pm');
  g.cards[pm] = { outcome: behaviour(d) }; // gateway-side only — never the number
  persist();
  return { id: pm, brand: brandOf(d), last4: d.slice(-4), expMonth: m, expYear: y, holder: String(holder).trim().slice(0, 60) };
}

export function charge({ paymentMethodId, amount, currency, description }) {
  const card = g.cards[paymentMethodId];
  const id = gid('ch');
  if (!card) return { id, status: 'failed', code: 'payment_method_missing', message: 'Método de pagamento não encontrado.' };
  if (amount <= 0) return { id, status: 'succeeded', amount, currency, description };
  if (card.outcome === 'card_declined' || card.outcome === 'fail_later') return { id, status: 'failed', code: 'card_declined', message: 'Cartão recusado.' };
  if (card.outcome === 'insufficient_funds') return { id, status: 'failed', code: 'insufficient_funds', message: 'Saldo insuficiente.' };
  return { id, status: 'succeeded', amount, currency, description };
}
/** Demo-data only: registers the behaviour of a pre-existing test card. */
export function seedCard(id, outcome) { g.cards[id] = { outcome }; persist(); }
export function attachCheck(paymentMethodId) { const c = g.cards[paymentMethodId]; return c && c.outcome !== 'card_declined' && c.outcome !== 'insufficient_funds'; }
export function detach(paymentMethodId) { delete g.cards[paymentMethodId]; persist(); }

// ---------------- Webhooks ----------------
export const webhookSecret = () => g.secret;
export function rotateSecret() { g.secret = 'whsec_' + rand(24); persist(); return g.secret; }
let endpoint = null;
export function registerEndpoint(fn) { endpoint = fn; }

async function hmacHex(secret, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function sign(secret, payload, ts = Math.floor(Date.now() / 1000)) { return `t=${ts},v1=${await hmacHex(secret, `${ts}.${payload}`)}`; }

/** Verification used by the receiving backend (constant-time compare, 5-min tolerance). */
export async function verifySignature(secret, payload, header, toleranceSec = 300) {
  const parts = Object.fromEntries(String(header || '').split(',').map((kv) => kv.split('=')));
  const ts = +parts.t; if (!ts || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - ts) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${ts}.${payload}`);
  if (expected.length !== parts.v1.length) return false;
  let diff = 0; for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}

/** Emit an event: serialise, sign, deliver to the endpoint. Returns the endpoint's response. */
export async function emit(type, data) {
  const event = { id: gid('evt'), object: 'event', type, created: Math.floor(Date.now() / 1000), livemode: false, data: { object: data } };
  const payload = JSON.stringify(event);
  const header = await sign(g.secret, payload);
  g.deliveries++; persist();
  return endpoint ? endpoint(payload, header) : { status: 503 };
}
