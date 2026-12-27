import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,4000));

// name and tagline typed into the brand fields
await page.evaluate(() => [...document.querySelectorAll('.topbar-actions button')].find((b) => !b.getAttribute('aria-label'))?.click());
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => {
  const f = [...document.querySelectorAll('.modal .row2 input.input')];
  const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(f[0], 'Cv Builder');
  set(f[1], 'سيرة ذاتية في دقيقة');
});
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => document.querySelector('.modal .modal-head button')?.click());
await new Promise(r=>setTimeout(r,1200));

const geo = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const cw = wrap.clientWidth, ch = wrap.clientHeight;
  const fit = Math.min((cw-56)/1080, (ch-56)/1920);
  const r = canvas.getBoundingClientRect();
  const toScreen = (b) => ({ x: r.left + cw/2 - 1080*fit/2 + ((b.left+b.right)/2)*fit, y: r.top + ch/2 - 1920*fit/2 + ((b.top+b.bottom)/2)*fit });
  return { name: toScreen(last.blocks.appName), tag: last.blocks.tagline ? toScreen(last.blocks.tagline) : null, lines: last.lines };
});
const g = await geo();
await page.screenshot({ path: '/downloads/line-before.png' });

// double tap the name to open its field: two presses 80ms apart, which is what a
// finger does and what the app reads as a double tap
const doubleTap = (x, y) => page.evaluate(async (px, py) => {
  const el = document.querySelector('.stage-canvas');
  const fire = (type) => el.dispatchEvent(new PointerEvent(type, { clientX: px, clientY: py, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fire('pointerdown'); fire('pointerup'); await wait(80);
  fire('pointerdown'); await wait(40); fire('pointerup');
}, x, y);
await doubleTap(g.name.x, g.name.y);
await new Promise(r=>setTimeout(r,900));
const field = await page.evaluate(() => {
  const el = document.querySelector('.line-edit');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return { text: el.innerText, left: +r.left.toFixed(1), top: +r.top.toFixed(1), w: +r.width.toFixed(1), font: cs.fontSize, weight: cs.fontWeight, color: cs.color, focused: document.activeElement === el };
});
console.log('FIELD', JSON.stringify(field));
const tr = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const box = last.blocks.appName;
  const f = document.querySelector('.sel-frame');
  if (!f) return null;
  const r = f.getBoundingClientRect();
  const scale = (r.right - r.left) / (box.right - box.left);
  return { scale, trLeft: r.left - box.left * scale, trTop: r.top - box.top * scale, baseline: last.lines.appName.baseline, box };
});
console.log('TR', JSON.stringify(tr));
console.log('CANVAS_LINE', JSON.stringify(g.lines.appName));
await page.screenshot({ path: '/downloads/line-edit.png' });

// type and finish with Enter
await page.keyboard.type(' Labs');
await new Promise(r=>setTimeout(r,300));
await page.keyboard.press('Enter');
await new Promise(r=>setTimeout(r,1200));
const after = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  return {
    drawn: last.lines.appName.text,
    blocks: last.blocks.appName,
    fieldOpen: !!document.querySelector('.line-edit'),
    setting: [...document.querySelectorAll('.modal .row2 input.input')].map((i) => i.value),
    selected: !!document.querySelector('.sel-frame'),
  };
});
console.log('AFTER', JSON.stringify(after));
await page.screenshot({ path: '/downloads/line-after.png' });

// the same for the tagline
const g2 = await geo();
await doubleTap(g2.tag.x, g2.tag.y);
await new Promise(r=>setTimeout(r,900));
const tagField = await page.evaluate(() => {
  const el = document.querySelector('.line-edit');
  if (!el) return null;
  const cs = getComputedStyle(el);
  return { text: el.innerText, font: cs.fontSize, dir: cs.direction, align: cs.textAlign, focused: document.activeElement === el };
});
console.log('TAG_FIELD', JSON.stringify(tagField));
await page.screenshot({ path: '/downloads/line-tag-edit.png' });
await page.keyboard.press('Escape');
await new Promise(r=>setTimeout(r,900));
console.log('TAG_AFTER_ESC', JSON.stringify(await page.evaluate(() => { const l=(window.__copy||[]).slice(-1)[0]; return { tag: l.lines.tagline && l.lines.tagline.text, fieldOpen: !!document.querySelector('.line-edit') }; })));
await browser.close();
