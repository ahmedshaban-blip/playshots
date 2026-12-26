import puppeteer from 'puppeteer-core';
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
await input.uploadFile('/tmp/light.png');
await new Promise((r) => setTimeout(r, 2500));

async function theme(patch) {
  await page.evaluate(async (p) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('playshots', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const r = db.transaction('projects').objectStore('projects').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const rec of all) await new Promise((res, rej) => {
      const t = { ...(rec.theme || {}), ...p };
      const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, theme: t, updatedAt: Date.now() });
      r.onsuccess = () => res(); r.onerror = () => rej(r.error);
    });
  }, patch);
}
for (const [tag, inset] of [['gap0', 0], ['gap3', 0.03]]) {
  await theme({ chrome: 'on', screenInset: inset });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: `/tmp/geo-${tag}.png` });
  console.log('shot', tag);
}
// empty state: drop every shot from the stored project
await page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('playshots', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = await new Promise((res, rej) => { const r = db.transaction('projects').objectStore('projects').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  for (const rec of all) await new Promise((res, rej) => {
    const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, shots: [], updatedAt: Date.now() });
    r.onsuccess = () => res(); r.onerror = () => rej(r.error);
  });
});
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: '/tmp/geo-empty.png' });
const px = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const ctx = c.getContext('2d');
  const d = ctx.getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data;
  return [d[0], d[1], d[2], d[3]];
});
console.log('empty stage centre', px);
await browser.close();
