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

const tapText = async () => {
  const p = await page.evaluate(async () => {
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
  if (!p) throw new Error('no headline box');
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 700));
};
await tapText();

const read = () => page.evaluate(async () => {
  const { measureInkHeight } = await import('/src/render/text-metrics.ts');
  const log = window.__copy || [];
  const last = log.length ? log[log.length - 1] : {};
  const c = document.querySelector('.stage-canvas');
  const d = c.toDataURL();
  let h = 0;
  for (let i = 0; i < d.length; i += 97) h = (h * 31 + d.charCodeAt(i)) | 0;
  const bar = document.querySelector('.text-bar');
  return {
    drawn: last.size ?? null,
    base: last.base ?? null,
    runs: (last.runs || []).length,
    ink: last.size ? Math.round(measureInkHeight((last.runs || []).join(' '), 'Cairo', 900, last.size) * 10) / 10 : null,
    px: document.querySelector('.tb-size')?.textContent ?? 'none',
    pt: document.querySelector('.tb-pt')?.textContent ?? 'none',
    cap: document.querySelector('.tb-max') ? 'MAX' : null,
    plus: bar ? (() => { const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === '+'); return b ? (b.disabled ? 'disabled' : 'enabled') : 'replaced by MAX'; })() : 'no bar',
    focus: document.activeElement?.className ?? '',
    hash: h,
  };
});

console.log('== selected, focus is:', JSON.stringify(await read()));
const stageEl = await page.$('.stage');
await stageEl.screenshot({ path: '/downloads/text-edit-before.png' });

// 1. inline typing: a short caption, typed into the field over the text
const field = await page.$('.text-input');
console.log('field present:', !!field, 'focused:', await page.evaluate(() => document.activeElement?.className));
await page.evaluate(() => { const el = document.querySelector('.text-input'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
await page.keyboard.type('RSS Reader');
await new Promise((r) => setTimeout(r, 900));
console.log('== after typing:', JSON.stringify(await read()));
await stageEl.screenshot({ path: '/downloads/text-edit-typed.png' });

// 2. three presses of +
for (let i = 1; i <= 3; i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === '+'); if (b && !b.disabled) b.click(); });
  await new Promise((r) => setTimeout(r, 700));
  console.log('== press+' + i + ':', JSON.stringify(await read()));
}
await stageEl.screenshot({ path: '/downloads/text-edit-bigger.png' });

// 3. the long caption: press until the column caps it
await page.evaluate(() => { const el = document.querySelector('.text-input'); el.focus(); });
await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
await page.keyboard.type('اقرأ كل خلاصات RSS في مكان واحد من غير إعلانات ولا فوضى');
await new Promise((r) => setTimeout(r, 900));
for (let i = 1; i <= 4; i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === '+'); if (b && !b.disabled) b.click(); });
  await new Promise((r) => setTimeout(r, 700));
  console.log('== long press+' + i + ':', JSON.stringify(await read()));
}
await stageEl.screenshot({ path: '/downloads/text-edit-capped.png' });
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
