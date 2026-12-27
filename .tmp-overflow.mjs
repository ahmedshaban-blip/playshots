import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { const s=[...document.querySelectorAll('button')].find((b)=>b.textContent.includes('جرّب بمثال جاهز')); if (s) s.click(); });
await new Promise(r=>setTimeout(r,5000));
// a long caption at a narrow column: the copy has to be cut
const set = await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('.caption-row input.input')];
  const el = inputs[0];
  const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  d.set.call(el, 'Personalize your reading experience with smart feeds, offline saves and instant sync everywhere you go');
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return el.value.slice(0, 20);
});
await new Promise(r=>setTimeout(r,2500));
console.log('SET', JSON.stringify(set));
const st = () => page.evaluate(() => {
  const last = (window.__copy||[]).slice(-1)[0];
  const mark = document.querySelector('.overflow-mark');
  return { lines: last.layout.runs.length, budget: last.budget, clipped: !!last.clipped, cannotFit: !!last.cannotFit, mark: mark ? { x: Math.round(mark.getBoundingClientRect().left), y: Math.round(mark.getBoundingClientRect().top) } : null };
});
console.log('STATE', JSON.stringify(await st()));
await page.screenshot({ path: '/downloads/overflow.png' });
await browser.close();
