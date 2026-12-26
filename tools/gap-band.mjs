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
await input.uploadFile('/tmp/shortband.png');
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

async function measure() {
  return page.evaluate(() => {
    const c = document.querySelector('canvas');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const counts = new Map();
    let glass = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      if (d[i] === 4 && d[i + 1] === 6 && d[i + 2] === 10) glass++;
      const k = `${d[i]},${d[i + 1]},${d[i + 2]}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
    // centre column, from the screen's middle downwards, to see the band run
    const col = [];
    const cx = Math.round(c.width / 2);
    for (let y = Math.round(c.height * 0.72); y < c.height - 2; y += 40) {
      const p = ctx.getImageData(cx, y, 1, 1).data;
      col.push(`${y}:${p[0]},${p[1]},${p[2]}`);
    }
    return { glassPixels: glass, top, col, w: c.width, h: c.height };
  });
}

for (const [tag, inset] of [['gap0', 0], ['gap3', 0.03]]) {
  await theme({ chrome: 'off', screenInset: inset });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: `/tmp/bandfix-${tag}.png` });
  console.log(tag, JSON.stringify(await measure()));
}
await browser.close();
