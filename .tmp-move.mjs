import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,5000));
const state = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const frame = document.querySelector('.sel-frame');
  const fr = frame ? frame.getBoundingClientRect() : null;
  return {
    box: { l: Math.round(last.layout.box.left), t: Math.round(last.layout.box.top), r: Math.round(last.layout.box.right) },
    brand: { l: Math.round(last.brand.left), t: Math.round(last.brand.top) },
    frame: fr ? { l: Math.round(fr.left), t: Math.round(fr.top) } : null,
    mode: document.querySelector('.stage')?.getAttribute('data-mode'),
    field: !!document.querySelector('.text-edit'),
  };
});
const tapPoint = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const canvas = document.querySelector('.stage-canvas');
  const r = canvas.getBoundingClientRect();
  const zoom = parseFloat(document.querySelector('.zoom-readout').textContent) / 100;
  const fit = Math.min((r.width - 56) / 1080, (r.height - 56) / 1920);
  const scale = fit * zoom;
  const b = last.layout.box;
  return { x: r.left + r.width/2 - (1080 * scale) / 2 + ((b.left + b.right) / 2) * scale, y: r.top + r.height/2 - (1920 * scale) / 2 + ((b.top + b.bottom) / 2) * scale, scale };
});
console.log('BEFORE', JSON.stringify(await state()));
// one tap selects; a drag then moves the block
await page.mouse.click(tapPoint.x, tapPoint.y);
await new Promise(r=>setTimeout(r,500));
console.log('AFTER_TAP', JSON.stringify(await state()));
await page.mouse.move(tapPoint.x, tapPoint.y);
await page.mouse.down();
for (let i = 1; i <= 8; i += 1) { await page.mouse.move(tapPoint.x + i * 5, tapPoint.y + i * 3); await new Promise(r=>setTimeout(r,50)); }
await page.mouse.up();
await new Promise(r=>setTimeout(r,400));
console.log('AFTER_DRAG', JSON.stringify(await state()));
await page.screenshot({ path: '/downloads/move-after.png' });
// a double tap still opens the field, and the block must not move on that tap
await page.mouse.click(tapPoint.x + 40, tapPoint.y + 24);
await new Promise(r=>setTimeout(r,120));
await page.mouse.click(tapPoint.x + 40, tapPoint.y + 24);
await new Promise(r=>setTimeout(r,800));
console.log('AFTER_DOUBLETAP', JSON.stringify(await state()));
await browser.close();
