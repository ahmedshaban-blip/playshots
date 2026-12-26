import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
await page.goto('https://playshots.vercel.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise((r) => setTimeout(r, 8000));
const tapHeadline = async () => {
  const p = await page.evaluate(() => {
    const wrap = document.querySelector('.stage'); const canvas = document.querySelector('.stage-canvas');
    const l = (window.__copy || []).slice(-1)[0]; const box = l?.headline; if (!box) return null;
    const W = 1080, H = 1920, pad = 28;
    const fit = Math.min((wrap.clientWidth - pad * 2) / W, (wrap.clientHeight - pad * 2) / H);
    const left = wrap.clientWidth / 2 - (W * fit) / 2; const top = wrap.clientHeight / 2 - (H * fit) / 2;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + left + ((box.left + box.right) / 2) * fit, y: r.top + top + ((box.top + box.bottom) / 2) * fit };
  });
  await page.touchscreen.tap(p.x, p.y); await new Promise((r) => setTimeout(r, 500));
};
const setCaption = async (text) => {
  await tapHeadline();
  await page.evaluate(() => { const el = document.querySelector('.text-input'); if (!el) return; el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type(text); await new Promise((r) => setTimeout(r, 800));
};
const press = async (label, n) => { for (let i = 0; i < n; i++) { const b = await page.evaluate((l) => { const bar = document.querySelector('.text-bar'); if (!bar) return null; const el = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === l); if (!el || el.disabled) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, label); if (!b) return; await page.touchscreen.tap(b.x, b.y); await new Promise((r) => setTimeout(r, 360)); } };
const measure = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0];
  const v = document.querySelector('.text-input')?.value ?? '';
  const rtl = /[\u0600-\u06FF]/.test(v);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${rtl ? 900 : 800} ${l.size}px "Cairo", system-ui, sans-serif`;
  const boxW = l.headline.right - l.headline.left;
  return { size: l.size, boxW: Math.round(boxW), boxL: Math.round(l.headline.left), boxR: Math.round(l.headline.right), runs: (l.runs || []).map((t) => ({ text: t, w: Math.round(ctx.measureText(t).width) })) };
});
await setCaption('All your news in one place without ads or clutter');
await press('+', 12);
console.log('EN3-MAX', JSON.stringify(await measure()));
await setCaption('أخبارك');
await press('+', 25);
console.log('AR1-MAX', JSON.stringify(await measure()));
await browser.close();
