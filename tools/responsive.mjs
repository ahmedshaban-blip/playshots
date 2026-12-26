import puppeteer from 'puppeteer-core';

const base = process.argv[2] || 'http://localhost:4173/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const views = [
  { name: 'phone', w: 390, h: 844, mobile: true, dsf: 3 },
  { name: 'tablet', w: 820, h: 1180, mobile: true, dsf: 2 },
  { name: 'desktop', w: 1440, h: 900, mobile: false, dsf: 1 },
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});

const report = {};
for (const v of views) {
  const page = await browser.newPage();
  await page.setViewport({ width: v.w, height: v.h, deviceScaleFactor: v.dsf, isMobile: v.mobile, hasTouch: v.mobile });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base, { waitUntil: 'networkidle2', timeout: 40000 });
  await wait(900);
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find((x) => /مثال|sample/i.test(x.textContent || ''));
    b?.click();
  });
  await wait(2200);
  await page.screenshot({ path: `/tmp/r-${v.name}.png` });

  const metrics = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
    };
    return {
      scrollW: document.scrollingElement.scrollWidth,
      innerW: window.innerWidth,
      topbar: r('.topbar'),
      tabs: r('.rail-tabs'),
      stage: r('.stage'),
      panel: r('.rail-body'),
      footbar: r('.footbar'),
      zoom: document.querySelector('.zoom-readout')?.textContent ?? '',
      toolbar: (() => {
        const el = document.querySelector('.stage-toolbar');
        return el ? { scrollW: el.scrollWidth, clientW: el.clientWidth } : null;
      })(),
    };
  });

  // the other two panes, as they stack on a phone
  if (v.name === 'phone') {
    for (const [tab, file] of [['الستايل', 'style'], ['التوليد', 'gen']]) {
      await page.evaluate((label) => {
        const b = Array.from(document.querySelectorAll('.tab')).find((x) => (x.textContent || '').includes(label));
        b?.click();
      }, tab);
      await wait(500);
      await page.screenshot({ path: `/tmp/r-phone-${file}.png` });
    }
    await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('.tab')).find((x) => (x.textContent || '').includes('الصور'));
      b?.click();
    });
    await wait(400);
  }

  // settings sheet on the narrow screens
  let modal = null;
  if (v.name !== 'desktop') {
    await page.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => /الإعدادات|Settings/.test(x.textContent || ''));
      b?.click();
    });
    await wait(700);
    await page.screenshot({ path: `/tmp/r-${v.name}-settings.png` });
    modal = await page.evaluate(() => {
      const card = document.querySelector('.modal-card');
      if (!card) return null;
      const b = card.getBoundingClientRect();
      return { top: Math.round(b.top), h: Math.round(b.height), w: Math.round(b.width), bodyScroll: document.querySelector('.modal-body')?.scrollHeight };
    });
  }

  // close the sheet again so the canvas can take touches
  if (v.name !== 'desktop') {
    await page.evaluate(() => document.querySelector('.modal-head .btn')?.click());
    await wait(500);
  }

  // drag the canvas far past the edge: the design must stay on screen
  if (v.name === 'phone') {
    const box = metrics.stage;
    const client = await page.target().createCDPSession();
    const at = (x, y) => [{ x, y, id: 1 }];
    const cy = box.y + 20;
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(box.w / 2, cy) });
    for (const dx of [80, 200, 340, 420]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(box.w / 2 + dx, cy + dx * 0.4) });
      await wait(50);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(500);
    await page.screenshot({ path: '/tmp/r-phone-panned.png' });
  }

  // pinch on the canvas: two touches moving apart
  let pinch = null;
  if (v.mobile) {
    const box = metrics.stage;
    const cy = box.y + box.h / 2;
    const cx = box.x + box.w / 2;
    const client = await page.target().createCDPSession();
    const pts = (d) => [
      { x: cx - d, y: cy, id: 1 },
      { x: cx + d, y: cy, id: 2 },
    ];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(30) });
    for (const d of [40, 55, 70, 85]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d) });
      await wait(60);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(400);
    pinch = await page.evaluate(() => document.querySelector('.zoom-readout')?.textContent ?? '');
  }

  report[v.name] = { metrics, pinch, modal, errors: errors.slice(0, 5) };
  await page.close();
}
console.log(JSON.stringify(report, null, 2));
await browser.close();
