import { useCallback, useRef, useState } from 'react';
import type { PlaySize, Shot, StudioTheme } from '../../../domain/model/types.ts';
import { clampOffset, geometry } from '../../../domain/rules/layout.ts';
import type { StageView } from './use-stage-view.ts';

interface Args {
  size: PlaySize;
  shot: Shot;
  theme: StudioTheme;
  view: StageView;
  setView: React.Dispatch<React.SetStateAction<StageView>>;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  scale: number;
  onShot: (patch: Partial<Shot>) => void;
  invalidate: (quality?: number) => void;
  reset: () => void;
}

type Mode = 'none' | 'phone' | 'pan';

export function useStageGestures(a: Args) {
  const mode = useRef<Mode>('none');
  const start = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0, panX: 0, panY: 0 });
  const [dragging, setDragging] = useState(false);

  const toDesign = useCallback(
    (clientX: number, clientY: number) => {
      const wrap = a.wrapRef.current;
      if (!wrap) return { x: 0, y: 0 };
      const rect = wrap.getBoundingClientRect();
      const scale = a.scale || 1;
      const x0 = rect.width / 2 - (a.size.w * scale) / 2 + a.view.panX;
      const y0 = rect.height / 2 - (a.size.h * scale) / 2 + a.view.panY;
      return { x: (clientX - rect.left - x0) / scale, y: (clientY - rect.top - y0) / scale };
    },
    [a.wrapRef, a.scale, a.size, a.view],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const point = toDesign(e.clientX, e.clientY);
      const geo = geometry(a.size, a.shot, a.theme);
      const inPhone =
        Math.abs(point.x - geo.phone.cx) < geo.phone.w / 2 + 24 &&
        Math.abs(point.y - geo.phone.cy) < geo.phone.h / 2 + 24;
      mode.current = inPhone ? 'phone' : 'pan';
      start.current = {
        x: e.clientX,
        y: e.clientY,
        offsetX: a.shot.offsetX,
        offsetY: a.shot.offsetY,
        panX: a.view.panX,
        panY: a.view.panY,
      };
      setDragging(true);
    },
    [a.size, a.shot, a.theme, a.view, toDesign],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode.current === 'none') return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      if (mode.current === 'phone') {
        const scale = (a.scale || 1) * a.size.w;
        const vscale = (a.scale || 1) * a.size.h;
        a.onShot({
          offsetX: clampOffset(start.current.offsetX + dx / scale),
          offsetY: clampOffset(start.current.offsetY + dy / vscale),
        });
        a.invalidate(0.5);
        return;
      }
      a.setView((v) => ({ ...v, panX: start.current.panX + dx, panY: start.current.panY + dy }));
      a.invalidate(0);
    },
    [a],
  );

  const onPointerUp = useCallback(() => {
    if (mode.current === 'none') return;
    mode.current = 'none';
    setDragging(false);
    a.invalidate(1);
  }, [a]);

  const onWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const wrap = a.wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      const factor = Math.exp(-e.deltaY * 0.0016);
      a.setView((v) => {
        const zoom = Math.min(3, Math.max(0.35, v.zoom * factor));
        const k = 1 - zoom / v.zoom;
        return { zoom, panX: v.panX + (cx - v.panX) * k, panY: v.panY + (cy - v.panY) * k };
      });
      a.invalidate(0);
    },
    [a],
  );

  return { onPointerDown, onPointerMove, onPointerUp, onWheel, dragging };
}
