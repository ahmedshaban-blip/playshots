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
const p = await page.evaluate(async () => {
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const log = window.__copy || [];
  const box = log.length ? log[log.length - 1].headline : null;
  const mod = await import('/src/domain/rules/stage-transform.ts');
  const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 };
  const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: 1, panX: 0, panY: 0 });
  const s = mod.boxToStage(box, tr);
  const r = canvas.getBoundingClientRect();
  return { x: r.left + (s.left + s.right) / 2, y: r.top + (s.top + s.bottom) / 2 };
});
await page.touchscreen.tap(p.x, p.y);
await new Promise((r) => setTimeout(r, 800));
const read = () => page.evaluate(async () => {
  const { measureInkHeight } = await import('/src/render/text-metrics.ts');
  const log = window.__copy || [];
  const last = log.length ? log[log.length - 1] : {};
  return {
    drawn: last.size ?? null,
    runs: (last.runs || []).length,
    ink: last.size ? Math.round(measureInkHeight((last.runs || []).join(' '), 'Cairo', 900, last.size) * 10) / 10 : null,
    px: document.querySelector('.tb-size')?.textContent ?? 'none',
    pt: document.querySelector('.tb-pt')?.textContent ?? 'none',
    caption: (last.runs || []).join(' ').slice(0, 40),
  };
});
const stageEl = await page.$('.stage');
console.log('before:', JSON.stringify(await read()));
await stageEl.screenshot({ path: '/downloads/size-before.png' });
for (let i = 1; i <= 3; i++) {
  const b = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === '+' || x.textContent.trim() === 'MAX');
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, max: btn.textContent.trim() === 'MAX' };
  });
  if (!b || b.max) { console.log('press+' + i + ': capped, no press'); continue; }
  await page.touchscreen.tap(b.x, b.y);
  await new Promise((r) => setTimeout(r, 700));
  console.log('press+' + i + ':', JSON.stringify(await read()));
}
await stageEl.screenshot({ path: '/downloads/size-after.png' });
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
