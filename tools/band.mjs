import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl-band';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Network.enable');
await client.send('Network.setCacheDisabled', { cacheDisabled: true });
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
await page.evaluate((iconData) => {
  const s = JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}');
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...s, appName: 'Quvlox Reader', tagline: 'أخبارك في مكان واحد', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/band.png');
await new Promise((r) => setTimeout(r, 2500));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 6000));
const f = `${dl}/phone-1080x1920.png`;
if (fs.existsSync(f)) { fs.copyFileSync(f, '/tmp/band-out.png'); console.log('saved'); }
else console.log('missing', fs.readdirSync(dl));
await browser.close();
