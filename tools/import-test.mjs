import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl7';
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
await new Promise((r) => setTimeout(r, 1000));
// screenshot + copy
const shotInput = await page.$('.dropzone input[type=file]');
await shotInput.uploadFile('/tmp/bleed.png');
await new Promise((r) => setTimeout(r, 1400));
await page.evaluate(() => {
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const setText = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const caption = document.querySelector('.shot-card .input');
  if (caption) setValue(caption, 'كل أخبارك في مكان واحد');
  const pills = document.querySelector('.pills-input');
  if (pills) setText(pills, 'حفظ تلقائي\nوضع ليلي\nبدون إعلانات');
});
// icon + name through settings
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => /الإعدادات|Settings/.test(b.textContent || ''))?.click());
await new Promise((r) => setTimeout(r, 500));
const iconInput = await page.$('.brand-row input[type=file]');
await iconInput.uploadFile('/tmp/demo-icon.png');
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => {
  const setValue = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const fields = Array.from(document.querySelectorAll('.modal-body .row2 .input'));
  if (fields[0]) setValue(fields[0], 'Nabd Reader');
  if (fields[1]) setValue(fields[1], 'أخبار بدون ضجيج');
});
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => document.querySelector('.modal-head .btn')?.click());
// preset
await page.evaluate(() => Array.from(document.querySelectorAll('.tab')).find((x) => (x.textContent || '').includes('الستايل'))?.click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => Array.from(document.querySelectorAll('.preset'))[1]?.click());
await new Promise((r) => setTimeout(r, 900));
// export
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => Array.from(document.querySelectorAll('.sidebar-foot .btn')).find((b) => (b.textContent || '').includes('صدّر'))?.click());
await new Promise((r) => setTimeout(r, 1600));
const file = fs.readdirSync(dl)[0];
const size = fs.statSync(dl + '/' + file).size;
// wipe everything and import
await page.evaluate(async () => {
  localStorage.clear();
  await new Promise((res) => { const r = indexedDB.deleteDatabase('playshots'); r.onsuccess = r.onerror = r.onblocked = () => res(null); });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1100));
await page.evaluate(() => Array.from(document.querySelectorAll('.topbar .btn')).find((b) => (b.getAttribute('aria-label') || '') === 'projects')?.click());
await new Promise((r) => setTimeout(r, 400));
const handle = await page.$('.sidebar-foot input[type=file]');
await handle.uploadFile(dl + '/' + file);
await new Promise((r) => setTimeout(r, 2200));
const back = await page.evaluate(() => {
  const settings = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  const theme = JSON.parse(localStorage.getItem('playshots.theme.v1') || '{}');
  return {
    shots: document.querySelectorAll('.shot-card').length,
    caption: document.querySelector('.shot-card .input')?.value ?? '',
    pills: document.querySelector('.pills-input')?.value ?? '',
    iconLen: (settings.icon || '').length,
    appName: settings.appName,
    tagline: settings.tagline,
    paletteSource: theme.paletteSource,
    accent: theme.accent,
  };
});
console.log(JSON.stringify({ file, size, back }));
await browser.close();
