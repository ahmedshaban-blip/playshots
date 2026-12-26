import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /مثال/.test(b.textContent || ''));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 3000));
await page.evaluate(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => /كل المقاسات/.test(b.textContent || ''));
  btn?.click();
});
await new Promise((r) => setTimeout(r, 9000));
console.log(fs.readdirSync(dl));
await browser.close();
