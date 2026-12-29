import { useCallback, useRef, useState } from 'react';
import type { PlaySize, Shot, StudioTheme } from '../../../domain/model/types.ts';
import { clampOffset, geometry } from '../../../domain/rules/layout.ts';
import { pinchFactor, zoomAround } from '../../../domain/rules/zoom.ts';
import { snapToGuides, type Guide } from '../../../domain/rules/align-guides.ts';
import type { BlockId } from '../../../domain/rules/text-runs.ts';
import { readCopy } from './text-selection.ts';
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
  invalidate: (quality?: number, interactive?: boolean) => void;
  reset: () => void;
  /** the block a drag is moving, so the guides skip it when they look for peers */
  block: BlockId | null;
  /** the selected block's own place, in the same units the drag writes back */
  offset?: { x: number; y: number };
  /** where the drag puts the block: the shot's copy, or a block the shot holds */
  onMove?: (x: number, y: number) => void;
  /** the block is written in page pixels, not as an offset from the copy's column */
  absolute?: boolean;
}

type Mode = 'none' | 'phone' | 'pan' | 'pinch' | 'copy';

export function useStageGestures(a: Args) {
  const mode = useRef<Mode>('none');
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0, panX: 0, panY: 0, textX: 0, textY: 0 });
  // the copy block's painted box, for keeping a moved block inside the canvas
  const copyBox = useRef<{ left: number; top: number; right: number; bottom: number } | null>(null);
  const pinch = useRef({ dist: 1, view: { zoom: 1, panX: 0, panY: 0 }, midX: 0, midY: 0 });
  const [dragging, setDragging] = useState(false);
  // the lines the dragged block is lined up with, drawn while the finger is down
  const [guides, setGuides] = useState<Guide[]>([]);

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

  /**
   * A drag that started on the copy block moves the block.
   *
   * In block mode the text is an object: dragging it moves it, and it never
   * selects characters - that is what a second tap is for. The move is 1:1 with
   * the finger through the stage scale, and the block is kept inside the canvas.
   */
  const beginCopy = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, box: { left: number; top: number; right: number; bottom: number }) => {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      e.currentTarget.setPointerCapture(e.pointerId);
      copyBox.current = box;
      mode.current = 'copy';
      start.current = {
        x: e.clientX,
        y: e.clientY,
        offsetX: a.shot.offsetX,
        offsetY: a.shot.offsetY,
        panX: a.view.panX,
        panY: a.view.panY,
        textX: a.offset?.x ?? a.shot.textX ?? 0,
        textY: a.offset?.y ?? a.shot.textY ?? 0,
      };
      setDragging(true);
    },
    [a.shot, a.view],
  );

  const beginPinch = useCallback(() => {
    const [one, two] = [...pointers.current.values()];
    if (!one || !two) return;
    pinch.current = {
      dist: Math.hypot(one.x - two.x, one.y - two.y) || 1,
      view: { zoom: a.view.zoom, panX: a.view.panX, panY: a.view.panY },
      midX: (one.x + two.x) / 2,
      midY: (one.y + two.y) / 2,
    };
    mode.current = 'pinch';
    setDragging(true);
  }, [a.view]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) return beginPinch();
      if (pointers.current.size > 2) return;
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
        textX: a.offset?.x ?? a.shot.textX ?? 0,
        textY: a.offset?.y ?? a.shot.textY ?? 0,
      };
      setDragging(true);
    },
    [a.size, a.shot, a.theme, a.view, toDesign, beginPinch],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (mode.current === 'none') return;

      if (mode.current === 'pinch') {
        const [one, two] = [...pointers.current.values()];
        if (!one || !two) return;
        const rect = a.wrapRef.current?.getBoundingClientRect();
        const midX = (one.x + two.x) / 2;
        const midY = (one.y + two.y) / 2;
        const cx = midX - (rect?.left ?? 0) - (rect?.width ?? 0) / 2;
        const cy = midY - (rect?.top ?? 0) - (rect?.height ?? 0) / 2;
        const factor = pinchFactor(pinch.current.dist, Math.hypot(one.x - two.x, one.y - two.y));
        const next = zoomAround(pinch.current.view, factor, cx, cy);
        a.setView({ zoom: next.zoom, panX: next.panX + (midX - pinch.current.midX), panY: next.panY + (midY - pinch.current.midY) });
        a.invalidate(0);
        return;
      }

      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      if (mode.current === 'copy') {
        const scale = a.scale || 1;
        const pad = Math.round(a.size.w * 0.028);
        const box = copyBox.current;
        let nx = start.current.textX + dx / scale;
        let ny = start.current.textY + dy / scale;
        let next: Guide[] = [];
        if (box) {
          // A block the user added is written where it stands, so the page's bounds
          // are the block's own: the copy's column is not in this number at all.
          const w = box.right - box.left;
          const h = box.bottom - box.top;
          const clamp = () => {
            if (a.absolute) {
              nx = Math.min(a.size.w - pad - w, Math.max(pad, nx));
              ny = Math.min(a.size.h - pad - h, Math.max(pad, ny));
              return;
            }
            nx = Math.min(a.size.w - pad - box.right, Math.max(pad - box.left, nx));
            ny = Math.min(a.size.h - pad - box.bottom, Math.max(pad - box.top, ny));
          };
          clamp();
          // the block lines up with the page and with the other text blocks: the
          // pull is measured on the box where the finger put it, so the guide and
          // the block agree, and the threshold is six screen pixels at any zoom
          const sx = a.absolute ? nx - box.left : nx - start.current.textX;
          const sy = a.absolute ? ny - box.top : ny - start.current.textY;
          const moved = {
            left: box.left + sx,
            right: box.right + sx,
            top: box.top + sy,
            bottom: box.bottom + sy,
          };
          const peers = Object.entries(readCopy()?.blocks ?? {})
            .filter(([id]) => id !== a.block)
            .map(([, b]) => b)
            .filter((b): b is { left: number; top: number; right: number; bottom: number } => !!b);
          const snap = snapToGuides({ box: moved, others: peers, size: a.size, pad, threshold: 6 / scale });
          nx += snap.left - moved.left;
          ny += snap.top - moved.top;
          next = snap.guides;
          clamp();
        }
        setGuides(next);
        if (a.onMove) a.onMove(nx, ny);
        else a.onShot({ textX: Math.round(nx), textY: Math.round(ny) });
        a.invalidate(0.5, true);
        return;
      }
      if (mode.current === 'phone') {
        const scale = (a.scale || 1) * a.size.w;
        const vscale = (a.scale || 1) * a.size.h;
        a.onShot({
          offsetX: clampOffset(start.current.offsetX + dx / scale),
          offsetY: clampOffset(start.current.offsetY + dy / vscale),
        });
        a.invalidate(0.5, true);
        return;
      }
      a.setView((v) => ({ ...v, panX: start.current.panX + dx, panY: start.current.panY + dy }));
      a.invalidate(0);
    },
    [a],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      pointers.current.delete(e.pointerId);
      if (mode.current === 'none') return;
      if (pointers.current.size >= 2) return beginPinch();
      mode.current = 'none';
      setDragging(false);
      setGuides([]);
      a.invalidate(1, false);
    },
    [a, beginPinch],
  );

  // A native listener, not React's onWheel: React registers wheel as passive, so
  // preventDefault there does nothing and a trackpad pinch (ctrl+wheel) zooms the
  // page under the canvas instead of only the canvas.
  const onWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      const wrap = a.wrapRef.current;
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      const factor = Math.exp(-e.deltaY * 0.0016);
      a.setView((v) => zoomAround(v, factor, cx, cy));
      a.invalidate(0);
    },
    [a],
  );

  return { onPointerDown, onPointerMove, onPointerUp, onWheel, beginCopy, dragging, guides };
}
