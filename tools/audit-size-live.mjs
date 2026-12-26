import puppeteer from 'puppeteer-core';

const URL = process.env.APP || 'https://playshots.vercel.app/';
const TAG = process.env.TAG || 'live';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);

const FIXTURES = {
  ar1: 'أخبارك',
  ar2: 'كل أخبارك في مكان واحد',
  ar3: 'كل أخبارك في مكان واحد من غير إعلانات ولا فوضى',
  en1: 'Your news',
  en2: 'All your news in one place',
  en3: 'All your news in one place without ads or clutter',
};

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

const tapHeadline = async () => {
  const p = await page.evaluate(() => {
    const wrap = document.querySelector('.stage');
    const canvas = document.querySelector('.stage-canvas');
    const log = window.__copy || [];
    const box = log.length ? log[log.length - 1].headline : null;
    if (!wrap || !canvas || !box) return null;
    const W = 1080, H = 1920, pad = 28;
    const fit = Math.min((wrap.clientWidth - pad * 2) / W, (wrap.clientHeight - pad * 2) / H);
    const left = wrap.clientWidth / 2 - (W * fit) / 2;
    const top = wrap.clientHeight / 2 - (H * fit) / 2;
    const r = canvas.getBoundingClientRect();
    return { x: r.left + left + ((box.left + box.right) / 2) * fit, y: r.top + top + ((box.top + box.bottom) / 2) * fit };
  });
  if (!p) throw new Error('no headline box');
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 500));
};

const state = () => page.evaluate(() => {
  const log = window.__copy || [];
  const last = log.length ? log[log.length - 1] : {};
  const bar = document.querySelector('.text-bar');
  const has = (label) => (bar ? [...bar.querySelectorAll('button')].find((b) => b.textContent.trim() === label) : null);
  const p = has('+');
  const m = has('−');
  return {
    drawn: last.size ?? null,
    maxFit: last.maxFit ?? null,
    floor: last.floor ?? null,
    runs: (last.runs || []).length,
    readout: document.querySelector('.tb-size')?.textContent ?? null,
    pt: document.querySelector('.tb-pt')?.textContent ?? null,
    max: !!has('MAX'),
    plus: p ? (p.disabled ? 'disabled' : 'enabled') : 'absent',
    minus: m ? (m.disabled ? 'disabled' : 'enabled') : 'absent',
  };
});

const press = async (label) => {
  const box = await page.evaluate((l) => {
    const bar = document.querySelector('.text-bar');
    if (!bar) return null;
    const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === l);
    if (!b || b.disabled) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!box) return false;
  await page.touchscreen.tap(box.x, box.y);
  await new Promise((r) => setTimeout(r, 380));
  return true;
};

const setCaption = async (text) => {
  await tapHeadline();
  const field = await page.$('.text-input');
  if (!field) throw new Error('no inline field');
  await page.evaluate(() => { const el = document.querySelector('.text-input'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type(text);
  await new Promise((r) => setTimeout(r, 800));
};

const shot = async (name) => {
  const el = await page.$('.stage');
  if (el) await el.screenshot({ path: `/downloads/audit-${TAG}-${name}.png` });
};

const names = ONLY.length ? ONLY : Object.keys(FIXTURES);
const report = {};
for (const name of names) {
  const text = FIXTURES[name];
  await setCaption(text);
  const start = await state();
  const up = [];
  for (let i = 0; i < 14; i++) {
    const ok = await press('+');
    if (!ok) break;
    up.push(await state());
  }
  const atMax = await state();
  await shot(`${name}-max`);
  const down = [];
  for (let i = 0; i < 20; i++) {
    const ok = await press('−');
    if (!ok) break;
    down.push(await state());
  }
  const atMin = await state();
  await shot(`${name}-min`);
  report[name] = { text, start, up, atMax, down, atMin };
  console.log(name, JSON.stringify({ start: start.drawn, startPt: start.pt, maxDrawn: atMax.drawn, maxPt: atMax.pt, maxFit: atMax.maxFit, maxShown: atMax.max, minDrawn: atMin.drawn, minPt: atMin.pt, floor: atMin.floor, minusAtEnd: atMin.minus, upSteps: up.length, downSteps: down.length }));
}
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
