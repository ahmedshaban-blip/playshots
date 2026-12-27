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
const readZoom = () => page.evaluate(() => document.querySelector('.zoom-readout')?.textContent ?? '');
for (let i = 0; i < 40; i += 1) {
  const z = parseFloat(await readZoom());
  if (z <= 16) break;
  await page.evaluate(() => {
    const c = document.querySelector('.stage-canvas');
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, bubbles: true, cancelable: true, clientX: r.left + r.width/2, clientY: r.top + r.height/2 }));
  });
  await new Promise(r=>setTimeout(r,60));
}
const state = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const pill = document.querySelector('.sel-dot-hit[aria-label="column width"]');
  const frame = document.querySelector('.sel-frame');
  const pr = pill ? pill.getBoundingClientRect() : null;
  const fr = frame ? frame.getBoundingClientRect() : null;
  return {
    zoom: document.querySelector('.zoom-readout')?.textContent,
    col: Math.round(last.column.width),
    size: Math.round(last.size),
    lines: last.layout.runs.length,
    ink: Math.round(last.layout.tight.right - last.layout.tight.left),
    pillX: pr ? Math.round(pr.left + pr.width / 2) : null,
    frame: fr ? { l: Math.round(fr.left), r: Math.round(fr.right) } : null,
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
  return { x: r.left + r.width/2 - (1080 * scale) / 2 + ((b.left + b.right) / 2) * scale, y: r.top + r.height/2 - (1920 * scale) / 2 + ((b.top + b.bottom) / 2) * scale };
});
await page.mouse.click(tapPoint.x, tapPoint.y);
await new Promise(r=>setTimeout(r,700));
console.log('SELECTED', JSON.stringify(await state()));

const drag = async (fromX, y, dir, steps, tag) => {
  await page.mouse.move(fromX, y);
  await page.mouse.down();
  const out = [];
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(fromX + dir * i * 8, y);
    await new Promise(r=>setTimeout(r,80));
    out.push(await state());
    await page.screenshot({ path: `/downloads/ref-${tag}-${i}.png` });
  }
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,300));
  return out;
};
const s0 = await state();
// inward first: the copy has to re-wrap
const inward = await drag(s0.pillX, 377, 1, 6, 'in');
console.log('INWARD', JSON.stringify(inward.map((f) => ({ col: f.col, size: f.size, lines: f.lines, pillX: f.pillX }))));
const mid = await state();
// then outward: it should re-flow back, size unchanged
const outward = await drag(mid.pillX, 377, -1, 8, 'out');
console.log('OUTWARD', JSON.stringify(outward.map((f) => ({ col: f.col, size: f.size, lines: f.lines, pillX: f.pillX }))));
console.log('END', JSON.stringify(await state()));
await page.screenshot({ path: '/downloads/ref-end.png' });
await browser.close();
