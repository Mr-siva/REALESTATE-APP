// Browser smoke test: renders every page against the running dev servers,
// runs the customer OTP sign-up flow and the admin login, and fails on console errors.
// Usage: node scripts/smoke-ui.mjs  (expects web on :5173 and API on :4000)
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.WEB_URL ?? 'http://localhost:5173';
const OUT = 'test-results/screens';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`[console] ${page.url()} :: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${page.url()} :: ${e.message}`));
page.on('response', (r) => {
  if (r.url().includes('/api/') && r.status() >= 500) problems.push(`[api ${r.status()}] ${r.url()}`);
});

const results = [];
async function visit(path, name, check) {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  if (check) await check();
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: name !== 'admin-assistant' });
  results.push(`OK  ${path}  ->  "${(await page.title()).slice(0, 40)}"  h1="${((await page.locator('h1').first().textContent().catch(() => '')) ?? '').trim().slice(0, 60)}"`);
}

async function otpLogin(fillTarget, extra) {
  await fillTarget();
  await page.getByRole('button', { name: /send otp/i }).click();
  const alert = page.getByText(/your code is/i);
  await alert.waitFor({ timeout: 10000 });
  const code = (await alert.textContent()).match(/\d{6}/)[0];
  await page.fill('#otp-code', code);
  if (extra) await extra();
  await page.getByRole('button', { name: /verify|create account/i }).click();
}

try {
  // ---- Public (anonymous)
  await visit('/', 'home', async () => {
    await page.getByTestId('property-card').first().waitFor();
    const cards = await page.getByTestId('property-card').count();
    const locked = await page.getByText('Login to view full details').count();
    const rera = await page.getByText(/MahaRERA: P518/).count();
    if (!cards || locked !== cards || rera < cards) throw new Error(`home cards=${cards} locked=${locked} rera=${rera}`);
  });
  await visit('/properties', 'properties-public', () => page.getByTestId('property-card').first().waitFor());
  await visit('/properties?type=VILLA', 'properties-villa', async () => {
    await page.getByTestId('property-card').first().waitFor();
    const txt = await page.locator('section[aria-live]').textContent();
    if (!/Villa/.test(txt)) throw new Error('villa filter returned no villa');
  });
  await visit('/careers', 'careers', () => page.getByText('Senior Principal Architect').waitFor());
  await page.getByText('Senior Principal Architect').click();
  await page.getByRole('heading', { name: 'Apply for this role' }).waitFor();
  await page.screenshot({ path: `${OUT}/job-detail.png`, fullPage: true });
  results.push(`OK  ${page.url().replace(BASE, '')}  job detail + application form`);
  await visit('/privacy', 'privacy');

  // ---- Customer sign-up via phone OTP
  const phone = '9' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  await visit('/login', 'login');
  await otpLogin(
    () => page.fill('#otp-target', phone),
    async () => {
      await page.fill('#su-name', 'Smoke Test Patron');
      await page.fill('#su-city', 'Mumbai');
      await page.getByLabel(/privacy policy/i).check();
      await page.getByLabel(/project updates/i).check();
    },
  );
  await page.waitForURL('**/portal');
  results.push(`OK  sign-up via phone OTP (${phone.slice(0, 2)}xxxxxxxx) -> /portal`);
  await visit('/properties', 'properties-full', async () => {
    await page.getByTestId('property-card').first().waitFor();
    if (await page.getByText('Login to view full details').count()) throw new Error('still locked after login');
    await page.getByRole('button', { name: 'Add to shortlist' }).first().click();
  });
  await page.getByRole('link', { name: /view dossier/i }).first().click();
  await page.getByRole('heading', { name: 'Book a Private Site Visit' }).waitFor();
  await page.getByRole('button', { name: /schedule private site visit/i }).click();
  await page.getByText(/private site visit requested/i).waitFor();
  await page.getByRole('button', { name: /send enquiry/i }).click();
  await page.getByText(/enquiry sent/i).waitFor();
  await page.screenshot({ path: `${OUT}/property-detail.png`, fullPage: true });
  results.push('OK  property detail: site visit booked + enquiry sent');
  await visit('/portal', 'portal', async () => {
    await page.getByText(/Welcome, Smoke Test Patron/).waitFor();
    await page.getByText('PENDING').first().waitFor();
  });
  // Customer must not get into admin
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  if (!page.url().includes('/admin/login')) throw new Error('customer reached admin portal');
  results.push('OK  customer blocked from /admin (redirected to /admin/login)');
  await page.getByRole('button', { name: 'Sign out' }).click();

  // ---- Admin
  await page.goto(BASE + '/admin/login', { waitUntil: 'networkidle' });
  await otpLogin(() => page.fill('#otp-target', 'admin@srinivasa.local'));
  await page.waitForURL(/\/admin$/);
  await visit('/admin', 'admin-dashboard', () => page.getByText('Daily Patron Logins').waitFor());
  await visit('/admin/properties', 'admin-properties', () => page.getByRole('table').waitFor());
  await page.getByRole('button', { name: /add new property/i }).click();
  await page.getByRole('dialog').waitFor();
  await page.screenshot({ path: `${OUT}/admin-property-form.png`, fullPage: true });
  await page.getByRole('button', { name: 'Close' }).click();
  await visit('/admin/users', 'admin-users', () => page.getByText(/Patrons Logged In/).waitFor());
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /export csv/i }).click()]);
  results.push(`OK  CSV download: ${dl.suggestedFilename()}`);
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /download pdf/i }).click()]);
  results.push(`OK  PDF download: ${dl2.suggestedFilename()}`);
  await visit('/admin/leads', 'admin-leads', () => page.getByText('Negotiation').first().waitFor());
  await visit('/admin/careers', 'admin-careers', () => page.getByText('Applications Inbox').waitFor());
  await visit('/admin/assistant', 'admin-assistant', async () => {
    await page.getByRole('button', { name: 'How many users logged in today?' }).click();
    await page.getByText(/logged in on/).waitFor();
    await page.getByRole('button', { name: 'Top 5 most viewed properties' }).click();
    await page.getByText(/Top 5 properties by views/).waitFor();
  });

  // Mobile viewport sanity check
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/', 'home-mobile');
} catch (e) {
  problems.push(`[FAIL] ${page.url()} :: ${e.message.split('\n')[0]}`);
  await page.screenshot({ path: `${OUT}/FAILURE.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
}

console.log(results.join('\n'));
if (problems.length) {
  console.log('\nPROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log(`\nAll checks passed. Screenshots in ${OUT}/`);
