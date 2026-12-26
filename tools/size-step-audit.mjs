import puppeteer from 'puppeteer-core';
const TAG = process.env.TAG || 'run';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => {
  const s = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('جرّب بمثال جاهز'));
  if (s) s.click();
});
await new Promise((r) => setTimeout(r, 3000));

const tapText = async () => {
  const p = await page.evaluate(async () => {
    const wrap = document.querySelector('.stage');
    const canvas = document.querySelector('.stage-canvas');
    const log = window.__copy || [];
    const box = log.length ? log[log.length - 1].headline : null;
    if (!wrap || !canvas || !box) return null;
    const mod = await import('/src/domain/rules/stage-transform.ts');
    const size = { key: 'phone', label: 'Phone', w: 1080, h: 1920 };
    const tr = mod.stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: 1, panX: 0, panY: 0 });
    const s = mod.boxToStage(box, tr);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + (s.left + s.right) / 2, y: r.top + (s.top + s.bottom) / 2 };
  });
  if (!p) throw new Error('no headline');
  await page.touchscreen.tap(p.x, p.y);
  await new Promise((r) => setTimeout(r, 600));
};

const state = () => page.evaluate(() => {
  const log = window.__copy || [];
  const last = log.length ? log[log.length - 1] : {};
  const bar = document.querySelector('.text-bar');
  const btn = (label) => {
    if (!bar) return 'no-bar';
    const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === label);
    if (!b) return 'absent';
    return b.disabled ? 'disabled' : 'enabled';
  };
  return {
    base: last.base ?? null,
    drawn: last.size ?? null,
    maxFit: last.maxFit ?? null,
    runs: (last.runs || []).length,
    readout: document.querySelector('.tb-size')?.textContent ?? 'none',
    pt: document.querySelector('.tb-pt')?.textContent ?? 'none',
    plus: btn('+'),
    minus: btn('−'),
    max: btn('MAX'),
  };
});

const press = async (label) => {
  const box = await page.evaluate((l) => {
    const bar = document.querySelector('.text-bar');
    if (!bar) return null;
    const b = [...bar.querySelectorAll('button')].find((x) => x.textContent.trim() === l);
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, disabled: b.disabled };
  }, label);
  if (!box) { console.log(`  ${label}: button absent`); return; }
  if (box.disabled) { console.log(`  ${label}: button disabled`); return; }
  await page.touchscreen.tap(box.x, box.y);
  await new Promise((r) => setTimeout(r, 650));
};

const setCaption = async (text) => {
  await tapText();
  await page.evaluate(() => { const el = document.querySelector('.text-input'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.type(text);
  await new Promise((r) => setTimeout(r, 900));
};

const shot = async (name) => {
  const el = await page.$('.stage');
  await el.screenshot({ path: `/downloads/size-audit-${TAG}-${name}.png` });
};

const run = async (name, text) => {
  console.log(`\n### ${name}`);
  await setCaption(text);
  console.log('  start ', JSON.stringify(await state()));
  for (let i = 1; i <= 3; i++) { await press('−'); console.log('  minus' + i, JSON.stringify(await state())); }
  await shot(name + '-after-minus');
  for (let i = 1; i <= 3; i++) { await press('+'); console.log('  plus' + i, JSON.stringify(await state())); }
  await shot(name + '-after-plus');
};

await run('two-line', 'كل أخبارك في مكان واحد');
await run('one-line', 'أخبارك');

console.log('\n### at-max');
await setCaption('كل أخبارك في مكان واحد');
for (let i = 1; i <= 6; i++) { await press('+'); }
console.log('  atMax ', JSON.stringify(await state()));
await shot('at-max');
for (let i = 1; i <= 3; i++) { await press('−'); console.log('  minus' + i, JSON.stringify(await state())); }
await shot('at-max-after-minus');
console.log('errors:', errors.slice(0, 3).join(' | ') || 'none');
await browser.close();
