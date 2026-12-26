import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://localhost:5174/';
const TAG = process.env.TAG || 'table';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 8000));

const layout = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0];
  return l?.layout ? {
    size: l.size, maxFit: l.maxFit, floor: l.floor, needsWider: l.needsWider, cannotFit: l.cannotFit,
    column: Math.round(l.column.width), base: Math.round(l.column.baseWidth),
    box: l.layout.box, runs: l.layout.runs.map((r) => ({ text: r.text, from: r.from, to: r.to, y: r.y, cells: r.cells })),
    lh: l.layout.lineHeight, rtl: l.layout.rtl, pt: document.querySelector('.tb-pt')?.textContent ?? null,
    shorten: !!document.querySelector('.tb-shorten'), widen: !!document.querySelector('.tb-widen'), max: !!document.querySelector('.tb-max'),
  } : null;
});

const toPage = (dx, dy) => page.evaluate(async ({ dx, dy }) => {
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const mod = await import('/src/domain/rules/stage-transform.ts');
  const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size: { w: 1080, h: 1920 }, zoom: 1, panX: 0, panY: 0 });
  const r = canvas.getBoundingClientRect();
  return { x: r.left + tr.left + dx * tr.scale, y: r.top + tr.top + dy * tr.scale };
}, { dx, dy });

const tapHeadline = async () => {
  const l = await layout();
  const p = await toPage((l.box.left + l.box.right) / 2, (l.box.top + l.box.bottom) / 2);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 450));
};

const setCaption = async (text) => {
  await tapHeadline();
  await page.evaluate(() => { const el = document.querySelector('.text-input'); if (!el) return; el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type(text);
  await new Promise((r) => setTimeout(r, 800));
};

const press = async (label, times) => {
  for (let i = 0; i < times; i++) {
    const b = await page.evaluate((l) => {
      const bar = document.querySelector('.text-bar');
      if (!bar) return null;
      const el = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === l);
      if (!el || el.disabled) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, label);
    if (!b) return i;
    await page.touchscreen.tap(b.x, b.y);
    await new Promise((r) => setTimeout(r, 330));
  }
  return times;
};

const shot = async (name) => {
  const el = await page.$('.stage');
  if (el) await el.screenshot({ path: `/downloads/table-${TAG}-${name}.png` });
};

const caret = () => page.evaluate(() => {
  const el = document.querySelector('.text-input');
  return el ? { s: el.selectionStart, e: el.selectionEnd } : null;
});

const out = {};

// 1 + 3: the ceiling and the floor on four fixtures
const fixtures = {
  ar3: 'كل أخبارك في مكان واحد من غير إعلانات ولا فوضى',
  ar1: 'أخبارك',
  en3: 'All your news in one place without ads or clutter',
  en1: 'Your news',
};
out.ceilings = {};
for (const [name, text] of Object.entries(fixtures)) {
  await setCaption(text);
  const start = await layout();
  await press('+', 25);
  const top = await layout();
  await press('−', 25);
  const bottom = await layout();
  out.ceilings[name] = {
    startSize: start.size, startPt: start.pt,
    maxSize: top.size, maxPt: top.pt, maxFit: top.maxFit, floor: top.floor, shorten: top.shorten, widen: top.widen, maxBadge: top.max,
    minSize: bottom.size, minPt: bottom.pt,
  };
  await shot(name + '-top');
}

// 5: taps on every line at the largest size each fixture allows
await setCaption(fixtures.ar3);
await press('+', 25);
let l = await layout();
const taps = [];
for (let i = 0; i < l.runs.length; i++) {
  const run = l.runs[i];
  const k = Math.floor((run.to - run.from) / 2);
  const x = l.rtl ? l.box.right - run.cells[k] : l.box.left + run.cells[k];
  const p = await toPage(x, run.y + l.lh / 2);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 350));
  const c = await caret();
  taps.push({ line: i + 1, expected: run.from + k, got: c?.s, exact: c?.s === run.from + k });
}
out.taps = { size: l.size, lines: l.runs.length, taps };
await shot('taps');

// 2 + 6: column drag and drag-select
await setCaption('كل أخبارك في مكان واحد');
await tapHeadline();
const before = await layout();
const grab = await page.evaluate(() => { const el = document.querySelector('.column-grab'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const client = await page.createCDPSession();
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: grab.x, y: grab.y }] });
for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: grab.x - i * 12, y: grab.y }] }); await new Promise((r) => setTimeout(r, 50)); }
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise((r) => setTimeout(r, 600));
const after = await layout();
out.drag = { beforeColumn: before.column, afterColumn: after.column, beforeCeiling: before.maxFit, afterCeiling: after.maxFit };
await shot('drag');

await page.evaluate(() => document.querySelector('.stage')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
await new Promise((r) => setTimeout(r, 300));
l = await layout();
const run = l.runs[0];
const a = await toPage(l.rtl ? l.box.right - run.cells[0] : l.box.left + run.cells[0], run.y + l.lh / 2);
const b = await toPage(l.rtl ? l.box.right - run.cells[run.text.length] : l.box.left + run.cells[run.text.length], run.y + l.lh / 2);
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
for (let i = 1; i <= 10; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 10, y: a.y }] }); await new Promise((r) => setTimeout(r, 55)); }
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise((r) => setTimeout(r, 500));
const sel = await caret();
out.select = { line: run.text, expected: [run.from, run.to], got: [sel?.s, sel?.e] };
await shot('select');

console.log(JSON.stringify(out, null, 1));
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
