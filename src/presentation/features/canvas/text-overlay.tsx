import { useEffect, useRef } from 'react';
import type { PlaySize } from '../../../domain/model/types.ts';
import { stageTransform } from '../../../domain/rules/stage-transform.ts';
import { caretAt, selectionRects } from '../../../render/canvas/headline-layout.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineLayout } from './text-selection.ts';

const GREEN = '#1ed1a3';

export interface Caret {
  start: number;
  end: number;
}

/**
 * Draws what the composer measured: the selection frame, the selected range and
 * the caret. Every rectangle comes from the layout the glyphs were drawn from, so
 * what the finger sees is what the caret uses - no second guess at where the text
 * should be.
 */
export function TextOverlay({ studio, stage, size, caret }: { studio: Studio; stage: StageApi; size: PlaySize; caret: Caret }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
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
    const layout = readHeadlineLayout();
    if (!layout) return;
    const tr = stageTransform({ cw, ch, size, zoom: stage.view.zoom, panX: stage.view.panX, panY: stage.view.panY });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.scale(tr.scale, tr.scale);
    ctx.translate(tr.left / tr.scale, tr.top / tr.scale);

    // the selected range, behind the frame
    ctx.fillStyle = 'rgba(30, 209, 163, 0.28)';
    for (const r of selectionRects(layout, caret.start, caret.end)) {
      ctx.fillRect(r.left, r.top, r.width, r.height);
    }

    // the frame: the column the copy owns, which the handles resize
    const b = layout.box;
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 1.5 / tr.scale;
    ctx.strokeRect(b.left, b.top, b.right - b.left, b.bottom - b.top);

    // the caret, at the measured glyph boundary
    if (caret.start === caret.end) {
      const c = caretAt(layout, caret.start);
      ctx.fillStyle = GREEN;
      ctx.fillRect(c.x - 1.5 / tr.scale, c.y, 3 / tr.scale, c.height);
    }

    // corner marks, so the frame reads as a control and not as a box
    ctx.fillStyle = '#ffffff';
    for (const [x, y] of [
      [b.left, b.top],
      [b.right, b.top],
      [b.left, b.bottom],
      [b.right, b.bottom],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 4 / tr.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }, [selected, stage.view, size, studio.theme, studio.shots, studio.activeId, caret, stage]);

  return <canvas ref={ref} className="stage-overlay" aria-hidden="true" />;
}
