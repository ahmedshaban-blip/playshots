import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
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
const doubleTap = (x, y) => page.evaluate(async (px, py) => {
  const el = document.querySelector('.stage-canvas');
  const fire = (t) => el.dispatchEvent(new PointerEvent(t, { clientX: px, clientY: py, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fire('pointerdown'); fire('pointerup'); await wait(70);
  fire('pointerdown'); await wait(30); fire('pointerup');
}, x, y);
for (let i = 0; i < 5; i += 1) {
  const g = await geo();
  await doubleTap(g.x, g.y);
  await new Promise(r=>setTimeout(r,700));
  if (await page.evaluate(() => !!document.querySelector('.text-edit'))) break;
}
const sel = await page.evaluate(() => {
  const el = document.querySelector('.text-edit');
  if (!el) return 'no field';
  const node = el.children[0].firstChild;
  const range = document.createRange();
  range.setStart(node, 0);
  range.setEnd(node, Math.min(node.length, 3));
  const s = window.getSelection();
  s.removeAllRanges();
  s.addRange(range);
  return range.toString();
});
await new Promise(r=>setTimeout(r,900));
console.log('SELECTED', JSON.stringify(sel));
console.log('DOCK', JSON.stringify(await page.evaluate(() => {
  const d = document.querySelector('.dock');
  return d ? { note: d.querySelector('.dock-note')?.textContent ?? null, size: d.querySelector('.dock-size')?.textContent ?? null } : null;
})));
// the accent dot, then bold
await page.evaluate(() => { const b=[...document.querySelectorAll('.dock-dot')][2]; b && b.click(); });
await new Promise(r=>setTimeout(r,700));
await page.evaluate(() => { const b=[...document.querySelectorAll('.dock-btn')].find((x)=>x.textContent.trim()==='B'); b && b.click(); });
await new Promise(r=>setTimeout(r,900));
console.log('PIECES', JSON.stringify(await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  return last.layout.runs.map((r) => ({ text: r.text, pieces: (r.pieces||[]).map((p) => ({ t: p.text, tone: p.tone ?? null, w: p.weight, x: Math.round(p.x) })) }));
})));
await page.screenshot({ path: '/downloads/piece-paint.png' });
// close the field so the canvas paints the styled line, then read the pixels
await page.evaluate(() => document.querySelector('.stage-canvas').dispatchEvent(new PointerEvent('pointerdown', { clientX: 5, clientY: 5, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true })));
await new Promise(r=>setTimeout(r,900));
await page.screenshot({ path: '/downloads/piece-painted.png' });
await browser.close();
