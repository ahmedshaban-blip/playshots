import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise((r) => setTimeout(r, 7000));
const tap = async () => {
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
const setCap = async (t) => {
  await tap();
  await page.evaluate(() => { const el = document.querySelector('.text-input'); if (!el) return; el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type(t);
  await new Promise((r) => setTimeout(r, 800));
};
const state = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0] || {};
  const bar = document.querySelector('.text-bar');
  return {
    size: l.size, maxFit: l.maxFit, floor: l.floor, needsWider: l.needsWider, cannotFit: l.cannotFit, widenTo: Math.round(l.widenTo ?? 0),
    pt: document.querySelector('.tb-pt')?.textContent ?? null,
    buttons: bar ? [...bar.querySelectorAll('button')].map((b) => b.textContent.trim()) : [],
    shorten: document.querySelector('.tb-shorten')?.textContent ?? null,
  };
});
await setCap('All your news in one place without ads or clutter');
console.log('LONG-EN', JSON.stringify(await state()));
const el = await page.$('.stage'); await el.screenshot({ path: '/downloads/prod-shorten.png' });
await setCap('أخبارك');
console.log('SHORT-AR', JSON.stringify(await state()));
await browser.close();
