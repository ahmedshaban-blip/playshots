import type { Shot } from '../../domain/model/types.ts';
import { SAMPLE_CAPTIONS_AR } from '../../domain/model/defaults.ts';
import { emptyShot } from './shot-factory.ts';

const W = 1080;
const H = 2340;

/** Photos shipped with the demo, so the default state is a real capture. */
const PHOTOS = ['/demo/p1015.jpg', '/demo/p1043.jpg', '/demo/p1041.jpg', '/demo/p1074.jpg', '/demo/p1073.jpg'];

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function cover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

/** A real-looking capture of a reading app, drawn with shipped photographs. */
async function screen(photos: (HTMLImageElement | null)[]): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1a20');
  bg.addColorStop(1, '#07131a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'right';
  ctx.direction = 'rtl';
  ctx.fillStyle = '#e8f6f2';
  ctx.font = '700 44px Cairo, sans-serif';
  ctx.fillText('أخبار اليوم', W - 56, 118);
  ctx.fillStyle = '#7b9aa4';
  ctx.font = '400 28px Cairo, sans-serif';
  ctx.fillText('الجمعة ٢٦ ديسمبر', W - 56, 164);

  // search field
  ctx.fillStyle = '#10252c';
  ctx.beginPath();
  ctx.roundRect(56, 200, W - 112, 92, 26);
  ctx.fill();
  ctx.fillStyle = '#7b9aa4';
  ctx.font = '400 30px Cairo, sans-serif';
  ctx.fillText('ابحث في الأخبار', W - 96, 258);

  // featured story with a real photo
  if (photos[0]) cover(ctx, photos[0], 56, 320, W - 112, 420, 40);
  ctx.fillStyle = '#e8f6f2';
  ctx.font = '700 44px Cairo, sans-serif';
  ctx.fillText('كهرباء مصر ترفع قدرة الشبكة ٤ جيجاوات', W - 56, 800);
  ctx.fillStyle = '#8fb3bb';
  ctx.font = '400 28px Cairo, sans-serif';
  ctx.fillText('بقلم هدى سالم · ٦ دقائق قراءة', W - 56, 848);

  const fit = (text: string, maxWidth: number): string => {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  };

  const stories = [
    ['لماذا تعود الطائرات إلى المطارات القديمة؟', 'بقلم كريم فؤاد · ٤ دقائق'],
    ['دليل مختصر لقراءة العقود قبل التوقيع', 'بقلم منى عبد الله · ٩ دقائق'],
    ['انخفاض الشحن في البحر الأحمر وما يعنيه للتجار', 'بقلم سامح رشدي · ٥ دقائق'],
    ['أفضل ما نشرته الصحافة الاقتصادية هذا الأسبوع', 'بقلم فريق التحرير · ٧ دقائق'],
  ];
  let y = 900;
  stories.forEach(([headline, byline], i) => {
    const photo = photos[i + 1];
    ctx.fillStyle = '#10252c';
    ctx.beginPath();
    ctx.roundRect(56, y, W - 112, 240, 32);
    ctx.fill();
    if (photo) cover(ctx, photo, W - 336, y + 24, 280, 192, 24);
    ctx.fillStyle = '#e8f6f2';
    ctx.font = '700 34px Cairo, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(fit(headline, W - 376 - 150), W - 376, y + 88);
    ctx.fillStyle = '#8fb3bb';
    ctx.font = '400 26px Cairo, sans-serif';
    ctx.fillText(fit(byline, W - 376 - 150), W - 376, y + 140);
    y += 268;
  });

  // bottom navigation: four items with icons and labels
  ctx.fillStyle = '#0d2027';
  ctx.fillRect(0, H - 200, W, 200);
  const nav = [
    ['الرئيسية', 'home'],
    ['البحث', 'search'],
    ['المحفوظات', 'bookmark'],
    ['حسابي', 'user'],
  ] as const;
  nav.forEach(([label, icon], i) => {
    const cx = W - (W / 8) * (i * 2 + 1) * -1 - W;
    const x = W - (W / 4) * (i + 0.5);
    void cx;
    ctx.strokeStyle = i === 0 ? '#34d6a6' : '#7b9aa4';
    ctx.fillStyle = i === 0 ? '#34d6a6' : '#7b9aa4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    if (icon === 'home') {
      ctx.moveTo(x - 26, H - 136);
      ctx.lineTo(x, H - 162);
      ctx.lineTo(x + 26, H - 136);
      ctx.lineTo(x + 26, H - 102);
      ctx.lineTo(x - 26, H - 102);
      ctx.closePath();
    } else if (icon === 'search') {
      ctx.arc(x - 4, H - 136, 20, 0, Math.PI * 2);
      ctx.moveTo(x + 12, H - 120);
      ctx.lineTo(x + 28, H - 104);
    } else if (icon === 'bookmark') {
      ctx.moveTo(x - 18, H - 162);
      ctx.lineTo(x + 18, H - 162);
      ctx.lineTo(x + 18, H - 102);
      ctx.lineTo(x, H - 118);
      ctx.lineTo(x - 18, H - 102);
      ctx.closePath();
    } else {
      ctx.arc(x, H - 148, 16, 0, Math.PI * 2);
      ctx.moveTo(x - 26, H - 102);
      ctx.arc(x, H - 102, 26, Math.PI, 0);
    }
    ctx.stroke();
    ctx.font = '400 24px Cairo, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, H - 62);
  });

  return canvas.toDataURL('image/png');
}

const PILLS: string[][] = [
  ['كل المصادر في قائمة واحدة', 'وضع قراءة بدون تشتيت', 'احفظ المقالات للرجوع'],
  ['وضع ليلي مريح للعين', 'تصفح بدون إعلانات', 'حجم خط قابل للتغيير'],
  ['اقرأ بدون إنترنت', 'مزامنة تلقائية', 'بحث داخل المقال'],
];

export async function sampleShots(): Promise<Shot[]> {
  await document.fonts.ready;
  const photos = await Promise.all(PHOTOS.map(load));
  const capture = await screen(photos);
  return SAMPLE_CAPTIONS_AR.map((item, i) => {
    const shot = emptyShot(capture, item.caption, item.accent, item.badge);
    shot.tilt = -7;
    shot.pills = PILLS[i % PILLS.length];
    shot.pillIcons = ['image', 'refresh', 'calendar'];
    return shot;
  });
}
