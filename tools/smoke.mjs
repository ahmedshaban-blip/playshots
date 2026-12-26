// Functional smoke test on the patched build: a drag must still move the phone,
// a wheel must still zoom, and the final state must be persisted by autosave.
import puppeteer from 'puppeteer-core';
const URL = process.env.APP || 'http://127.0.0.1:4173/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const client = await page.target().createCDPSession();
await page.goto(URL, { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 1200));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample|تجربة/i.test(x.textContent || ''));
  b?.click();
});
await new Promise((r) => setTimeout(r, 3500));
const g = await page.evaluate(() => {
  const r = document.querySelector('.stage').getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
const read = async () => page.evaluate(async () => {
  const db = await new Promise((res) => { const q = indexedDB.open('playshots', 1); q.onsuccess = () => res(q.result); });
  const all = await new Promise((res) => { const q = db.transaction('projects').objectStore('projects').getAll(); q.onsuccess = () => res(q.result); });
  const p = all[0];
  const c = document.querySelector('.stage-canvas');
  const px = c.getContext('2d').getImageData(Math.round(c.width / 2), Math.round(c.height / 2), 1, 1).data;
  return { ox: p.shots[0].offsetX, oy: p.shots[0].offsetY, zoom: document.querySelector('.zoom-readout')?.textContent, centerPixel: [...px], canvas: [c.width, c.height] };
});
const before = await read();
await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: g.x, y: g.y, button: 'left', clickCount: 1, buttons: 1 });
for (let i = 1; i <= 40; i++) {
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: g.x + i * 3, y: g.y + i * 2, button: 'left', buttons: 1 });
  await new Promise((r) => setTimeout(r, 16));
}
await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: g.x + 120, y: g.y + 80, button: 'left', buttons: 0 });
await new Promise((r) => setTimeout(r, 1600));
const afterDrag = await read();
for (let i = 0; i < 6; i++) { await client.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: g.x, y: g.y, deltaX: 0, deltaY: -120 }); await new Promise((r) => setTimeout(r, 40)); }
await new Promise((r) => setTimeout(r, 900));
const afterZoom = await read();
console.log(JSON.stringify({ before, afterDrag, afterZoom }, null, 1));
await browser.close();
