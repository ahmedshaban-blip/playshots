import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl6';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate(async () => {
  localStorage.clear();
  await new Promise((res) => { const r = indexedDB.deleteDatabase('playshots'); r.onsuccess = r.onerror = r.onblocked = () => res(null); });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/bleed.png');
await new Promise((r) => setTimeout(r, 1400));
// export through the sidebar
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => Array.from(document.querySelectorAll('.sidebar-foot .btn')).find((b) => (b.textContent || '').includes('صدّر'))?.click());
await new Promise((r) => setTimeout(r, 1500));
const files = fs.readdirSync(dl);
// wipe and re-import
await page.evaluate(async () => {
  await new Promise((res) => { const r = indexedDB.deleteDatabase('playshots'); r.onsuccess = r.onerror = r.onblocked = () => res(null); });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1000));
const before = await page.evaluate(() => document.querySelectorAll('.shot-card').length);
const importInput = await page.$('.sidebar-foot input[type=file]');
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
const handle = await page.$('.sidebar-foot input[type=file]');
await handle.uploadFile(dl + '/' + files[0]);
await new Promise((r) => setTimeout(r, 1800));
const after = await page.evaluate(() => document.querySelectorAll('.shot-card').length);
console.log(JSON.stringify({ files, before, after }));
await browser.close();
