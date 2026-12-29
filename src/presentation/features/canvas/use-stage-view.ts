import { useCallback, useEffect, useRef, useState } from 'react';
import { compose, type ComposeArgs } from '../../../render/canvas/compose.ts';
import { clampPan } from '../../../domain/rules/zoom.ts';

export interface StageView {
  zoom: number;
  panX: number;
  panY: number;
}

export interface StageApi {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  view: StageView;
  setView: React.Dispatch<React.SetStateAction<StageView>>;
  zoomPct: number;
  scale: number;
  invalidate: (quality?: number, interactive?: boolean) => void;
  reset: () => void;
  /** Bumped when a paint leaves the drawn headline somewhere new. */
  drawnSeq: number;
}

const FULL = 1;
export const REUSE = 0;

/** Owns the composited design canvas and blits it to screen on a rAF budget. */
export function useStageView(getArgs: () => ComposeArgs | null, deps: unknown[]): StageApi {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const designRef = useRef<HTMLCanvasElement | null>(null);
  const argsRef = useRef<() => ComposeArgs | null>(getArgs);
  const qualityRef = useRef(FULL);
  const interactiveRef = useRef(false);
  const frameRef = useRef(0);
  const [view, setView] = useState<StageView>({ zoom: 1, panX: 0, panY: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  argsRef.current = getArgs;

  const scaleRef = useRef(1);
  // The overlays read the composer's own record of what it drew (`__copy`), and
  // that record is written during the paint. A press changes state first and the
  // paint lands a frame later, so without this the bar would show the previous
  // frame's number - which reads as "the button did nothing".
  const drawnRef = useRef('');
  const [drawnSeq, setDrawnSeq] = useState(0);
  // The number in the toolbar is the design's own scale - how big the poster is on
  // screen as a fraction of its design pixels - because that is the number the
  // editor this follows shows. It used to print the zoom factor, so a design drawn
  // at 36% of its pixels read "100%" and could not be compared with anything.
  const [scalePct, setScalePct] = useState(100);
  const pctRef = useRef(0);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const current = argsRef.current();
    if (!canvas || !wrap) return;
    if (!current) {
      // Nothing to compose: clear the design buffer and the visible canvas. Leaving
      // the previous composition on screen shows a shot that no longer exists.
      if (designRef.current) {
        const d = designRef.current.getContext('2d');
        d?.clearRect(0, 0, designRef.current.width, designRef.current.height);
      }
      const c = canvas.getContext('2d');
      c?.setTransform(1, 0, 0, 1, 0, 0);
      c?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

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

    const quality = qualityRef.current;
    let design = designRef.current;
    if (!design) {
      design = document.createElement('canvas');
      designRef.current = design;
    }
    if (quality > 0) {
    const dw = Math.max(2, Math.round(current.size.w * quality));
    const dh = Math.max(2, Math.round(current.size.h * quality));
    if (design.width !== dw || design.height !== dh) {
      design.width = dw;
      design.height = dh;
    }
    const dctx = design.getContext('2d');
    if (!dctx) return;
    dctx.setTransform(quality, 0, 0, quality, 0, 0);
    compose(dctx, { ...current, interactive: interactiveRef.current });
    }

    const pad = 12 * dpr;
    const fit = Math.min((canvas.width - pad * 2) / current.size.w, (canvas.height - pad * 2) / current.size.h);
    const scale = fit * viewRef.current.zoom;
    scaleRef.current = scale / dpr;
    const pct = Math.max(1, Math.round((scale / dpr) * 100));
    if (pct !== pctRef.current) {
      pctRef.current = pct;
      setScalePct(pct);
    }
    const shown = clampPan(
      viewRef.current,
      (current.size.w * scale) / dpr,
      (current.size.h * scale) / dpr,
      cw,
      ch,
    );
    if (Math.abs(shown.panX - viewRef.current.panX) > 0.5 || Math.abs(shown.panY - viewRef.current.panY) > 0.5) {
      setView(shown);
      viewRef.current = shown;
    }
    const x = canvas.width / 2 - (current.size.w * scale) / 2 + shown.panX * dpr;
    const y = canvas.height / 2 - (current.size.h * scale) / 2 + shown.panY * dpr;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(design, x, y, current.size.w * scale, current.size.h * scale);

    const copy = (globalThis as unknown as { __copy?: { size?: number; headline?: { left: number; top: number; right: number; bottom: number } }[] }).__copy;
    const last = copy?.length ? copy[copy.length - 1] : null;
    const box = last?.headline;
    const signature = last && box
      ? `${last.size}|${Math.round(box.left)},${Math.round(box.top)},${Math.round(box.right)},${Math.round(box.bottom)}`
      : '';
    if (signature !== drawnRef.current) {
      drawnRef.current = signature;
      setDrawnSeq((n) => n + 1);
    }
  }, []);

  const schedule = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      paint();
    });
  }, [paint]);

  const invalidate = useCallback(
    (quality: number = FULL, interactive?: boolean) => {
      qualityRef.current = quality;
      if (interactive !== undefined) interactiveRef.current = interactive;
      schedule();
    },
    [schedule],
  );

  const reset = useCallback(() => setView({ zoom: 1, panX: 0, panY: 0 }), []);

  useEffect(() => {
    invalidate(FULL);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // The view paints itself. A caller that changes the zoom and asks for a paint
  // in the same tick can lose that paint to React's scheduling, and the design
  // then stays at the old zoom while every overlay has already moved: the view is
  // the one thing that always knows it changed.
  useEffect(() => {
    invalidate(FULL);
  }, [invalidate, view.zoom, view.panX, view.panY]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => invalidate(FULL));
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [invalidate]);

  return { canvasRef, wrapRef, view, setView, zoomPct: scalePct, scale: scaleRef.current, invalidate, reset, drawnSeq };
}
