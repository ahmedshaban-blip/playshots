import puppeteer from 'puppeteer-core';
const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 3000));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 4000));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /^النص$|^Text$/.test((x.textContent || '').trim()));
  b?.click();
});
await new Promise((r) => setTimeout(r, 800));
const set = await page.evaluate(() => {
  const sel = document.querySelector('select.select');
  if (!sel) return 'no select';
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(sel, 'Tajawal');
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  return sel.value;
});
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /معاينة المتجر|Preview/.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/downloads/floor-state.png' });
const txt = await page.evaluate(() => document.body.innerText.match(/[^\n]*pt[^\n]*/g)?.slice(0, 6) ?? []);
console.log(JSON.stringify({ set, txt }));
await browser.close();
