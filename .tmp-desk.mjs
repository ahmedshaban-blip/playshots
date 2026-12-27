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

// zoom out with ctrl+wheel until the readout is near 14%
const readZoom = () => page.evaluate(() => document.querySelector('.zoom-readout')?.textContent ?? '');
for (let i = 0; i < 40; i += 1) {
  const z = parseFloat(await readZoom());
  if (z <= 15) break;
  await page.evaluate(() => {
    const c = document.querySelector('.stage-canvas');
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, bubbles: true, cancelable: true, clientX: r.left + r.width/2, clientY: r.top + r.height/2 }));
  });
  await new Promise(r=>setTimeout(r,60));
}
console.log('ZOOM', await readZoom());

const geo = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const wrap = document.querySelector('.stage'), canvas = document.querySelector('.stage-canvas');
  const r = canvas.getBoundingClientRect();
  // the stage transform, read from a known design point: the design's top-left
  // corner sits at (left, top) and one design px is `scale` css px
  const box = last.layout.box;
  return { cx: r.left + r.width/2, cy: r.top + r.height/2, box, copy: !!last };
});
const state = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const pill = document.querySelector('.sel-dot-hit[aria-label="column width"]');
  const marks = [...document.querySelectorAll('.sel-mark')];
  const frame = document.querySelector('.sel-frame');
  const zoom = document.querySelector('.zoom-readout')?.textContent;
  return {
    zoom,
    columnWidth: Math.round(last.column.width),
    share: Math.round(last.column.share * 1000) / 1000,
    drawnSize: Math.round(last.size),
    pill: !!pill,
    pillBox: pill ? (() => { const r = pill.getBoundingClientRect(); return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2), w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
    marks: marks.length,
    markBox: marks[0] ? (() => { const r = marks[0].getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top) }; })() : null,
    frame: frame ? (() => { const r = frame.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; })() : null,
  };
});
// tap the headline: the copy column's centre, in screen px
const tapPoint = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const canvas = document.querySelector('.stage-canvas');
  const r = canvas.getBoundingClientRect();
  const zoom = parseFloat(document.querySelector('.zoom-readout').textContent) / 100;
  const fit = Math.min((r.width - 56) / 1080, (r.height - 56) / 1920);
  const scale = fit * zoom;
  const b = last.layout.box;
  return {
    x: r.left + r.width/2 - (1080 * scale) / 2 + ((b.left + b.right) / 2) * scale,
    y: r.top + r.height/2 - (1920 * scale) / 2 + ((b.top + b.bottom) / 2) * scale,
    scale,
  };
});
console.log('TAP', JSON.stringify(tapPoint));
await page.mouse.click(tapPoint.x, tapPoint.y);
await new Promise(r=>setTimeout(r,800));
console.log('SELECTED', JSON.stringify(await state()));

// drag the width handle outward: 48 css px, which at this zoom is a lot of design px
const s0 = await state();
const pill = s0.pillBox;
console.log('PILL', JSON.stringify(pill));
const frames = [];
if (pill) {
  await page.mouse.move(pill.x, pill.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(pill.x - i * 6, pill.y);
    await new Promise(r=>setTimeout(r,90));
    const st = await state();
    frames.push({ x: st.pillBox && st.pillBox.x, col: st.columnWidth, size: st.drawnSize });
    await page.screenshot({ path: `/downloads/deskf-${i}.png` });
  }
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,400));
}
console.log('FRAMES', JSON.stringify(frames));
console.log('AFTER_PILL_DRAG', JSON.stringify(await state()));
await page.screenshot({ path: '/downloads/desk-zoom.png' });
await browser.close();
