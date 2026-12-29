import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://127.0.0.1:5174/';
const DIR = Number(process.env.DIR || 1);
const TAG = process.env.TAG || 'fix';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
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
  const pr = pill ? pill.getBoundingClientRect() : null;
  return {
    columnWidth: Math.round(last.column.width),
    share: Math.round(last.column.share * 1000) / 1000,
    drawnSize: Math.round(last.size),
    lines: last.layout.runs.length,
    inkWidth: Math.round(last.layout.tight.right - last.layout.tight.left),
    pillX: pr ? Math.round(pr.left + pr.width / 2) : null,
    pillY: pr ? Math.round(pr.top + pr.height / 2) : null,
    frame: frame ? (() => { const r = frame.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; })() : null,
  };
});
const g = await geo();
await page.touchscreen.tap(g.x, g.y);
await new Promise(r=>setTimeout(r,800));
const before = await state();
console.log('BEFORE', JSON.stringify(before));
if (!before.pillX) { console.log('NO HANDLE'); await browser.close(); process.exit(0); }
await page.mouse.move(before.pillX, before.pillY);
await page.mouse.down();
const frames = [];
for (let i = 1; i <= 8; i += 1) {
  await page.mouse.move(before.pillX + DIR * i * 6, before.pillY);
  await new Promise(r=>setTimeout(r,90));
  const s = await state();
  frames.push(s);
  await page.screenshot({ path: `/downloads/dragf-${TAG}-${i}.png` });
}
await page.mouse.up();
await new Promise(r=>setTimeout(r,400));
const after = await state();
console.log('FRAMES', JSON.stringify(frames.map((f) => ({ pillX: f.pillX, col: f.columnWidth, size: f.drawnSize, ink: f.inkWidth, lines: f.lines }))));
console.log('AFTER', JSON.stringify(after));
await page.screenshot({ path: `/downloads/drag-after-${TAG}.png` });
await browser.close();
