// E2E — TaskOne v0.2: idiomas, área do cliente, assinaturas/pagamentos, webhooks, painel admin e permissões.
// Usage: BASE_URL=http://localhost:8080 [CHROMIUM_PATH=…] [SHOTS=./shots] node tests/v02.e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const errors = []; let passed = 0;
const check = (cond, msg) => { if (!cond) throw new Error('FAIL: ' + msg); passed++; console.log('  ✓', msg); };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(name, viewport, fn) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  console.log(name); await fn(page, ctx); await ctx.close();
}
const shot = async (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
const fresh = async (page) => { await page.goto(BASE + '/#/login'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#email'); };
const login = async (page, email, pass = 'demo123') => { await page.fill('#email', email); await page.fill('#pass', pass); await page.click('button[type=submit]'); await page.waitForSelector('.sidebar', { timeout: 4000 }).catch(async (e) => { throw new Error('login failed: ' + (await page.innerText('#err').catch(() => '?'))); }); };
const logout = async (page) => { await page.click('#logoutBtn'); await page.waitForSelector('#email'); };
const acct = async (page, tab) => { await page.goto(BASE + '/#/account'); await page.click(`[data-atab=${tab}]`); };
const admin = async (page, tab) => { await page.goto(BASE + '/#/admin'); await page.click(`[data-adtab=${tab}]`); };
const toastText = async (page) => (await page.locator('.toast').last().innerText()).trim();
const addCard = async (page, number) => {
  await page.click('#addCard'); await page.fill('#cn', number); await page.fill('#cx', '1230'); await page.fill('#cc', '123'); await page.click('#csave');
};

await run('i18n', { width: 1440, height: 900 }, async (page) => {
  await fresh(page);
  check((await page.getAttribute('html', 'lang')) === 'pt-BR' && await page.isVisible('text=Bem-vindo de volta'), 'Portuguese is the default language');
  await page.selectOption('#authLang', 'en'); await page.waitForSelector('text=Welcome back');
  check(await page.isVisible('button:has-text("Sign in")'), 'login screen translated to English');
  await login(page, 'ana@taskone.app');
  check(await page.isVisible('.nav >> text=Tasks') && await page.isVisible('.nav >> text=My account'), 'menus translated (en)');
  await page.selectOption('#topLang', 'es'); await page.waitForSelector('.nav >> text=Tareas');
  check(await page.isVisible('.nav >> text=Mi cuenta') && (await page.getAttribute('html', 'lang')) === 'es', 'switch to Spanish from the top bar');
  await page.goto(BASE + '/#/notifications'); await page.waitForSelector('.notif');
  check(await page.locator('.notif', { hasText: /vence|venció|compartió/ }).count() > 0, 'notifications translated (es)');
  await shot(page, 'v02-01-notifications-es');
  await logout(page);
  await page.evaluate(() => localStorage.setItem('taskone.lang', 'pt-BR')); await page.reload();
  await login(page, 'ana@taskone.app');
  check(await page.isVisible('.nav >> text=Tareas'), 'language preference saved per user (restored after login)');
  await page.goto(BASE + '/#/settings'); await page.click('[data-tab=language]'); await page.selectOption('#setLang', 'pt-BR');
  await page.waitForSelector('.nav >> text=Tarefas'); check(true, 'language changed back in Settings');
});

await run('customer-billing', { width: 1440, height: 900 }, async (page) => {
  await fresh(page); await login(page, 'diego@taskone.app').catch(() => {});
  check(await page.isVisible('text=Conta desativada'), 'blocked customer cannot sign in');
  await fresh(page);
  await page.click('[data-mode=register]'); await page.fill('#name', 'Cliente Teste'); await page.fill('#email', 'cliente@exemplo.com'); await page.fill('#pass', 'segredo1'); await page.click('button[type=submit]');
  await page.waitForSelector('.sidebar');
  await acct(page, 'overview'); check(await page.isVisible('#apane >> text=Grátis'), 'new customer starts on the Free plan');
  // payment method: invalid number, declined card, then valid card
  await acct(page, 'method'); await addCard(page, '4242 4242 4242 4241');
  check((await page.innerText('#cerr')).includes('inválido'), 'invalid card number rejected (Luhn)');
  await page.fill('#cn', '4000 0000 0000 0002'); await page.click('#csave');
  check((await page.innerText('#cerr')).includes('recusado'), 'declined card rejected when attaching');
  await page.fill('#cn', '4242 4242 4242 4242'); await page.click('#csave'); await page.waitForSelector('text=•••• 4242');
  const stored = await page.evaluate(() => localStorage.getItem('taskone.proto.v1') + localStorage.getItem('taskone.gateway.v1'));
  check(!stored.includes('4242424242424242') && !stored.includes('4242 4242 4242 4242'), 'full card number is never stored');
  // subscribe Pro monthly
  await acct(page, 'subscription'); await page.locator('[data-plan=plan_pro]').click(); await page.click('#ckgo');
  await page.waitForSelector('#apane >> text=Ativa'); check(await page.isVisible('#apane >> text=Próxima cobrança'), 'subscription activated after verified webhook');
  await acct(page, 'payments'); check(await page.locator('#apane tbody tr', { hasText: 'Paga' }).count() === 1, 'invoice recorded as paid');
  await page.click('[data-inv]'); check(await page.isVisible('.modal >> text=Comprovante'), 'receipt available'); await page.keyboard.press('Escape');
  // upgrade to Team (prorated, immediate)
  await acct(page, 'subscription'); await page.locator('[data-plan=plan_team]').click();
  check(await page.isVisible('.modal >> text=Crédito do período atual'), 'upgrade shows prorated credit'); await page.click('#ckgo');
  await page.waitForSelector('#apane >> text=R$ 49,90'); check(true, 'upgrade applied immediately');
  // downgrade to Pro (scheduled)
  await page.locator('[data-plan=plan_pro]').click(); await page.click('#ckgo');
  await page.waitForSelector('#apane >> text=Muda para'); check(true, 'downgrade scheduled for period end');
  // cancel + resume
  await page.click('#cancelSub'); await page.click('.modal [data-ok]'); await page.waitForSelector('#resume');
  check(await page.isVisible('#apane >> text=Cancelamento agendado'), 'cancellation scheduled at period end');
  await page.click('#resume'); await page.waitForSelector('#cancelSub'); check(true, 'subscription resumed');
  // notifications about payments
  await page.goto(BASE + '/#/notifications'); check(await page.locator('.notif', { hasText: 'Pagamento confirmado' }).count() >= 1, 'payment notification delivered');
  // support ticket
  await acct(page, 'support'); await page.fill('#tks', 'Dúvida sobre fatura'); await page.fill('#tkm', 'Preciso da nota fiscal.'); await page.click('#tkf button[type=submit]');
  await page.waitForSelector('#apane >> text=Dúvida sobre fatura'); check(true, 'support request opened');
  // isolation: cannot read someone else's invoice
  const leak = await page.evaluate(async () => { const Bl = await import('./js/billing.js'); const S = await import('./js/store.js'); const other = S.getDb().billing.invoices.find((i) => i.userId === 'u_ana'); try { Bl.invoiceById(S.currentUser(), other.id); return 'leak'; } catch (e) { return 'blocked'; } });
  check(leak === 'blocked', "customer cannot access another customer's invoice");
  check(!(await page.isVisible('.nav >> text=Administração')), 'customer has no admin menu');
  await page.goto(BASE + '/#/admin'); check(await page.isVisible('text=Acesso restrito'), 'customer blocked from admin route');
  await shot(page, 'v02-02-customer');
});

await run('declined-renewal', { width: 1440, height: 900 }, async (page) => {
  await fresh(page); await login(page, 'carla@taskone.app');
  await acct(page, 'overview'); check(await page.isVisible('#apane >> text=Pagamento pendente'), 'past-due subscription flagged to customer');
  await page.click('#retry'); await page.waitForSelector('.toast'); check((await toastText(page)).includes('recusado'), 'retry with failing card is declined');
  await acct(page, 'method'); await addCard(page, '5555 5555 5555 4444'); await page.waitForSelector('text=•••• 4444');
  await acct(page, 'overview'); await page.click('#retry'); await page.waitForSelector('#apane >> text=Ativa');
  check(true, 'new card + retry reactivates the subscription');
});

await run('admin', { width: 1440, height: 900 }, async (page) => {
  await fresh(page); await login(page, 'admin@taskone.app');
  await page.goto(BASE + '/#/admin'); await page.waitForSelector('.kpis');
  check(await page.isVisible('text=MRR') && await page.isVisible('text=Receita por mês'), 'admin dashboard shows users/subscriptions/revenue');
  await shot(page, 'v02-03-admin');
  // plans: create → available to customers
  await admin(page, 'plans'); await page.click('#newPlan'); await page.fill('#pln', 'Empresa'); await page.fill('#plm', '99.9'); await page.fill('#ply', '999'); await page.fill('#plf2', 'Tudo do Equipe\nSLA'); await page.click('#plsave');
  await page.waitForSelector('text=Empresa'); check(true, 'admin creates a plan');
  // webhooks: forged signature rejected
  await admin(page, 'payments'); await page.click('#forge'); await page.waitForSelector('text=inválida');
  check((await toastText(page)).includes('rejeitado'), 'forged webhook rejected (HTTP 400)');
  check(await page.locator('tbody tr', { hasText: 'Recusada' }).count() >= 1, 'payment history lists declined charges');
  // refund
  await page.locator('[data-refund]').first().click(); await page.click('.modal [data-ok]'); await page.waitForSelector('text=Reembolsada'); check(true, 'admin refunds an invoice');
  // subscriptions filter
  await admin(page, 'subscriptions'); await page.click('[data-sf=past_due]'); check(await page.locator('tbody tr').count() >= 1, 'subscriptions filter by status');
  // support reply
  await admin(page, 'support'); await page.click('[data-tk]'); await page.fill('#tkr', 'Atualize o cartão em Minha conta.'); await page.click('#tks2');
  await page.waitForSelector('text=Respondido'); check(true, 'admin answers support request');
  // broadcast
  await admin(page, 'notifications'); await page.fill('#bct', 'Manutenção'); await page.fill('#bcm', 'Domingo às 2h.'); await page.click('#bcf button[type=submit]');
  check((await toastText(page)).includes('Aviso enviado'), 'admin broadcasts a notice');
  // edit customer
  await admin(page, 'customers'); await page.locator('tr', { hasText: 'bruno@taskone.app' }).locator('[data-cview]').click();
  await page.fill('#cmp', '+55 11 98888-7777'); await page.click('#cmsave'); check((await toastText(page)).includes('Cliente atualizado'), 'admin edits customer');
  // permissions: make Bruno a limited admin (support only)
  await page.locator('tr', { hasText: 'bruno@taskone.app' }).locator('[data-urole]').selectOption('admin');
  await admin(page, 'permissions'); const row = page.locator('tr', { hasText: 'Bruno Lima' });
  await row.locator('input[value=support]').check(); await page.waitForTimeout(100);
  await page.locator('tr', { hasText: 'Bruno Lima' }).locator('input[value=dashboard]').uncheck(); await page.waitForTimeout(100);
  // renewal job: advance 31 days
  await admin(page, 'settings'); await page.click('[data-clock="31"]'); await page.waitForSelector('.toast');
  check((await toastText(page)).includes('Ciclo executado'), 'scheduled billing cycle renews subscriptions');
  await logout(page);
  await login(page, 'bruno@taskone.app');
  await page.goto(BASE + '/#/admin'); await page.waitForSelector('[data-adtab]');
  const tabs = await page.locator('[data-adtab]').allInnerTexts();
  check(tabs.length === 1 && tabs[0].includes('Suporte'), 'limited admin sees only permitted tabs');
  const denied = await page.evaluate(async () => { const Bl = await import('./js/billing.js'); const S = await import('./js/store.js'); try { Bl.metrics(S.currentUser()); return 'allowed'; } catch { return 'denied'; } });
  check(denied === 'denied', 'backend enforces admin permissions');
});

await run('mobile', { width: 390, height: 844 }, async (page) => {
  await fresh(page); await login(page, 'ana@taskone.app').catch(async () => { await page.waitForSelector('.bottomnav'); });
  for (const r of ['account', 'dashboard']) { await page.goto(BASE + '/#/' + r); await page.waitForTimeout(200); }
  await acct(page, 'subscription');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(overflow <= 1, 'customer area fits the phone width (no horizontal scroll)');
  await shot(page, 'v02-04-mobile-subscription');
  await page.setViewportSize({ width: 820, height: 1180 }); await acct(page, 'overview');
  check(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, 'tablet layout fits');
});

await browser.close();
if (errors.length) { console.error('\nPage errors:\n' + errors.join('\n')); process.exit(1); }
console.log(`\n${passed} checks passed`);
