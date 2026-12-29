import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,4000));
const info = await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('input.input')];
  return inputs.map((i) => ({ v: i.value, vis: i.offsetParent !== null, cls: i.className, row: !!i.closest('.row2') }));
});
console.log('INPUTS', JSON.stringify(info));
const typed = await page.evaluate(() => {
  const f = [...document.querySelectorAll('.row2 input.input')];
  if (f.length < 2) return 'none';
  const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(f[1], 'tag line here');
  return f[1].value;
});
console.log('SET', typed);
await new Promise(r=>setTimeout(r,1500));
console.log('AFTER', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.row2 input.input')].map(i=>i.value))));
console.log('TAGLINE_BOX', JSON.stringify(await page.evaluate(() => { const l=(window.__copy||[]).slice(-1)[0]; return { blocks: l.blocks, lines: l.lines && Object.keys(l.lines) }; })));
await browser.close();
