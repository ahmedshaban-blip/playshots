import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const b64 = fs.readFileSync('public/frame-iphone.png').toString('base64');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const out = await page.evaluate(async (data) => {
  const img = new Image();
  img.src = 'data:image/png;base64,' + data;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  const midY = Math.floor(c.height/2), midX = Math.floor(c.width/2);
  let x0=midX,x1=midX,y0=midY,y1=midY;
  while (x0>0 && px[(midY*c.width+x0-1)*4+3]===0) x0--;
  while (x1<c.width-1 && px[(midY*c.width+x1+1)*4+3]===0) x1++;
  while (y0>0 && px[((y0-1)*c.width+midX)*4+3]===0) y0--;
  while (y1<c.height-1 && px[((y1+1)*c.width+midX)*4+3]===0) y1++;
  // sample some pixels in the top band
  const samples = [];
  for (let y=y0+10; y<y0+120; y+=25) {
    let rowDark = 0;
    for (let x=x0; x<x1; x++) {
      const i=(y*c.width+x)*4;
      const lum=0.2126*px[i]+0.7152*px[i+1]+0.0722*px[i+2];
      if (px[i+3]>200 && lum<30) rowDark++;
    }
    samples.push({y, rowDark});
  }
  return {w:c.width,h:c.height,opening:{x0,x1,y0,y1},samples};
}, b64);
console.log(JSON.stringify(out));
await browser.close();
