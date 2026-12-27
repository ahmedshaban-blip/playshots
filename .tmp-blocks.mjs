import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.evaluateOnNewDocument(() => {
  localStorage.setItem('playshots.settings.v1', JSON.stringify({ provider: 'none', appName: 'Cv Builder', tagline: 'سيرة ذاتية في دقيقة', icon: '', copyLang: '' }));
});
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,4500));
// the brand fields are the input for the lockup: open the settings panel, type a
// name and a tagline, and close it, so both lines exist on the canvas
const typed = await page.evaluate(() => {
  const open = [...document.querySelectorAll('.topbar-actions button')].find((b) => !b.getAttribute('aria-label'));
  if (!open) return 'no settings button';
  open.click();
  return 'opened';
});
await new Promise(r=>setTimeout(r,600));
const filled = await page.evaluate(() => {
  const f = [...document.querySelectorAll('.modal .row2 input.input')];
  if (f.length < 2) return 'no brand fields';
  const set = (el, v) => {
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    d.set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  set(f[0], 'Cv Builder');
  set(f[1], 'سيرة ذاتية في دقيقة');
  return [f[0].value, f[1].value];
});
await new Promise(r=>setTimeout(r,800));
await page.evaluate(() => document.querySelector('.modal .modal-head button')?.click());
await new Promise(r=>setTimeout(r,1200));
console.log('TYPED', typed, JSON.stringify(filled));

// the stage transform, read from the app itself so the maths cannot drift
const geo = await page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const wrap = document.querySelector('.stage');
  const canvas = document.querySelector('.stage-canvas');
  const cw = wrap.clientWidth, ch = wrap.clientHeight;
  const fit = Math.min((cw-56)/1080, (ch-56)/1920);
  const r = canvas.getBoundingClientRect();
  const toScreen = (b) => ({
    x: r.left + cw/2 - 1080*fit/2 + ((b.left+b.right)/2)*fit,
    y: r.top + ch/2 - 1920*fit/2 + ((b.top+b.bottom)/2)*fit,
    l: r.left + cw/2 - 1080*fit/2 + b.left*fit,
    t: r.top + ch/2 - 1920*fit/2 + b.top*fit,
    r: r.left + cw/2 - 1080*fit/2 + b.right*fit,
    b: r.top + ch/2 - 1920*fit/2 + b.bottom*fit,
  });
  return {
    blocks: last.blocks,
    lines: last.lines,
    headline: toScreen(last.layout.tight ?? last.layout.box),
    appName: last.blocks.appName ? toScreen(last.blocks.appName) : null,
    tagline: last.blocks.tagline ? toScreen(last.blocks.tagline) : null,
  };
});
const fr = () => page.evaluate(() => { const f=document.querySelector('.sel-frame'); if(!f) return null; const r=f.getBoundingClientRect(); return {l:+r.left.toFixed(1),t:+r.top.toFixed(1),r:+r.right.toFixed(1),b:+r.bottom.toFixed(1)}; });
const tap = async (p) => { await page.touchscreen.tap(p.x, p.y); await new Promise(r=>setTimeout(r,700)); };

console.log('EXPECT name', JSON.stringify({l:geo.appName.l,t:geo.appName.t,r:geo.appName.r,b:geo.appName.b}));
console.log('EXPECT tag ', geo.tagline ? JSON.stringify({l:geo.tagline.l,t:geo.tagline.t,r:geo.tagline.r,b:geo.tagline.b}) : 'none');
console.log('EXPECT head', JSON.stringify({l:geo.headline.l,t:geo.headline.t,r:geo.headline.r,b:geo.headline.b}));

await tap(geo.appName);
console.log('FRAME name', JSON.stringify(await fr()));
await page.screenshot({ path: '/downloads/block-name.png' });

if (geo.tagline) {
  await tap(geo.tagline);
  console.log('FRAME tag ', JSON.stringify(await fr()));
  await page.screenshot({ path: '/downloads/block-tagline.png' });
}

await tap(geo.headline);
console.log('FRAME head', JSON.stringify(await fr()));
await page.screenshot({ path: '/downloads/block-headline.png' });

// tapping empty canvas clears the selection
await page.evaluate(() => { const wrap=document.querySelector('.stage'); const r=wrap.getBoundingClientRect(); window.__clear={x:r.left+r.width-6,y:r.top+r.height-6}; });
const cl = await page.evaluate(() => window.__clear);
await page.touchscreen.tap(cl.x, cl.y);
await new Promise(r=>setTimeout(r,500));
console.log('FRAME after outside', JSON.stringify(await fr()));

// and the composer still paints the same pixels for the lockup
console.log('BLOCKS', JSON.stringify(geo.blocks));
await browser.close();
