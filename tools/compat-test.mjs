import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
const clickText = (needle) => page.evaluate((n) => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes(n));
  if (btn) { btn.click(); return btn.textContent.trim(); }
  return null;
}, needle);
console.log('settings:', await clickText('الإعدادات'));
await new Promise((r) => setTimeout(r, 700));
console.log('provider:', await clickText('OpenAI-compatible'));
await new Promise((r) => setTimeout(r, 600));
await page.evaluate(() => {
  const set = (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const inputs = Array.from(document.querySelectorAll('.modal input.input'));
  const base = inputs.find((i) => (i.placeholder || '').includes('openrouter'));
  const model = inputs.find((i) => (i.placeholder || '').includes('gemini-2.5'));
  if (base) set(base, 'https://openrouter.ai/api/v1');
  if (model) set(model, 'google/gemini-2.5-flash-image');
});
await new Promise((r) => setTimeout(r, 500));
console.log('test:', await clickText('اختبر الاتصال'));
await new Promise((r) => setTimeout(r, 7000));
console.log('RESULT:', await page.evaluate(() => document.querySelector('.conn-result')?.textContent || 'no result'));
await page.screenshot({ path: '/tmp/compat.png' });
await page.evaluate(() => document.querySelector('.modal')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
await new Promise((r) => setTimeout(r, 500));
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').includes('جرّب بمثال'));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 2500));
console.log('sparkle buttons:', await page.evaluate(() => document.querySelectorAll('.caption-row .btn').length));
await page.screenshot({ path: '/tmp/shots.png' });
await browser.close();
