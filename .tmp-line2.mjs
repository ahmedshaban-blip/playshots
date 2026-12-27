import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,5000));
await page.evaluate(() => [...document.querySelectorAll('.topbar-actions button')].find((b) => !b.getAttribute('aria-label'))?.click());
await new Promise(r=>setTimeout(r,700));
await page.evaluate(() => {
  const f = [...document.querySelectorAll('.modal .row2 input.input')];
  const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(f[0], 'Cv Builder');
  set(f[1], 'سيرة ذاتية في دقيقة');
});
await new Promise(r=>setTimeout(r,600));
await page.evaluate(() => document.querySelector('.modal .modal-head button')?.click());
await new Promise(r=>setTimeout(r,1800));

const geo = (block) => page.evaluate((b) => {
  const last = (window.__copy||[]).slice(-1)[0];
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const cw = wrap.clientWidth, ch = wrap.clientHeight;
  const fit = Math.min((cw-56)/1080, (ch-56)/1920);
  const r = canvas.getBoundingClientRect();
  const box = last.blocks[b];
  return { x: r.left + cw/2 - 1080*fit/2 + ((box.left+box.right)/2)*fit, y: r.top + ch/2 - 1920*fit/2 + ((box.top+box.bottom)/2)*fit };
}, block);
const doubleTap = (x, y) => page.evaluate(async (px, py) => {
  const el = document.querySelector('.stage-canvas');
  const fire = (type) => el.dispatchEvent(new PointerEvent(type, { clientX: px, clientY: py, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fire('pointerdown'); fire('pointerup'); await wait(70);
  fire('pointerdown'); await wait(30); fire('pointerup');
}, x, y);
const open = async (block) => {
  for (let i = 0; i < 5; i += 1) {
    const p = await geo(block);
    await doubleTap(p.x, p.y);
    await new Promise(r=>setTimeout(r,700));
    const ok = await page.evaluate(() => !!document.querySelector('.line-edit'));
    if (ok) return i + 1;
    // leave whatever state we are in, then try again
    await page.evaluate(() => document.querySelector('.stage-canvas').dispatchEvent(new PointerEvent('pointerdown', { clientX: 4, clientY: 4, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true })));
    await new Promise(r=>setTimeout(r,300));
  }
  return 0;
};
const tries = await open('appName');
const tr = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const box = last.blocks.appName;
  const f = document.querySelector('.sel-frame');
  const r = f.getBoundingClientRect();
  const scale = (r.right - r.left) / (box.right - box.left);
  const el = document.querySelector('.line-edit');
  const er = el.getBoundingClientRect();
  return { scale, trTop: r.top - box.top * scale, baseline: last.lines.appName.baseline, field: { top: er.top, left: er.left, font: getComputedStyle(el).fontSize }, expectedBaselineCss: r.top - box.top*scale + last.lines.appName.baseline * scale };
});
console.log('TRIES', tries);
console.log('TR', JSON.stringify(tr));
await page.screenshot({ path: '/downloads/line-name-open.png' });
await browser.close();
