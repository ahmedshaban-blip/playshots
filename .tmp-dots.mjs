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
  const dots = [...document.querySelectorAll('.sel-dot-hit')].map((d) => {
    const r = d.getBoundingClientRect();
    return { x: Math.round(r.left + r.width/2), y: Math.round(r.top + r.height/2), w: Math.round(r.width) };
  });
  return { col: Math.round(last.column.width), size: Math.round(last.size), dots, theme: null };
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
const s0 = await state();
console.log('SELECTED', JSON.stringify(s0));
// the four corners scale; the two mid dots set the width
const corner = s0.dots[0];
const side = s0.dots.find((d) => d.w === 32 && Math.abs(d.y - (s0.dots[0].y + s0.dots[2].y) / 2) < 12);
console.log('CORNER', JSON.stringify(corner), 'SIDE', JSON.stringify(side));
if (corner) {
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) { await page.mouse.move(corner.x - i * 5, corner.y - i * 3); await new Promise(r=>setTimeout(r,60)); }
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,300));
  console.log('AFTER_CORNER', JSON.stringify(await state()));
}
if (side) {
  const before = await state();
  await page.mouse.move(side.x, side.y);
  await page.mouse.down();
  for (let i = 1; i <= 6; i += 1) { await page.mouse.move(side.x + (side.x < 900 ? -i * 6 : i * 6), side.y); await new Promise(r=>setTimeout(r,60)); }
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,300));
  console.log('AFTER_SIDE', JSON.stringify(await state()), 'was', before.col);
}
await page.screenshot({ path: '/downloads/six-dots.png' });
await browser.close();
