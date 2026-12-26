import type { Shot } from '../../domain/model/types.ts';
import { SAMPLE_CAPTIONS_AR } from '../../domain/model/defaults.ts';
import { emptyShot } from './shot-factory.ts';

const W = 1080;
const H = 2340;

/** A real-looking capture of a reading app, so the demo is not lorem ipsum. */
function screen(title: string): string {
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
  ctx.font = '700 46px Cairo, sans-serif';
  ctx.fillText(title, W - 56, 116);
  ctx.fillStyle = '#7b9aa4';
  ctx.font = '400 28px Cairo, sans-serif';
  ctx.fillText('الجمعة ٢٦ ديسمبر · ٤ دقائق', W - 56, 162);

  // photo block
  const photo = ctx.createLinearGradient(0, 210, W, 660);
  photo.addColorStop(0, '#1f6f5c');
  photo.addColorStop(0.55, '#2f9d80');
  photo.addColorStop(1, '#0f3d38');
  ctx.fillStyle = photo;
  ctx.beginPath();
  ctx.roundRect(56, 210, W - 112, 450, 40);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.arc(W - 300, 360, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(250, 580, 80, 0, Math.PI * 2);
  ctx.fill();

  const fit = (text: string, maxWidth: number): string => {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  };

  ctx.fillStyle = '#e8f6f2';
  ctx.font = '700 44px Cairo, sans-serif';
  ctx.fillText(fit('كهرباء مصر ترفع قدرة الشبكة ٤ جيجاوات قبل الصيف', W - 56), W - 56, 736);
  ctx.fillStyle = '#8fb3bb';
  ctx.font = '400 28px Cairo, sans-serif';
  ctx.fillText('بقلم هدى سالم · ٦ دقائق قراءة', W - 56, 784);
  ctx.fillStyle = '#9fbcc3';
  ctx.font = '400 30px Cairo, sans-serif';
  ctx.fillText(fit('الشبكة كانت تعمل باحتياطي ضعيف في الذروة، والخطة الجديدة', W - 112), W - 56, 840);
  ctx.fillText(fit('تضيف محطات محولات في أربع محافظات قبل يونيو.', W - 112), W - 56, 884);

  const cards = [
    ['لماذا تعود الطائرات إلى المطارات القديمة؟', 'بقلم كريم فؤاد · ٤ دقائق'],
    ['دليل مختصر لقراءة العقود قبل التوقيع', 'بقلم منى عبد الله · ٩ دقائق'],
    ['أفضل ما نشرته الصحافة الاقتصادية هذا الأسبوع', 'بقلم فريق التحرير · ٧ دقائق'],
    ['ما يعنيه انخفاض الشحن في البحر الأحمر للتجار', 'بقلم سامح رشدي · ٥ دقائق'],
  ];
  let y = 960;
  for (const [headline, byline] of cards) {
    ctx.fillStyle = '#10252c';
    ctx.beginPath();
    ctx.roundRect(56, y, W - 112, 176, 32);
    ctx.fill();
    ctx.fillStyle = '#e8f6f2';
    ctx.font = '700 34px Cairo, sans-serif';
    ctx.fillText(fit(headline, W - 260), W - 96, y + 76);
    ctx.fillStyle = '#8fb3bb';
    ctx.font = '400 26px Cairo, sans-serif';
    ctx.fillText(byline, W - 96, y + 126);
    ctx.fillStyle = '#1b3a44';
    ctx.beginPath();
    ctx.roundRect(W - 236, y + 50, 100, 64, 18);
    ctx.fill();
    y += 208;
  }

  return canvas.toDataURL('image/png');
}

const PILLS: string[][] = [
  ['كل المصادر في قائمة واحدة', 'وضع قراءة بدون تشتيت', 'احفظ المقالات للرجوع'],
  ['وضع ليلي مريح للعين', 'تصفح بدون إعلانات', 'حجم خط قابل للتغيير'],
  ['اقرأ بدون إنترنت', 'مزامنة تلقائية', 'بحث داخل المقال'],
];

export async function sampleShots(): Promise<Shot[]> {
  await document.fonts.ready;
  return SAMPLE_CAPTIONS_AR.map((item, i) => {
    const shot = emptyShot(screen('Quvlox Reader'), item.caption, item.accent, item.badge);
    shot.tilt = -7;
    shot.pills = PILLS[i % PILLS.length];
    shot.pillIcons = ['image', 'refresh', 'calendar'];
    return shot;
  });
}
