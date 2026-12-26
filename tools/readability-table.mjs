import puppeteer from 'puppeteer-core';
const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2000));
const out = await page.evaluate(async () => {
  const { measureInkHeight } = await import('/src/render/text-metrics.ts');
  const { storeReadability } = await import('/src/domain/rules/store-preview.ts');
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { DEFAULT_THEME } = await import('/src/domain/model/defaults.ts');
  await document.fonts.ready;
  const size = sizeByKey('phone');
  const text = 'كل أخبارك في مكان واحد';
  const px = 69;
  const rows = [];
  for (const font of ['Cairo', 'Tajawal', 'Almarai', 'Rubik']) {
    for (const weight of [400, 700, 900]) {
      const ink = measureInkHeight(text, font, weight, px);
      const theme = { ...DEFAULT_THEME, arabicFont: font, headlineWeight: weight };
      rows.push({ font, weight, ink: +ink.toFixed(1), pt: storeReadability(size, theme, ink).pt, nominalPt: storeReadability(size, theme).pt });
    }
  }
  return rows;
});
for (const r of out) console.log(`${r.font.padEnd(8)} ${r.weight}  ink ${r.ink}px  pt ${r.pt}  (nominal ${r.nominalPt})`);
await browser.close();
