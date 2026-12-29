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
  return { x: r.left+cw/2-1080*fit/2+((box.left+box.right)/2)*fit, y: r.top+ch/2-1920*fit/2+((box.top+box.bottom)/2)*fit, runs: last.runs, layoutRuns: last.layout.runs.map(r2 => ({ text: r2.text, width: Math.round(r2.width), weight: r2.weight })) };
});
const doubleTap = (x, y) => page.evaluate(async (px, py) => {
  const el = document.querySelector('.stage-canvas');
  const fire = (t) => el.dispatchEvent(new PointerEvent(t, { clientX: px, clientY: py, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fire('pointerdown'); fire('pointerup'); await wait(70);
  fire('pointerdown'); await wait(30); fire('pointerup');
}, x, y);

let g = await geo();
console.log('BEFORE', JSON.stringify(g.layoutRuns));
for (let i = 0; i < 5; i += 1) {
  g = await geo();
  await doubleTap(g.x, g.y);
  await new Promise(r=>setTimeout(r,700));
  if (await page.evaluate(() => !!document.querySelector('.text-edit'))) break;
}

// select the first two words of the first drawn line, in the field
const sel = await page.evaluate(() => {
  const el = document.querySelector('.text-edit');
  if (!el) return 'no field';
  const line = el.children[0];
  const node = line.firstChild;
  const range = document.createRange();
  range.setStart(node, 0);
  range.setEnd(node, Math.min(node.length, 6));
  const s = window.getSelection();
  s.removeAllRanges();
  s.addRange(range);
  return range.toString();
});
await new Promise(r=>setTimeout(r,500));
console.log('SELECTED', JSON.stringify(sel));
const dock = () => page.evaluate(() => {
  const d = document.querySelector('.dock');
  if (!d) return null;
  return {
    note: d.querySelector('.dock-note')?.textContent ?? null,
    size: d.querySelector('.dock-size')?.textContent ?? null,
    bold: !!d.querySelector('.dock-btn.on'),
    dots: [...d.querySelectorAll('.dock-dot')].map((x) => x.className),
  };
});
console.log('DOCK', JSON.stringify(await dock()));
await page.screenshot({ path: '/downloads/run-selected.png' });

// colour the piece with the primary dot, then make it bold
await page.evaluate(() => { const b=[...document.querySelectorAll('.dock-dot')].find((x)=>x.title && x.title.length); b && b.click(); });
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => { const b=[...document.querySelectorAll('.dock-btn')].find((x)=>x.textContent.trim()==='B'); b && b.click(); });
await new Promise(r=>setTimeout(r,900));
const after = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  return { runs: last.runs, layoutRuns: last.layout.runs.map(r2 => ({ text: r2.text, width: Math.round(r2.width), weight: r2.weight })) };
});
console.log('AFTER', JSON.stringify(after));
await page.screenshot({ path: '/downloads/run-styled.png' });

// collapse the selection: the dock goes back to the whole block
await page.evaluate(() => { const s = window.getSelection(); s.collapseToEnd(); });
await new Promise(r=>setTimeout(r,500));
console.log('DOCK_BLOCK', JSON.stringify(await dock()));
await browser.close();
