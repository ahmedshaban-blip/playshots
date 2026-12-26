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

// design point -> page point, using the stage's own transform arithmetic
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
  const ctx = document.createElement('canvas').getContext('2d');
  const rtl = /[\u0600-\u06FF]/.test((document.querySelector('.text-input')?.value) || '');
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
      const mid = before + width / 2;
      return { word: w, x: rtl ? box.right - mid : box.left + mid };
    });
    return { text, y: box.top + i * lineH + l.size * 0.5, spans };
  });
  return { size: l.size, box, lineH, lines, caption: document.querySelector('.text-input')?.value ?? '' };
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
  if (!g) throw new Error('no copy');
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

// ---- 1. caret: tap the middle of a known word, see which word the caret lands in
const caretProbe = async (label, lineIndex, wordIndex) => {
  const g = await geometry();
  const line = g.lines[Math.min(lineIndex, g.lines.length - 1)];
  const span = line.spans[Math.min(wordIndex, line.spans.length - 1)];
  if (!span) return { label, skipped: true };
  const p = await toPage(span.x, line.y);
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 400));
  const c = await caret();
  // where that word sits in the caption
  const words = g.caption.split(/\s+/).filter(Boolean);
  let offset = 0;
  let range = null;
  const flat = [];
  for (const w of words) { flat.push({ w, from: offset, to: offset + w.length }); offset += w.length + 1; }
  const all = g.lines.flatMap((ln) => ln.spans);
  const idx = all.findIndex((s) => s === span);
  const target = flat[idx] ?? null;
  if (target) range = { word: target.w, from: target.from, to: target.to };
  return { label, tapped: span.word, caret: c ? c.start : null, expected: range, ok: !!(c && range && c.start >= range.from && c.start <= range.to) };
};

// ---- 2. the frame handles: drag each one and see what actually changes
const handles = async () => {
  const g = await geometry();
  const box = g.box;
  const midY = (box.top + box.bottom) / 2;
  const midX = (box.left + box.right) / 2;
  const spots = [
    ['top-left', box.left, box.top],
    ['top-right', box.right, box.top],
    ['bottom-left', box.left, box.bottom],
    ['bottom-right', box.right, box.bottom],
    ['side-left', box.left, midY],
    ['side-right', box.right, midY],
    ['top-mid', midX, box.top],
    ['bottom-mid', midX, box.bottom],
  ];
  const out = [];
  const client = await page.createCDPSession();
  for (const [name, x, y] of spots) {
    const before = await page.evaluate(() => {
      const l = (window.__copy || []).slice(-1)[0];
      return l ? { left: l.headline.left, right: l.headline.right, top: l.headline.top, bottom: l.headline.bottom, width: l.headline.right - l.headline.left, size: l.size } : null;
    });
    const p = await toPage(x, y);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    for (let i = 1; i <= 6; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + i * 10, y: p.y + (name.includes('top') ? i * 4 : 0) }] });
      await new Promise((r) => setTimeout(r, 60));
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await new Promise((r) => setTimeout(r, 500));
    const after = await page.evaluate(() => {
      const l = (window.__copy || []).slice(-1)[0];
      return l ? { left: l.headline.left, right: l.headline.right, top: l.headline.top, bottom: l.headline.bottom, width: l.headline.right - l.headline.left, size: l.size } : null;
    });
    out.push({ handle: name, before, after, changed: JSON.stringify(before) !== JSON.stringify(after) });
  }
  return out;
};

const typing = async (text, label) => {
  await setCaption(text);
  const g = await geometry();
  const c = await caret();
  await shot(label);
  return { label, typed: text, value: c?.value ?? null, runs: g.lines.map((l) => l.text), size: g.size, dir: await page.evaluate(() => document.querySelector('.text-input')?.getAttribute('dir')) };
};

// run
await setCaption('كل أخبارك في مكان واحد');
const carets = [];
carets.push(await caretProbe('line1-first-word', 0, 0));
carets.push(await caretProbe('line1-last-word', 0, 99));
carets.push(await caretProbe('line2-first-word', 1, 0));
carets.push(await caretProbe('line2-last-word', 1, 99));
console.log('CARET', JSON.stringify(carets));

await tapHeadline();
const drags = await handles();
console.log('HANDLES', JSON.stringify(drags.map((d) => ({ handle: d.handle, changed: d.changed, beforeWidth: d.before?.width, afterWidth: d.after?.width }))));
await shot('handles-after-drag');

console.log('TYPE-ar', JSON.stringify(await typing('أخبارك اليوم', 'type-ar')));
console.log('TYPE-en', JSON.stringify(await typing('Your daily news', 'type-en')));
console.log('TYPE-mixed', JSON.stringify(await typing('أخبارك RSS Reader اليوم', 'type-mixed')));
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
