import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate(async () => {
  localStorage.clear();
  await new Promise((res) => { const r = indexedDB.deleteDatabase('playshots'); r.onsuccess = r.onerror = r.onblocked = () => res(null); });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
// project A: upload one screenshot
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/bleed.png');
await new Promise((r) => setTimeout(r, 1500));
const countA = await page.evaluate(() => document.querySelectorAll('.shot-card').length);
// open sidebar, create a second project
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: '/tmp/sidebar.png' });
const listBefore = await page.evaluate(() => Array.from(document.querySelectorAll('.proj b')).map((b) => b.textContent));
await page.evaluate(() => Array.from(document.querySelectorAll('.sidebar-foot .btn')).find((b) => (b.textContent || '').includes('مشروع جديد'))?.click());
await new Promise((r) => setTimeout(r, 1200));
const countB = await page.evaluate(() => document.querySelectorAll('.shot-card').length);
// go back to the first project
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
const listAfter = await page.evaluate(() => Array.from(document.querySelectorAll('.proj b')).map((b) => b.textContent));
await page.evaluate(() => document.querySelectorAll('.proj')[1]?.click());
await new Promise((r) => setTimeout(r, 1500));
const countBack = await page.evaluate(() => document.querySelectorAll('.shot-card').length);
await page.screenshot({ path: '/tmp/projects-back.png' });
console.log(JSON.stringify({ countA, listBefore, countB, listAfter, countBack }));
await browser.close();
