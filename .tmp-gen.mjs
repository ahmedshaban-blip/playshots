import puppeteer from 'puppeteer-core';
const URL = process.env.URL || 'http://127.0.0.1:5174/';
const CAPTION = process.env.CAPTION || 'Personalize app preferences and language';
const ACCENT = process.env.ACCENT || 'app preferences';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(URL, { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
// his path: his own image, copy he got from the AI
const input = await page.$('input[type=file]');
await input.uploadFile('/downloads/run-styled.png');
await new Promise(r=>setTimeout(r,3500));
if (process.env.SIZE) {
  const clicked = await page.evaluate((label) => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.replace(/\s/g,'').includes(label));
    if (b) { b.click(); return true; }
    return false;
  }, process.env.SIZE);
  console.log('SIZE_CLICK', process.env.SIZE, clicked);
  await new Promise(r=>setTimeout(r,1500));
}
const setField = async (selector, value) => page.evaluate((sel, v) => {
  const el = document.querySelector(sel);
  if (!el) return 'missing';
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const d = Object.getOwnPropertyDescriptor(proto, 'value');
  d.set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return el.value;
}, selector, value);
const capSel = '.caption-row input.input';
console.log('CAPTION_SET', await setField(capSel, CAPTION));
console.log('ACCENT_SET', await setField('.row2 input.input', ACCENT));
await new Promise(r=>setTimeout(r,2500));

const state = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const pill = document.querySelector('.sel-pill-hit');
  const frame = document.querySelector('.sel-frame');
  const pr = pill ? pill.getBoundingClientRect() : null;
  const fr = frame ? frame.getBoundingClientRect() : null;
  return {
    zoom: document.querySelector('.zoom-readout')?.textContent,
    col: Math.round(last.column.width),
    share: Math.round(last.column.share * 1000) / 1000,
    size: Math.round(last.size),
    lines: last.layout.runs.length,
    ink: Math.round(last.layout.tight.right - last.layout.tight.left),
    maxShare: last.column.maxShare ? Math.round(last.column.maxShare * 1000) / 1000 : null,
    needsWider: !!last.needsWider,
    pillX: pr ? Math.round(pr.left + pr.width / 2) : null,
    frame: fr ? { l: Math.round(fr.left), r: Math.round(fr.right) } : null,
  };
});
const tapPoint = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const canvas = document.querySelector('.stage-canvas');
  const r = canvas.getBoundingClientRect();
  const zoom = parseFloat(document.querySelector('.zoom-readout').textContent) / 100;
  const active = [...document.querySelectorAll('.stage-toolbar button[aria-selected="true"], .stage-toolbar [aria-selected="true"]')].map((b) => b.textContent)[0] || '1080×1920';
  const [w, h] = active.split('×').map((n) => parseInt(n, 10));
  const fit = Math.min((r.width - 56) / w, (r.height - 56) / h);
  const scale = fit * zoom;
  const b = last.layout.box;
  return { x: r.left + r.width/2 - (w * scale) / 2 + ((b.left + b.right) / 2) * scale, y: r.top + r.height/2 - (h * scale) / 2 + ((b.top + b.bottom) / 2) * scale };
});
await page.mouse.click(tapPoint.x, tapPoint.y);
await new Promise(r=>setTimeout(r,700));
const s0 = await state();
console.log('SELECTED', JSON.stringify(s0));
if (s0.pillX) {
  const y = await page.evaluate(() => { const r = document.querySelector('.sel-pill-hit').getBoundingClientRect(); return Math.round(r.top + r.height/2); });
  await page.mouse.move(s0.pillX, y);
  await page.mouse.down();
  const out = [];
  for (let i = 1; i <= 6; i += 1) {
    await page.mouse.move(s0.pillX - i * 8, y);
    await new Promise(r=>setTimeout(r,80));
    out.push(await state());
  }
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,300));
  console.log('DRAG', JSON.stringify(out.map((f) => ({ col: f.col, share: f.share, size: f.size, lines: f.lines, pillX: f.pillX }))));
}
console.log('END', JSON.stringify(await state()));
await page.screenshot({ path: '/downloads/gen-end.png' });
await browser.close();
