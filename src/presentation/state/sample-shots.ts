import type { Shot } from '../../domain/model/types.ts';
import { SAMPLE_CAPTIONS_AR } from '../../domain/model/defaults.ts';
import { emptyShot } from './shot-factory.ts';

const W = 1080;
const H = 2340;

/** Draws a plausible reading-app screen so the tool can be tried without uploads. */
function screen(title: string, variant: number): string {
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

  ctx.fillStyle = '#e8f6f2';
  ctx.font = '700 52px Cairo, sans-serif';
  ctx.textAlign = 'right';
  ctx.direction = 'rtl';
  ctx.fillText(title, W - 64, 140);

  ctx.fillStyle = '#7b9aa4';
  ctx.font = '400 30px Cairo, sans-serif';
  ctx.fillText('الجمعة ٢٦ ديسمبر', W - 64, 190);

  ctx.fillStyle = '#122832';
  ctx.beginPath();
  ctx.roundRect(56, 230, W - 112, 92, 46);
  ctx.fill();
  ctx.fillStyle = '#5d7d88';
  ctx.font = '400 32px Cairo, sans-serif';
  ctx.fillText('ابحث في الأخبار', W - 120, 288);

  const rows = 5;
  for (let i = 0; i < rows; i++) {
    const y = 370 + i * 380;
    ctx.fillStyle = i === variant % rows ? '#16a37f' : '#10242d';
    ctx.beginPath();
    ctx.roundRect(56, y, W - 112, 340, 34);
    ctx.fill();

    ctx.fillStyle = i === variant % rows ? 'rgba(255,255,255,0.9)' : '#1d3b47';
    ctx.beginPath();
    ctx.roundRect(96, y + 34, 210, 210, 24);
    ctx.fill();

    ctx.fillStyle = i === variant % rows ? '#04211a' : '#dceef2';
    ctx.font = '700 34px Cairo, sans-serif';
    ctx.fillText('عنوان الخبر الرئيسي هنا', W - 340, y + 90);
    ctx.fillStyle = i === variant % rows ? '#0b3b30' : '#7b9aa4';
    ctx.font = '400 28px Cairo, sans-serif';
    ctx.fillText('ملخص قصير للخبر في سطرين', W - 340, y + 146);
    ctx.fillText('حتى يعرف القارئ المحتوى', W - 340, y + 190);
  }

  ctx.fillStyle = '#0d1f27';
  ctx.fillRect(0, H - 150, W, 150);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === 0 ? '#1ed1a3' : '#33525d';
    ctx.beginPath();
    ctx.arc(150 + i * 250, H - 78, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas.toDataURL('image/png');
}

const PILLS: string[][] = [
  ['كل المصادر في قائمة واحدة', 'وضع قراءة بدون تشتيت', 'احفظ المقالات للرجوع'],
  ['وضع ليلي مريح للعين', 'تصفح بدون إعلانات', 'حجم خط قابل للتغيير'],
  ['اقرأ بدون إنترنت', 'مزامنة تلقائية', 'بحث داخل المقال'],
];

export function sampleShots(): Shot[] {
  return SAMPLE_CAPTIONS_AR.map((item, i) => {
    const shot = emptyShot(screen('Quvlox Reader', i), item.caption, item.accent, item.badge);
    shot.tilt = -7;
    shot.pills = PILLS[i % PILLS.length];
    return shot;
  });
}
