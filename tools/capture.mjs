import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/dl' });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
await new Promise((r) => setTimeout(r, 1200));
// click the sample button
const clicked = await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /مثال|sample/i.test(b.textContent || ''));
  if (btn) { btn.click(); return btn.textContent; }
  return null;
});
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/app.png' });
console.log('clicked:', clicked);
console.log(logs.slice(0, 25).join('\n'));
fs.writeFileSync('/tmp/logs.txt', logs.join('\n'));
await browser.close();
