import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 3000));
const pt = await page.evaluate(async () => {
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
  return { x: r.left + (s.left + s.right) / 2, y: r.top + (s.top + s.bottom) / 2 };
});
console.log('target', JSON.stringify(pt));
await page.touchscreen.tap(pt.x, pt.y);
await new Promise((r) => setTimeout(r, 800));
console.log('bar?', await page.evaluate(() => !!document.querySelector('.text-bar')));
const state = async () => page.evaluate(() => ({
  size: document.querySelector('.tb-size')?.textContent ?? 'none',
  drawn: (() => { const l = window.__copy || []; return l.length ? l[l.length - 1].size : 'none'; })(),
  runs: (() => { const l = window.__copy || []; return l.length ? l[l.length - 1].runs.length : 'none'; })(),
  boxH: (() => { const l = window.__copy || []; if (!l.length) return 'none'; const b = l[l.length-1].headline; return b ? Math.round(b.bottom - b.top) : 'none'; })(),
  pt: document.querySelector('.tb-pt')?.textContent ?? 'none',
  hash: (() => { const c = document.querySelector('.stage-canvas'); const d = c.toDataURL(); let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d.charCodeAt(i)) | 0; return h; })(),
}));
console.log('before', JSON.stringify(await state()));
for (let i = 1; i <= 3; i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === '+'); b?.click(); });
  await new Promise((r) => setTimeout(r, 700));
  console.log('press+' + i, JSON.stringify(await state()));
}
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
