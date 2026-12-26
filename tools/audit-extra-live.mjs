import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'https://playshots.vercel.app/';
const TAG = process.env.TAG || 'live';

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

const toPage = (dx, dy) => page.evaluate(({ dx, dy }) => {
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const W = 1080, H = 1920, pad = 28;
  const fit = Math.min((wrap.clientWidth - pad * 2) / W, (wrap.clientHeight - pad * 2) / H);
  const left = wrap.clientWidth / 2 - (W * fit) / 2;
  const top = wrap.clientHeight / 2 - (H * fit) / 2;
  const r = canvas.getBoundingClientRect();
  return { x: r.left + left + dx * fit, y: r.top + top + dy * fit };
}, { dx, dy });

const geometry = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0];
  if (!l) return null;
  const value = document.querySelector('.text-input')?.value ?? '';
  const rtl = /[\u0600-\u06FF]/.test(value);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${rtl ? 900 : 800} ${l.size}px "Cairo", system-ui, sans-serif`;
  const lineH = l.size * 1.12;
  const box = l.headline;
  const lines = (l.runs || []).map((text, i) => {
    const words = text.split(' ');
    let acc = 0;
    const spans = words.map((w) => {
      const before = acc;
      const width = ctx.measureText(w).width;
      acc += width + ctx.measureText(' ').width;
      return { word: w, x: rtl ? box.right - (before + width / 2) : box.left + before + width / 2, w0: before, w1: before + width };
    });
    return { text, y: box.top + i * lineH + l.size * 0.5, spans, endX: rtl ? box.left : box.right };
  });
  return { size: l.size, box, lines, caption: value, rtl };
});

const caret = () => page.evaluate(() => {
  const el = document.querySelector('.text-input');
  return el ? { start: el.selectionStart, end: el.selectionEnd, value: el.value } : null;
});

const shot = async (name) => {
  const el = await page.$('.stage');
  if (el) await el.screenshot({ path: `/downloads/audit-${TAG}-${name}.png` });
};

const tapHeadline = async () => {
  const g = await geometry();
  const p = await toPage((g.box.left + g.box.right) / 2, (g.box.top + g.box.bottom) / 2);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 500));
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
    const box = await page.evaluate((l) => {
      const bar = document.querySelector('.text-bar');
      if (!bar) return null;
      const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === l);
      if (!b || b.disabled) return null;
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, label);
    if (!box) return i;
    await page.touchscreen.tap(box.x, box.y);
    await new Promise((r) => setTimeout(r, 360));
  }
  return times;
};

const state = () => page.evaluate(() => {
  const l = (window.__copy || []).slice(-1)[0] || {};
  const bar = document.querySelector('.text-bar');
  const has = (label) => (bar ? [...bar.querySelectorAll('button')].find((b) => b.textContent.trim() === label) : null);
  return { drawn: l.size, maxFit: l.maxFit, readout: document.querySelector('.tb-size')?.textContent, pt: document.querySelector('.tb-pt')?.textContent, max: !!has('MAX'), plus: has('+') ? (has('+').disabled ? 'disabled' : 'enabled') : 'absent' };
});

// A. the very end of the text
await setCaption('كل أخبارك في مكان واحد');
let g = await geometry();
const lastLine = g.lines[g.lines.length - 1];
const endP = await toPage(g.rtl ? lastLine.endX + 12 : lastLine.endX - 12, lastLine.y);
await page.touchscreen.tap(endP.x, endP.y);
await new Promise((r) => setTimeout(r, 400));
const endCaret = await caret();
console.log('END-OF-TEXT', JSON.stringify({ caret: endCaret?.start, length: endCaret?.value.length, atEnd: endCaret?.start === endCaret?.value.length }));
await shot('caret-end');

// B. English taps on each line
await setCaption('All your news in one place');
g = await geometry();
const enTaps = [];
for (let i = 0; i < g.lines.length; i++) {
  const span = g.lines[i].spans[0];
  const p = await toPage(span.x, g.lines[i].y);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 400));
  const c = await caret();
  enTaps.push({ line: i, tapped: span.word, caret: c?.start });
}
console.log('EN-TAPS', JSON.stringify(enTaps));

// C. small size, three lines: taps at the smallest size the bar allows
await setCaption('كل أخبارك في مكان واحد من غير إعلانات ولا فوضى');
await press('−', 20);
const small = await state();
g = await geometry();
const smallTaps = [];
for (let i = 0; i < g.lines.length; i++) {
  const span = g.lines[i].spans[Math.min(1, g.lines[i].spans.length - 1)];
  const p = await toPage(span.x, g.lines[i].y);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 400));
  const c = await caret();
  smallTaps.push({ line: i, tapped: span.word, caret: c?.start });
}
console.log('SMALL', JSON.stringify({ state: small, lines: g.lines.length, taps: smallTaps }));
await shot('small-taps');

// D. drag-select across the first line: does the selection move at all, and is it visible?
await setCaption('كل أخبارك في مكان واحد');
g = await geometry();
const line0 = g.lines[0];
const a = await toPage(line0.spans[0].x, line0.y);
const b = await toPage(line0.spans[line0.spans.length - 1].x, line0.y);
const client = await page.createCDPSession();
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
for (let i = 1; i <= 8; i++) {
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 8, y: a.y }] });
  await new Promise((r) => setTimeout(r, 60));
}
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await new Promise((r) => setTimeout(r, 500));
const sel = await caret();
console.log('DRAG-SELECT', JSON.stringify({ start: sel?.start, end: sel?.end, selected: (sel?.end ?? 0) - (sel?.start ?? 0) }));
await shot('drag-select');

// E. does + ever stop on a short caption, or does it die silently at the scale clamp?
await setCaption('أخبارك');
const before = await state();
await press('+', 25);
const after = await state();
console.log('SHORT-CAPTION-PLUS', JSON.stringify({ before, after }));
await shot('short-plus');

console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
