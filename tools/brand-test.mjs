import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl4';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
await page.evaluate((iconData) => {
  const s = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...s, appName: 'Nabd Reader', tagline: 'أخبار بدون ضجيج', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 900));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /جرّب بمثال|sample/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3000));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 5000));
console.log(fs.readdirSync(dl));
await browser.close();
