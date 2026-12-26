import puppeteer from 'puppeteer-core';
const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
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
const clicked = await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /النص|Text/.test(x.textContent || ''));
  b?.click();
  return Boolean(b);
});
await new Promise((r) => setTimeout(r, 1200));
// type into the caption box so the shot proves it edits the canvas
await page.evaluate(() => {
  const ta = document.querySelector('textarea.textarea');
  if (!ta) return;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  setter.call(ta, 'عنوان جديد من محرر النص');
  ta.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: '/downloads/text-pane.png' });
console.log(JSON.stringify({ clicked, hasTextarea: await page.evaluate(() => Boolean(document.querySelector('textarea.textarea'))) }));
await browser.close();
