import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const capture = process.argv[2];
const tag = process.argv[3];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 980 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await client.send('Network.enable');
await client.send('Network.setCacheDisabled', { cacheDisabled: true });
await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
const input = await page.$('input[type=file]');
await input.uploadFile(capture);
await new Promise((r) => setTimeout(r, 2500));

async function setTheme(patch) {
  await page.evaluate(async (p) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('playshots', 1);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    const all = await new Promise((res, rej) => {
      const r = db.transaction('projects').objectStore('projects').getAll();
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    for (const rec of all) {
      await new Promise((res, rej) => {
        const theme = { ...(rec.theme || {}), ...p };
        const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, theme, updatedAt: Date.now() });
        r.onsuccess = () => res(); r.onerror = () => rej(r.error);
      });
    }
  }, patch);
}

async function shot() {
  const dl = '/tmp/dl-chrome';
  fs.rmSync(dl, { recursive: true, force: true });
  fs.mkdirSync(dl, { recursive: true });
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 5000));
  const f = `${dl}/phone-1080x1920.png`;
  return fs.existsSync(f) ? fs.readFileSync(f) : null;
}

for (const chrome of ['on', 'off', 'auto']) {
  for (const inset of [0, 0.02]) {
    await setTheme({ chrome, screenInset: inset });
    await page.reload({ waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 2200));
    const buf = await shot();
    if (buf) { fs.writeFileSync(`/tmp/chrome-${tag}-${chrome}-${Math.round(inset * 100)}.png`, buf); console.log('saved', tag, chrome, inset, buf.length); }
    else console.log('MISSING', tag, chrome, inset);
  }
}
await browser.close();
