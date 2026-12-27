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
  const wrap = document.querySelector('.stage'), canvas = document.querySelector('.stage-canvas');
  const cw = wrap.clientWidth, ch = wrap.clientHeight, fit = Math.min((cw-56)/1080,(ch-56)/1920);
  const r = canvas.getBoundingClientRect(), box = last.blocks[b];
  return { x: r.left+cw/2-1080*fit/2+((box.left+box.right)/2)*fit, y: r.top+ch/2-1920*fit/2+((box.top+box.bottom)/2)*fit };
}, block);
const doubleTap = (x, y) => page.evaluate(async (px, py) => {
  const el = document.querySelector('.stage-canvas');
  const fire = (t) => el.dispatchEvent(new PointerEvent(t, { clientX: px, clientY: py, bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  fire('pointerdown'); fire('pointerup'); await wait(70);
  fire('pointerdown'); await wait(30); fire('pointerup');
}, x, y);
for (let i = 0; i < 5; i += 1) {
  const p = await geo('tagline');
  await doubleTap(p.x, p.y);
  await new Promise(r=>setTimeout(r,700));
  if (await page.evaluate(() => !!document.querySelector('.line-edit'))) break;
}
const tr = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const box = last.blocks.tagline;
  const r = document.querySelector('.sel-frame').getBoundingClientRect();
  const scale = (r.right - r.left) / (box.right - box.left);
  const el = document.querySelector('.line-edit');
  const er = el.getBoundingClientRect();
  return { scale, trTop: r.top - box.top * scale, baseline: last.lines.tagline.baseline, fieldTop: er.top, font: getComputedStyle(el).fontSize, text: el.innerText };
});
console.log('TR', JSON.stringify(tr));
console.log('EXPECT_BASELINE_DEVICE', ((tr.trTop + tr.baseline * tr.scale) * 3).toFixed(1));
await page.screenshot({ path: '/downloads/line-tag-open.png' });
await page.keyboard.type('!');
await new Promise(r=>setTimeout(r,300));
await page.keyboard.press('Enter');
await new Promise(r=>setTimeout(r,1500));
console.log('AFTER', JSON.stringify(await page.evaluate(() => ({
  drawn: ((window.__copy||[]).slice(-1)[0].lines.tagline || {}).text,
  fieldOpen: !!document.querySelector('.line-edit'),
  stored: JSON.parse(localStorage.getItem('playshots.settings.v1') || '{}').tagline,
  theme: JSON.parse(localStorage.getItem('playshots.theme.v1') || '{}').tagline,
}))));
await browser.close();
