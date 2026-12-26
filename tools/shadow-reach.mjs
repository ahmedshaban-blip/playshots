// The frame asset's inner shadow, measured on its own: the frame drawn over a pure
// white fill, scanned row by row from the top of the glass downward.
import puppeteer from 'puppeteer-core';
const URL = process.env.APP || 'http://127.0.0.1:5174/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await new Promise((r) => setTimeout(r, 2000));
const out = await page.evaluate(async () => {
  const { sizeByKey } = await import('/src/domain/model/sizes.ts');
  const { sampleShots } = await import('/src/presentation/state/sample-shots.ts');
  const { frameForShot } = await import('/src/render/canvas/frames.ts');
  const { ensureImage, getImage } = await import('/src/render/image-cache.ts');
  const shots = await sampleShots();
  const size = sizeByKey('phone');
  const device = frameForShot(null);
  ensureImage(device.src);
  await new Promise((r) => setTimeout(r, 800));
  const frame = getImage(device.src);
  const canvas = document.createElement('canvas');
  canvas.width = size.w; canvas.height = size.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.drawImage(frame, 0, 0, size.w, size.h);
  const px = ctx.getImageData(0, 0, size.w, size.h).data;
  const at = (x, y) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const rows = [];
  let top = -1;
  for (let y = 400; y < 600; y++) { const v = at(330, y); if (v[0] + v[1] + v[2] > 600) { top = y; break; } }
  for (let y = top; y < top + 90; y++) rows.push(`${y}:${at(330, y)[0]}/${at(760, y)[0]}`);
  return { top, rows };
});
console.log('screenTop', out.top);
console.log(out.rows.join('  '));
await browser.close();
