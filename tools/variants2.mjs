import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const dl = '/tmp/dl4';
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
await new Promise((r) => setTimeout(r, 4000));

async function patchScale(target) {
  return page.evaluate(async (f) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('playshots', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const all = await new Promise((res, rej) => {
      const r = db.transaction('projects').objectStore('projects').getAll();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const out = [];
    for (const rec of all) {
      const shots = (rec.shots || []).map((s) => ({ ...s, phoneScale: f }));
      await new Promise((res, rej) => {
        const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, shots, updatedAt: Date.now() });
        r.onsuccess = () => res();
        r.onerror = () => rej(r.error);
      });
      out.push({ id: rec.id, shots: shots.length, scale: shots[0]?.phoneScale });
    }
    return out;
  }, target);
}

async function grab(tag) {
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
    b?.click();
  });
  await new Promise((r) => setTimeout(r, 7000));
  const f = `${dl}/phone-1080x1920.png`;
  if (fs.existsSync(f)) {
    fs.copyFileSync(f, `/tmp/var-${tag}.png`);
    fs.rmSync(f);
    console.log('saved', tag);
  } else {
    console.log('missing', tag, fs.readdirSync(dl));
  }
}

console.log('records', JSON.stringify(await patchScale(1)));
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 3500));
await grab('default');

console.log('records', JSON.stringify(await patchScale(0.8333)));
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 3500));
await grab('w45');

console.log('records', JSON.stringify(await patchScale(1.1111)));
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 3500));
await grab('w60');
await page.screenshot({ path: '/tmp/variants-ui.png' });
await browser.close();
