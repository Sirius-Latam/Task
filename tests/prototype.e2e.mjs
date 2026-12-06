// Smoke/E2E test for the TaskOne prototype.
// Usage: BASE_URL=http://localhost:8080 SHOTS=./shots node tests/prototype.e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const errors = [];
let passed = 0;
const check = (cond, msg) => { if (!cond) throw new Error('FAIL: ' + msg); passed++; console.log('  ✓', msg); };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(name, viewport, fn) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  console.log(name);
  await fn(page);
  await ctx.close();
}
const shot = async (page, n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: false });

await run('desktop', { width: 1440, height: 900 }, async (page) => {
  await page.goto(BASE + '/#/login');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await shot(page, '01-login-light');
  // invalid login
  await page.fill('#email', 'admin@taskone.app'); await page.fill('#pass', 'errada');
  await page.click('button[type=submit]');
  check((await page.textContent('#err')).includes('inválidos'), 'login rejects wrong password');
  // register
  await page.click('[data-mode=register]');
  await page.fill('#name', 'Teste QA'); await page.fill('#email', 'qa@exemplo.com'); await page.fill('#pass', 'segredo1');
  await page.click('button[type=submit]');
  await page.waitForSelector('.sidebar');
  check(await page.isVisible('text=Teste QA'), 'register creates account and logs in');
  check(!(await page.isVisible('a[href="#/admin"]')), 'regular user has no admin link');
  await page.goto(BASE + '/#/admin');
  check(await page.isVisible('text=Acesso restrito'), 'admin route blocked for regular user');
  await page.click('#logoutBtn');
  // password reset
  await page.click('[data-mode=forgot]'); await page.fill('#email', 'qa@exemplo.com'); await page.click('button[type=submit]');
  const code = (await page.textContent('#codeBox code')).trim();
  await page.fill('#code', code); await page.fill('#pass', 'novasenha'); await page.click('button[type=submit]');
  await page.fill('#email', 'qa@exemplo.com'); await page.fill('#pass', 'novasenha'); await page.click('button[type=submit]');
  await page.waitForSelector('.sidebar');
  check(true, 'password reset + login with new password');
  await page.click('#logoutBtn');

  // admin demo
  await page.click('[data-demo="admin@taskone.app"]');
  await page.waitForSelector('.kpis');
  check((await page.locator('.kpis .card').count()) === 4, 'dashboard shows 4 KPIs');
  check(await page.isVisible('.chart svg'), 'dashboard renders chart');
  await shot(page, '02-dashboard-light');

  // tasks: create
  await page.goto(BASE + '/#/tasks'); await page.waitForSelector('.task-row');
  const before = await page.locator('.task-row').count();
  await page.click('#newTask'); await page.fill('#tt', 'Tarefa criada pelo teste'); await page.selectOption('#tpr', 'high');
  await page.fill('#tdue', new Date().toISOString().slice(0, 10));
  await page.setInputFiles('#afile', { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('olá') });
  await page.waitForSelector('.attach >> text=nota.txt');
  await page.click('#tsave');
  await page.waitForTimeout(100);
  check((await page.locator('.task-row').count()) === before + 1, 'task created with attachment');
  // search & filter
  await page.fill('#q', 'criada pelo'); await page.waitForTimeout(100);
  check((await page.locator('.task-row').count()) === 1, 'search filters tasks');
  await page.click('#clear');
  await page.selectOption('#fdue', 'overdue');
  const overdue = await page.locator('.task-row').count();
  check(overdue >= 1 && (await page.locator('.badge-critical:has-text("Atrasada")').count()) === overdue, 'overdue filter');
  await page.click('#clear');
  await shot(page, '03-tasks-light');
  // toggle done
  const row = page.locator('.task-row', { hasText: 'Tarefa criada pelo teste' });
  await row.locator('.task-check').click();
  check(await page.locator('.task-row.done', { hasText: 'Tarefa criada pelo teste' }).isVisible(), 'toggle task done');
  // CSV export
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  check(csv.includes('Título;Descrição;Projeto') && csv.includes('Tarefa criada pelo teste'), 'CSV export');

  // projects CRUD
  await page.goto(BASE + '/#/projects'); await page.click('#newProj');
  await page.fill('#pn', 'Projeto QA'); await page.click('#psave');
  check(await page.isVisible('text=Projeto QA'), 'project created');
  const card = page.locator('.proj-card', { hasText: 'Projeto QA' });
  await card.locator('[data-edit]').click(); await page.fill('#pn', 'Projeto QA 2'); await page.click('#psave');
  check(await page.isVisible('text=Projeto QA 2'), 'project edited');
  await page.locator('.proj-card', { hasText: 'Projeto QA 2' }).locator('[data-del]').click(); await page.click('[data-ok]');
  check(!(await page.isVisible('text=Projeto QA 2')), 'project deleted');

  // team invite
  await page.goto(BASE + '/#/team'); await page.fill('#iemail', 'novo@exemplo.com'); await page.click('#inv button[type=submit]');
  check(await page.isVisible('text=novo@exemplo.com'), 'invite pending shown');
  await page.fill('#iemail', 'qa@exemplo.com'); await page.selectOption('#irole', 'viewer'); await page.click('#inv button[type=submit]');
  check(await page.isVisible('td >> text=Teste QA'), 'existing user added as member');

  // notifications
  await page.goto(BASE + '/#/notifications');
  check((await page.locator('.notif').count()) > 0, 'deadline notifications generated');
  await shot(page, '04-notifications');

  // admin
  await page.goto(BASE + '/#/admin'); await page.click('[data-adtab=customers]'); await page.waitForSelector('[data-urole]');
  check((await page.locator('tbody tr').count()) >= 5, 'admin lists users');
  await page.locator('tr', { hasText: 'qa@exemplo.com' }).locator('[data-active]').click();
  check(await page.locator('tr', { hasText: 'qa@exemplo.com' }).locator('text=Bloqueado').isVisible(), 'admin blocks user');
  await page.locator('tr', { hasText: 'qa@exemplo.com' }).locator('[data-active]').click();

  // dark theme
  await page.goto(BASE + '/#/settings'); await page.click('[data-tab=appearance]'); await page.click('[data-theme-opt=dark]');
  check((await page.getAttribute('html', 'data-theme')) === 'dark', 'dark theme applied');
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('.kpis'); await shot(page, '05-dashboard-dark');
  await page.goto(BASE + '/#/tasks'); await page.waitForSelector('.task-row'); await shot(page, '06-tasks-dark');
  await page.click('#logoutBtn');

  // viewer permission: qa is viewer in Novo site? -> qa was added as viewer to first team project
  await page.fill('#email', 'qa@exemplo.com'); await page.fill('#pass', 'novasenha'); await page.click('button[type=submit]');
  await page.goto(BASE + '/#/tasks'); await page.waitForSelector('.task-row');
  check((await page.locator('.task-check[disabled]').count()) > 0, 'viewer cannot complete tasks (read-only)');
});

await run('mobile', { width: 390, height: 844 }, async (page) => {
  await page.goto(BASE + '/#/login');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await shot(page, '07-mobile-login');
  await page.click('[data-demo="ana@taskone.app"]'); await page.waitForSelector('.kpis');
  check(await page.isVisible('.bottomnav'), 'mobile bottom nav visible');
  check(!(await page.isVisible('.sidebar')), 'sidebar hidden on mobile');
  await shot(page, '08-mobile-dashboard');
  await page.click('.bottomnav >> text=Tarefas'); await page.waitForSelector('.task-row');
  await shot(page, '09-mobile-tasks');
  await page.click('#fab'); await page.waitForSelector('.modal');
  await shot(page, '10-mobile-new-task');
  check(await page.isVisible('#tt'), 'FAB opens new task sheet');
});

await browser.close();
if (errors.length) { console.error('Browser errors:\n' + errors.join('\n')); process.exit(1); }
console.log(`\n${passed} checks passed`);
