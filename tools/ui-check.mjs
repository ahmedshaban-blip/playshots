import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('جرّب بمثال'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/ui-shots.png' });
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('الإعدادات'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 700));
await page.screenshot({ path: '/tmp/ui-settings.png' });
console.log('ok');
await browser.close();
