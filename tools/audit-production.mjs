import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'http://localhost:5174/';
const TAG = process.env.TAG || 'local';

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

const toPage = (dx, dy) => page.evaluate(async ({ dx, dy }) => {
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const mod = await import('/src/domain/rules/stage-transform.ts');
  const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 };
  const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: 1, panX: 0, panY: 0 });
  const r = canvas.getBoundingClientRect();
  return { x: r.left + tr.left + dx * tr.scale, y: r.top + tr.top + dy * tr.scale };
}, { dx, dy });

const layout = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0];
  return l?.layout ? { size: l.size, maxFit: l.maxFit, floor: l.floor, needsWider: l.needsWider, widenTo: l.widenTo, minWidth: l.minWidth, box: l.layout.box, runs: l.layout.runs.map((r) => ({ text: r.text, from: r.from, to: r.to, y: r.y, cells: r.cells })), lineHeight: l.layout.lineHeight, rtl: l.layout.rtl, column: l.column } : null;
});

const caret = () => page.evaluate(() => {
  const el = document.querySelector('.text-input');
  return el ? { start: el.selectionStart, end: el.selectionEnd, value: el.value } : null;
});

const shot = async (name) => {
  const el = await page.$('.stage');
  if (el) await el.screenshot({ path: `/downloads/prod-${TAG}-${name}.png` });
};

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
  await new Promise((r) => setTimeout(r, 700));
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
    await new Promise((r) => setTimeout(r, 340));
  }
  return times;
};

// taps on every line, at the middle character of the middle word
const tapLines = async () => {
  // the stage may have been panned by an earlier gesture; start from a known view
  await page.evaluate(() => document.querySelector('.stage')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
  await new Promise((r) => setTimeout(r, 300));
  const l = await layout();
  const out = [];
  for (let i = 0; i < l.runs.length; i++) {
    const run = l.runs[i];
    const mid = run.from + Math.floor((run.to - run.from) / 2);
    const k = mid - run.from;
    const offset = run.cells[k] ?? 0;
    const x = l.rtl ? l.box.right - offset : l.box.left + offset;
    const p = await toPage(x, run.y + l.lineHeight / 2);
    await page.touchscreen.tap(p.x, p.y);
    await new Promise((r) => setTimeout(r, 380));
    const c = await caret();
    out.push({ line: i + 1, expected: mid, caret: c?.start, ok: c?.start === mid, within: Math.abs((c?.start ?? -9) - mid) <= 1 });
  }
  return out;
};

// the column handle: drag the growing edge
const dragColumn = async (deltaDesign) => {
  const before = await layout();
  const box = await page.evaluate(() => {
    const el = document.querySelector('.column-grab');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (!box) return { error: 'no handle' };
  const client = await page.createCDPSession();
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x, y: box.y }] });
  for (let i = 1; i <= 8; i++) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + (deltaDesign * i) / 8 * 0.33, y: box.y }] });
    await new Promise((r) => setTimeout(r, 50));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await new Promise((r) => setTimeout(r, 600));
  const after = await layout();
  return { beforeWidth: before?.column?.width, afterWidth: after?.column?.width, beforeMaxFit: before?.maxFit, afterMaxFit: after?.maxFit, beforeSize: before?.size, afterSize: after?.size, note: await page.evaluate(() => document.querySelector('.column-note')?.textContent ?? null) };
};

const SECTION = process.env.SECTION || 'all';
// A. caret on every line at three sizes
if (SECTION === 'all' || SECTION === 'taps') for (const [label, size] of [['big', 0], ['mid', 6], ['small', 20]]) {
  await setCaption('كل أخبارك في مكان واحد من غير إعلانات ولا فوضى');
  if (size) await press('−', size);
  const l = await layout();
  const taps = await tapLines();
  console.log('TAPS-' + label, JSON.stringify({ size: l.size, lines: l.runs.length, taps }));
  await shot('taps-' + label);
}

// B. the column handle
if (SECTION === 'all' || SECTION === 'drag') {
await setCaption('كل أخبارك في مكان واحد');
await tapHeadline();
console.log('DRAG-in', JSON.stringify(await dragColumn(-120)));
await shot('drag-in');
console.log('DRAG-out', JSON.stringify(await dragColumn(90)));
await shot('drag-out');

}
// C. English that cannot reach the floor: the bar must offer to widen
if (SECTION === 'all' || SECTION === 'widen') {
await setCaption('All your news in one place without ads or clutter');
const beforeWiden = await layout();
const widen = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === 'وسّع العمود');
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
console.log('WIDEN-BUTTON', JSON.stringify({ needsWider: beforeWiden?.needsWider, size: beforeWiden?.size, floor: beforeWiden?.floor, maxFit: beforeWiden?.maxFit, button: !!widen }));
await shot('widen-offer');
if (widen) {
  await page.touchscreen.tap(widen.x, widen.y);
  await new Promise((r) => setTimeout(r, 800));
  const after = await layout();
  console.log('WIDEN-AFTER', JSON.stringify({ needsWider: after?.needsWider, size: after?.size, maxFit: after?.maxFit, floor: after?.floor, column: after?.column?.width }));
  await shot('widen-after');
}

}
// D. one cap only: does + ever sit enabled doing nothing?
if (SECTION === 'all' || SECTION === 'plus') {
await setCaption('أخبارك');
const beforePlus = await layout();
await press('+', 25);
const afterPlus = await layout();
const plusState = await page.evaluate(() => {
  const b = [...document.querySelectorAll('.text-bar button')].find((x) => x.textContent.trim() === '+' || x.textContent.trim() === 'MAX');
  return b ? { label: b.textContent.trim(), disabled: b.disabled } : null;
});
console.log('PLUS-CEILING', JSON.stringify({ beforeSize: beforePlus?.size, beforeMaxFit: beforePlus?.maxFit, afterSize: afterPlus?.size, afterMaxFit: afterPlus?.maxFit, button: plusState }));
await shot('plus-ceiling');

}
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
