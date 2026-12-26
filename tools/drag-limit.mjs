import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise((r) => setTimeout(r, 7000));
const lay = () => page.evaluate(() => { const l = (window.__copy || []).slice(-1)[0]; return l?.layout ? { size: l.size, maxFit: l.maxFit, floor: l.floor, minWidth: Math.round(l.layout.minWidth), column: Math.round(l.column.width), base: Math.round(l.column.baseWidth) } : null; });
const tapHeadline = async () => {
  const p = await page.evaluate(async () => {
    const wrap = document.querySelector('.stage'); const canvas = document.querySelector('.stage-canvas');
    const l = (window.__copy || []).slice(-1)[0]; const box = l.layout.box;
    const mod = await import('/src/domain/rules/stage-transform.ts');
    const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size: { w: 1080, h: 1920 }, zoom: 1, panX: 0, panY: 0 });
    const r = canvas.getBoundingClientRect();
    return { x: r.left + tr.left + ((box.left + box.right) / 2) * tr.scale, y: r.top + tr.top + ((box.top + box.bottom) / 2) * tr.scale };
  });
  await page.touchscreen.tap(p.x, p.y); await new Promise((r) => setTimeout(r, 500));
};
const drag = async (dxCss) => {
  const box = await page.evaluate(() => { const el = document.querySelector('.column-grab'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (!box) return { error: 'no handle' };
  const client = await page.createCDPSession();
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y }] });
  for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + (dxCss * i) / 10, y: box.y }] }); await new Promise((r) => setTimeout(r, 50)); }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((r) => setTimeout(r, 600));
  return { note: await page.evaluate(() => document.querySelector('.column-note')?.textContent ?? null), state: await lay() };
};
await tapHeadline();
console.log('start', JSON.stringify(await lay()));
console.log('grow', JSON.stringify(await drag(-160)));
const el = await page.$('.stage'); await el.screenshot({ path: '/downloads/prod-drag-grown.png' });
console.log('shrink-far', JSON.stringify(await drag(300)));
const el2 = await page.$('.stage'); await el2.screenshot({ path: '/downloads/prod-drag-min.png' });
await browser.close();
