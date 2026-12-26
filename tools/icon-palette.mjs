import puppeteer from 'puppeteer-core';
const ICON = process.env.ICON || '/downloads/1000315340-cf086017-5f231c5c.jpg';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.goto('http://localhost:5174/', { waitUntil: 'networkidle2' });
const out = await page.evaluate(async (src) => {
  const mod = await import('/src/render/palette.ts');
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, 128, 128);
  const d = ctx.getImageData(0, 0, 128, 128).data;
  // the icon's own colours, as a plain frequency count of quantised pixels
  const counts = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const key = `${d[i] >> 4}-${d[i + 1] >> 4}-${d[i + 2] >> 4}`;
    const e = counts.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    e.n++; e.r += d[i]; e.g += d[i + 1]; e.b += d[i + 2];
    counts.set(key, e);
  }
  const top = [...counts.values()].sort((a, b) => b.n - a.n).slice(0, 6).map((e) => {
    const hex = '#' + [e.r, e.g, e.b].map((v) => Math.round(v / e.n).toString(16).padStart(2, '0')).join('');
    return `${hex} ${(e.n / (128 * 128) * 100).toFixed(1)}%`;
  });
  const palette = mod.paletteFromImage(img);
  const lum = (h) => mod.luminanceOf(h);
  return { top, palette, lumPastel: lum(palette.pastel), lumInk: lum(palette.ink), lumPrimary: lum(palette.primary) };
}, 'http://localhost:5174' + ICON.replace('/downloads', '/icon'));
await browser.close();
console.log(JSON.stringify(out, null, 2));
