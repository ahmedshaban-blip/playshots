import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const dl = '/tmp/dl2';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate((iconData) => {
  const s = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...s, appName: 'Quvlox Reader', tagline: 'أخبارك في مكان واحد', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('جرّب بمثال'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: '/tmp/showcase-ui.png' });
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 6000));
console.log(fs.readdirSync(dl));
await browser.close();
