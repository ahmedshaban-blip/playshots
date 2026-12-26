import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const dl = '/tmp/dl5';
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
const client = await page.target().createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle2' });
await page.evaluate(async () => {
  localStorage.clear();
  await new Promise((res) => {
    const r = indexedDB.deleteDatabase('playshots');
    r.onsuccess = r.onerror = r.onblocked = () => res(null);
  });
});
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
await page.evaluate((iconData) => {
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ appName: 'Nabd Reader', tagline: 'أخبار بدون ضجيج', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /جرّب بمثال|sample/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 2800));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 5000));
console.log(fs.readdirSync(dl));
await browser.close();
