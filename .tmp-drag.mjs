import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => { const t = m.text(); if (!t.includes('vite') && !t.includes('DevTools') && !t.includes('Canvas2D')) console.log('PAGE', t); });
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,5000));

const geo = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const wrap = document.querySelector('.stage'), canvas = document.querySelector('.stage-canvas');
  const cw = wrap.clientWidth, ch = wrap.clientHeight, fit = Math.min((cw-56)/1080,(ch-56)/1920);
  const r = canvas.getBoundingClientRect(), box = last.layout.box;
  return { x: r.left+cw/2-1080*fit/2+((box.left+box.right)/2)*fit, y: r.top+ch/2-1920*fit/2+((box.top+box.bottom)/2)*fit };
});
const state = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const pill = document.querySelector('.sel-pill-hit');
  const frame = document.querySelector('.sel-frame');
  return {
    columnWidth: last.column && Math.round(last.column.width),
    share: last.column && Math.round(last.column.share * 1000) / 1000,
    headlineRight: Math.round(last.layout.tight.right),
    pill: pill ? (() => { const r = pill.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2), w: Math.round(r.width) }; })() : null,
    frame: frame ? (() => { const r = frame.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; })() : null,
    mode: document.querySelector('.stage')?.getAttribute('data-mode'),
  };
});

const g = await geo();
await page.touchscreen.tap(g.x, g.y);
await new Promise(r=>setTimeout(r,800));
const before = await state();
console.log('BEFORE', JSON.stringify(before));

if (!before.pill) { console.log('NO PILL'); await browser.close(); process.exit(0); }

// a real drag: press on the handle, move 40px away from the column, release
await page.mouse.move(before.pill.x, before.pill.y);
await page.mouse.down();
for (let i = 1; i <= 8; i += 1) {
  const dir = Number(process.env.DIR || 1);
  await page.mouse.move(before.pill.x + dir * i * 5, before.pill.y);
  await new Promise(r=>setTimeout(r,40));
}
const during = await state();
await page.mouse.up();
await new Promise(r=>setTimeout(r,400));
const after = await state();
console.log('DURING', JSON.stringify(during));
console.log('AFTER', JSON.stringify(after));
await page.screenshot({ path: process.env.SHOT || '/downloads/drag-after.png' });
await browser.close();
