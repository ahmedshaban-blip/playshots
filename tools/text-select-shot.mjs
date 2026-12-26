import puppeteer from 'puppeteer-core';
const OUT = process.env.OUT || '/downloads/text-selected.png';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 3000));
const point = await page.evaluate(async () => {
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const log = window.__copy || [];
  const box = log.length ? log[log.length - 1].headline : null;
  if (!wrap || !canvas || !box) return null;
  const mod = await import('/src/domain/rules/stage-transform.ts');
  const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 };
  const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: 1, panX: 0, panY: 0 });
  const s = mod.boxToStage(box, tr);
  const r = canvas.getBoundingClientRect();
  return { x: r.left + (s.left + s.right) / 2, y: r.top + (s.top + s.bottom) / 2, box };
});
console.log('target:', JSON.stringify(point));
if (point) { await page.mouse.click(point.x, point.y); }
await new Promise((r) => setTimeout(r, 1000));
const before = await page.evaluate(() => document.querySelector('.tb-size')?.textContent ?? 'none');
// press B and step the size up once, so the bar is proved to drive the render
const pressed = await page.evaluate(() => {
  const bar = document.querySelector('.text-bar');
  if (!bar) return false;
  const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === 'B');
  if (b) b.click();
  const plus = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === '+');
  if (plus) { plus.click(); plus.click(); }
  return true;
});
await new Promise((r) => setTimeout(r, 1400));
const after = await page.evaluate(() => document.querySelector('.tb-size')?.textContent ?? 'none');
console.log('toolbar:', pressed, 'size', before, '->', after);
await page.screenshot({ path: OUT, fullPage: false });
console.log('selected attr:', await page.evaluate(() => document.querySelector('.stage-overlay')?.getAttribute('data-toolbar')));
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
