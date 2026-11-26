// Mobile app smoke test via Expo's web target (no Android emulator needed).
// Start: cd apps/mobile && EXPO_PUBLIC_API_URL=http://localhost:4000 npx expo start --web --port 8081
// Run:   node scripts/smoke-mobile.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.MOBILE_WEB_URL ?? 'http://localhost:8081';
const OUT = 'test-results/mobile';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const problems = [];
const results = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`[console] ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByText('Featured Properties').waitFor({ timeout: 60000 });
  await page.getByText('Login to view full details').first().waitFor();
  await page.getByText(/MahaRERA: P518/).first().waitFor();
  await shot('01-home');
  results.push('OK  home: featured cards locked, RERA shown');

  await page.getByRole('tab', { name: /Properties/ }).click();
  await page.getByText(/MahaRERA-registered/).waitFor();
  await page.getByRole('button', { name: 'Villa', exact: true }).click();
  await page.getByText(/^2 MahaRERA-registered properties/).waitFor(); // seed has 2 villas
  await shot('02-properties-villa');
  results.push('OK  properties: type filter (Villa) works');
  await page.getByRole('button', { name: 'All types', exact: true }).click();

  // Locked card -> login with redirect back to the property (fresh load: inactive tabs stay mounted underneath)
  await page.goto(BASE + '/properties', { waitUntil: 'networkidle' });
  await page.getByText(/MahaRERA-registered/).waitFor();
  await page.getByText('Login to view full details').filter({ visible: true }).first().click();
  await page.getByText('Welcome to Srinivasa').waitFor();
  const phone = '8' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  await page.getByLabel('Mobile Number (+91)').fill(phone);
  await page.getByRole('button', { name: 'Send OTP' }).click();
  const dev = page.getByText(/your code is \d{6}/);
  await dev.waitFor();
  const code = (await dev.textContent()).match(/\d{6}/)[0];
  await page.getByLabel('One-Time Password').fill(code);
  await page.getByLabel('Full Name').fill('Mobile Smoke Patron');
  await page.getByLabel('I accept the privacy policy').click();
  await page.getByLabel('Send me updates on WhatsApp').click();
  await shot('03-signup');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.getByText('Book a Private Site Visit').waitFor({ timeout: 30000 });
  results.push('OK  sign-up via phone OTP -> redirected to property dossier');

  await page.getByRole('button', { name: 'Add to shortlist' }).click();
  await page.getByRole('button', { name: 'Remove from shortlist' }).waitFor();
  await page.getByRole('button', { name: 'Schedule Private Site Visit' }).click();
  await page.getByText(/Private site visit requested/).waitFor();
  await page.getByRole('button', { name: 'Send Enquiry' }).click();
  await page.getByText(/Enquiry sent/).waitFor();
  await page.getByText('Open in Google Maps →').waitFor();
  await shot('04-detail');
  results.push('OK  detail: shortlist, site visit booked, enquiry sent, map link');

  // Navigate in-app: a full reload would drop the session on web (SecureStore is native-only).
  await page.goBack();
  await page.getByRole('tab', { name: /Shortlist/ }).click();
  await page.getByRole('button', { name: 'Remove from shortlist' }).filter({ visible: true }).first().waitFor();
  await shot('05-shortlist');
  results.push('OK  shortlist tab lists the saved property');

  await page.getByRole('tab', { name: /Portal/ }).click();
  await page.getByText('Welcome, Mobile Smoke Patron').waitFor();
  await page.getByText('PENDING').first().waitFor();
  await shot('06-portal');
  results.push('OK  portal: profile, pending visit, enquiry');
} catch (e) {
  problems.push(`[FAIL] ${page.url()} :: ${e.message.split('\n')[0]}`);
  await shot('FAILURE').catch(() => {});
} finally {
  await browser.close();
}

console.log(results.join('\n'));
if (problems.length) {
  console.log('\nPROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log(`\nAll mobile checks passed. Screenshots in ${OUT}/`);
