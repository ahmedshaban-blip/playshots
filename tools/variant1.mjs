import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [tag, target] = process.argv.slice(2);
const icon = 'data:image/png;base64,' + fs.readFileSync('/tmp/demo-icon.png').toString('base64');
const dl = `/tmp/dl5-${tag}`;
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
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ ...s, appName: 'Quvlox Reader', tagline: 'قراءة أسرع، إشعارات أقل', icon: iconData }));
}, icon);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('جرّب بمثال'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 4000));
const res = await page.evaluate(async ([f, iconData]) => {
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
  for (const rec of all) {
    const shots = (rec.shots || []).map((s) => ({ ...s, phoneScale: f }));
    await new Promise((res, rej) => {
      const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, shots, icon: iconData, updatedAt: Date.now() });
      r.onsuccess = () => res();
      r.onerror = () => rej(r.error);
    });
  }
  return all.length;
}, [Number(target), icon]);
console.log('patched records', res);
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 3500));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').includes('نزّل الصورة دي'));
  b?.click();
});
await new Promise((r) => setTimeout(r, 8000));
const f = `${dl}/phone-1080x1920.png`;
if (fs.existsSync(f)) {
  fs.copyFileSync(f, `/tmp/var-${tag}.png`);
  console.log('saved', tag);
} else console.log('missing', fs.readdirSync(dl));
await browser.close();
