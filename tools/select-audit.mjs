import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise((r) => setTimeout(r, 7000));
const lay = () => page.evaluate(() => { const l = (window.__copy || []).slice(-1)[0]; return l?.layout ? { size: l.size, box: l.layout.box, runs: l.layout.runs.map((r) => ({ text: r.text, from: r.from, to: r.to, y: r.y, cells: r.cells })), lh: l.layout.lineHeight, rtl: l.layout.rtl } : null; });
const toPage = (dx, dy) => page.evaluate(async ({ dx, dy }) => {
  const wrap = document.querySelector('.stage'); const canvas = document.querySelector('.stage-canvas');
  const mod = await import('/src/domain/rules/stage-transform.ts');
  const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size: { w: 1080, h: 1920 }, zoom: 1, panX: 0, panY: 0 });
  const r = canvas.getBoundingClientRect();
  return { x: r.left + tr.left + dx * tr.scale, y: r.top + tr.top + dy * tr.scale };
}, { dx, dy });
const sel = () => page.evaluate(() => { const el = document.querySelector('.text-input'); return el ? { s: el.selectionStart, e: el.selectionEnd } : null; });
// select the whole first line by dragging from its start to its end
const l = await lay();
const run = l.runs[0];
const firstX = l.rtl ? l.box.right - (run.cells[0] ?? 0) : l.box.left + (run.cells[0] ?? 0);
const lastX = l.rtl ? l.box.right - (run.cells[run.text.length] ?? run.cells[run.cells.length - 1]) : l.box.left + (run.cells[run.text.length] ?? 0);
const a = await toPage(firstX, run.y + l.lh / 2);
const b = await toPage(lastX, run.y + l.lh / 2);
const client = await page.createCDPSession();
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 10, y: a.y }] }); await new Promise((r) => setTimeout(r, 60)); }
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise((r) => setTimeout(r, 500));
const s1 = await sel();
const el = await page.$('.stage'); await el.screenshot({ path: '/downloads/prod-select-line1.png' });
// and across two lines
const l2 = await lay();
const r0 = l2.runs[0]; const r1 = l2.runs[1] ?? r0;
const startX = l2.rtl ? l2.box.right - (r0.cells[2] ?? 0) : l2.box.left + (r0.cells[2] ?? 0);
const endX = l2.rtl ? l2.box.right - (r1.cells[Math.max(1, r1.text.length - 2)] ?? 0) : l2.box.left + (r1.cells[Math.max(1, r1.text.length - 2)] ?? 0);
const c = await toPage(startX, r0.y + l2.lh / 2);
const d = await toPage(endX, r1.y + l2.lh / 2);
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + ((d.x - c.x) * i) / 10, y: c.y + ((d.y - c.y) * i) / 10 }] }); await new Promise((r) => setTimeout(r, 60)); }
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise((r) => setTimeout(r, 500));
const s2 = await sel();
const el2 = await page.$('.stage'); await el2.screenshot({ path: '/downloads/prod-select-two-lines.png' });
console.log('LINE1', JSON.stringify({ run: run.text, expected: [run.from, run.to], got: s1, chars: s1 ? Math.abs(s1.e - s1.s) : 0 }));
console.log('TWO-LINES', JSON.stringify({ expected: [r0.from + 2, r1.from + Math.max(1, r1.text.length - 2)], got: s2, chars: s2 ? Math.abs(s2.e - s2.s) : 0 }));
await browser.close();
