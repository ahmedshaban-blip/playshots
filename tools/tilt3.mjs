import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://localhost:4173/?v=${Date.now()}`, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
const input = await page.$('input[type=file]');
await input.uploadFile('/tmp/m-white.png');
await new Promise((r) => setTimeout(r, 3000));
for (const [tag, tilt] of [['left', -30], ['straight', 0], ['right', 30]]) {
  await page.evaluate(async (t) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('playshots', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = await new Promise((res, rej) => { const r = db.transaction('projects').objectStore('projects').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const rec of all) await new Promise((res, rej) => {
      const shots = (rec.shots || []).map((s) => ({ ...s, tilt: t }));
      const r = db.transaction('projects', 'readwrite').objectStore('projects').put({ ...rec, shots, updatedAt: Date.now() });
      r.onsuccess = () => res(); r.onerror = () => rej(r.error);
    });
  }, tilt);
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 3000));
  const dataUrl = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    return c.toDataURL('image/png');
  });
  const fs = await import('node:fs');
  fs.writeFileSync(`/tmp/tilt-${tag}.png`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('saved', tag);
}
await browser.close();
