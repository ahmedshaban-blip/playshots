import { useEffect, useRef } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform, type Box } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineBox } from './text-selection.ts';

const GREEN = '#1ed1a3';

/** Draws the selection frame over the canvas: corners, side pills, rotate knob. */
function paintFrame(ctx: CanvasRenderingContext2D, box: Box, dpr: number): void {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
  const dot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
  };
  dot(box.left, box.top);
  dot(box.right, box.top);
  dot(box.left, box.bottom);
  dot(box.right, box.bottom);
  // the two side pills only re-wrap the box, never the type size
  const midY = (box.top + box.bottom) / 2;
  for (const x of [box.left, box.right]) {
    ctx.beginPath();
    ctx.roundRect(x - 3, midY - 9, 6, 18, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function TextOverlay({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { t } = useI18n();
  const selected = studio.selected === 'headline';

  useEffect(() => {
    const canvas = ref.current;
    const wrap = stage.wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = wrap.clientWidth;
    const ch = wrap.clientHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!selected) return;
    const box = readHeadlineBox();
    if (!box) return;
    const tr = stageTransform({ cw, ch, size, zoom: stage.view.zoom, panX: stage.view.panX, panY: stage.view.panY });
    paintFrame(ctx, boxToStage(box, tr), dpr);
  }, [selected, stage.view, size, studio.theme, studio.shots, studio.activeId, stage]);

  return <canvas ref={ref} className="stage-overlay" aria-hidden="true" data-toolbar={selected ? t('textSelected') : ''} />;
}
