import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Studio } from '../../state/use-studio.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { useStageGestures } from './use-stage-gestures.ts';
import { emptyShot } from '../../state/shot-factory.ts';
import type { StageApi } from './use-stage-view.ts';
import { TextInput } from './text-input.tsx';
import { LineInput } from './line-input.tsx';
import { FreeInput } from './free-input.tsx';
import { SelectionFrame } from './selection-frame.tsx';
import { TextDock } from './text-dock.tsx';
import { BlockPill } from './block-pill.tsx';
import { isBlockLocked } from '../../../domain/rules/block-lock.ts';
import { StageNotice } from './stage-notice.tsx';
import { useStageEditing } from './use-stage-editing.ts';
import { blockUnder, readBlockBox, readCopy, readHeadlineLayout } from './text-selection.ts';
import { shotBlocks } from '../../../domain/model/blocks.ts';
import { brandTheme } from '../../../domain/rules/brand.ts';
import { canDrag } from '../../../domain/rules/tap-rule.ts';
import type { BlockId } from '../../../domain/rules/text-runs.ts';
import { boxToStage, pointToDesign, stageTransform, type Box } from '../../../domain/rules/stage-transform.ts';

export function CanvasStage({ studio, stage, editingRef }: { studio: Studio; stage: StageApi; editingRef: React.RefObject<BlockId | null> }) {
  const { t } = useI18n();
  const size = sizeByKey(studio.sizeKey);
  const active = studio.active;
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const editing = useStageEditing(studio, stage, size, fieldRef);
  const [notice, setNotice] = useState('');

  const gestures = useStageGestures({
    size,
    shot: active ?? emptyShot(''),
    theme: studio.theme,
    view: stage.view,
    setView: stage.setView,
    wrapRef: stage.wrapRef,
    scale: stage.scale,
    onShot: (patch) => {
      if (active) studio.updateShot(active.id, patch);
    },
    invalidate: stage.invalidate,
    reset: stage.reset,
    block: studio.selected,
    // the selected block's own place: the copy's offsets for the layout's blocks, the
    // free block's own x/y for text the shot holds
    offset: (() => {
      const sel = studio.selected;
      if (!sel || !active) return undefined;
      const free = sel.startsWith('free:') ? active.texts?.find((t) => `free:${t.id}` === sel) : null;
      return free ? { x: free.x, y: free.y } : { x: active.textX ?? 0, y: active.textY ?? 0 };
    })(),
    onMove: (x, y) => {
      if (studio.selected) studio.moveBlock(studio.selected, x, y);
    },
    absolute: studio.selected?.startsWith('free:') ?? false,
  });

  /**
   * The press, in design pixels, the block it landed on, and the layout that says
   * where the copy is. Every text element answers to the same tap: the smallest
   * painted box under the finger wins, so a tap on the name never selects the
   * headline's column behind it.
   */
  const hit = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const wrap = stage.wrapRef.current;
    if (!wrap || !active) return null;
    const rect = wrap.getBoundingClientRect();
    const tr = stageTransform({
      cw: wrap.clientWidth,
      ch: wrap.clientHeight,
      size,
      zoom: stage.view.zoom,
      panX: stage.view.panX,
      panY: stage.view.panY,
    });
    let point = pointToDesign(event.clientX - rect.left, event.clientY - rect.top, tr);
    // A turned block is hit in its own frame: the tap is turned back about the
    // block's pivot before it is tested against the boxes, which are axis-aligned.
    const turned = readCopy();
    if (turned?.rotate && turned.pivot) {
      const a = (-turned.rotate * Math.PI) / 180;
      const dx = point.x - turned.pivot.x;
      const dy = point.y - turned.pivot.y;
      point = { x: turned.pivot.x + dx * Math.cos(a) - dy * Math.sin(a), y: turned.pivot.y + dx * Math.sin(a) + dy * Math.cos(a) };
    }
    const layout = readHeadlineLayout();
    // Every block the shot draws is a candidate, taken from the block list rather
    // than from a list written here: the headline is tapped on its column, which is
    // where the copy may wrap, and the name and the tagline on the ink they cover.
    // The ids come from the block list; whether a block has anything to tap is the
    // painted box's answer, not the model's: a block with no ink has no box, and a
    // box is what a finger can land on.
    const candidates: { block: BlockId; box: Box }[] = [];
    // The blocks are read through the branded theme - the one the painter draws - or
    // a name that lives in the settings rather than the theme has no box to tap.
    for (const drawn of shotBlocks(active, brandTheme(studio.theme, studio.settings))) {
      // a deleted block is not on the page, so nothing there is tappable
      if (!drawn.visible) continue;
      const box = drawn.id === 'headline' ? layout?.box ?? null : readBlockBox(drawn.id);
      if (box) candidates.push({ block: drawn.id, box });
    }
    const block = blockUnder(point, candidates);
    if (!block || !layout) return null;
    const box = candidates.find((c) => c.block === block)!.box;
    return { point, layout, block, box };
  };

  const leave = () => {
    setNotice('');
    editing.clear();
  };

  // A press outside the text used to end the edit on the press itself. On a phone
  // every scroll and every pan also starts with a press on the canvas, so the
  // keyboard closed and the selection went with it the moment the user tried to
  // look around. The leave now waits for the release and only counts if the
  // pointer stayed put: a tap dismisses, a drag does not.
  const pendingLeave = useRef<{ x: number; y: number } | null>(null);
  const TAP_SLOP_PX = 8;

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const at = hit(event);
    if (editing.mode === 'edit') {
      // the field covers the copy, so a press here is a press outside it. The
      // press must not move the focus either: the browser blurs the field on a
      // press by default, and a blur is the keyboard closing.
      event.preventDefault();
      if (!at) pendingLeave.current = { x: event.clientX, y: event.clientY };
      return;
    }
    if (!at) {
      pendingLeave.current = { x: event.clientX, y: event.clientY };
      gestures.onPointerDown(event);
      return;
    }
    if (active && at.block !== null && isBlockLocked(active, at.block)) {
      // a locked block still selects - the pill is where it is unlocked - but it does
      // not move, resize or open for editing
      studio.setSelected(at.block);
      return;
    }
    editing.press(event, at.point, at.layout, at.block);
    // In block mode the text is an object: a drag from here moves the block, and a
    // tap that opened the field must not also start a move.
    // The drag keeps the block on the page by its own box: a block the user added
    // has its own, and clamping it to the frame that was tapped threw it across the
    // page the moment the finger moved.
    const dragBox = at.block.startsWith('free:') ? readBlockBox(at.block) ?? at.box : at.box;
    // Only the copy and the blocks the shot holds are placed by the user. The name and
    // the tagline are the lockup's, laid out with the icon: a drag on one used to move
    // the headline behind it, which is worse than not moving at all.
    const draggable = canDrag(at.block);
    if (editing.modeRef.current !== 'edit' && draggable) gestures.beginCopy(event, dragBox);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (editing.mode !== 'edit') gestures.onPointerMove(event);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    gestures.onPointerUp(event);
    editing.release();
    const pressed = pendingLeave.current;
    pendingLeave.current = null;
    if (pressed && Math.abs(event.clientX - pressed.x) < TAP_SLOP_PX && Math.abs(event.clientY - pressed.y) < TAP_SLOP_PX) leave();
  };

  const { onWheel } = gestures;
  useEffect(() => {
    const canvas = stage.canvasRef.current;
    if (!canvas) return;
    const listener = (e: WheelEvent) => onWheel(e);
    canvas.addEventListener('wheel', listener, { passive: false });
    return () => canvas.removeEventListener('wheel', listener);
  }, [onWheel, stage.canvasRef]);

  const selected = studio.selected !== null;
  // The copy is cut when the layout had to drop lines to fit the column. The dock
  // says why; this mark says it on the design itself, so a clipped block cannot be
  // exported without the user having seen it.
  const overflow = (() => {
    const record = readCopy();
    const wrap = stage.wrapRef.current;
    if (!(record?.cannotFit || record?.clipped) || !wrap || !record.layout) return null;
    const tr = stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: stage.view.zoom, panX: stage.view.panX, panY: stage.view.panY });
    const box = boxToStage(record.layout.tight ?? record.layout.box, tr);
    return { left: box.right - 9, top: box.bottom - 9 };
  })();
  // On a phone the property bar is a sheet over the bottom edge instead of a row
  // in the stage: a row eats the stage permanently, and the design is the thing
  // the user came for. The sheet rises when a text block is selected or edited
  // and the canvas keeps the height it had before the bar existed.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  const editingNow = editing.mode === 'edit';
  const editingBlock = editingNow ? editing.block : null;

  const sheetOpen = narrow && !!active && studio.selected === 'headline';

  /**
   * Nothing scrolls while the keyboard is up.
   *
   * On a phone the browser answers a focused field by scrolling the page to it,
   * and the keyboard then covers what the scroll exposed. The page is held still
   * for as long as the edit lasts - the document and every scroll container above
   * the canvas - and put back where it was on the way out.
   */
  useEffect(() => {
    if (!narrow || editing.mode !== 'edit') return;
    const wrap = stage.wrapRef.current;
    const y = window.scrollY;
    const locks: { el: HTMLElement; overflow: string }[] = [];
    const lock = (el: HTMLElement) => {
      locks.push({ el, overflow: el.style.overflow });
      el.style.overflow = 'hidden';
    };
    lock(document.documentElement);
    if (document.body) lock(document.body);
    let el = wrap?.parentElement ?? null;
    while (el && el !== document.body) {
      if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) lock(el);
      el = el.parentElement;
    }
    return () => {
      for (const l of locks) l.el.style.overflow = l.overflow;
      if (window.scrollY !== y) window.scrollTo(0, y);
    };
  }, [narrow, editing.mode, stage.wrapRef]);

  /**
   * The stage gives way to the keyboard.
   *
   * On a phone the keyboard covers the bottom of the layout viewport, and the
   * stage keeps its full height underneath it: the design stays fitted to a box
   * the user cannot see, so the copy being edited sits behind the keyboard. The
   * visual viewport is the only thing that knows how much is covered, so while it
   * is shorter than the window the stage is pinned to the visible height, and the
   * stage's own ResizeObserver re-fits the design into what is left.
   */
  useEffect(() => {
    const wrap = stage.wrapRef.current;
    const vv = window.visualViewport;
    if (!wrap || !vv) return;
    const apply = () => {
      const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      // the phone sheet rides on the bottom edge of what the keyboard leaves visible
      document.documentElement.style.setProperty('--kb-inset', `${covered}px`);
      if (covered < 120) {
        wrap.style.height = '';
        wrap.style.flex = '';
        return;
      }
      const top = wrap.getBoundingClientRect().top;
      // The sheet sits over the bottom edge, so the canvas stops at its top edge
      // rather than behind it: what is pinned is the height that is actually
      // visible between the top of the canvas and the top of the sheet.
      const sheet = document.querySelector('.dock-sheet');
      const sheetH = sheet ? Math.round(sheet.getBoundingClientRect().height) : 0;
      // The canvas area is a growing flex item, so a height alone would be
      // overridden by flex-grow and the stage would keep its full height behind
      // the keyboard. Pinning the basis stops it growing back.
      wrap.style.flex = '0 0 auto';
      // vv.offsetTop is the part of the layout viewport scrolled out of sight above
      // the keyboard's window: what is visible runs from there to vv's bottom edge.
      wrap.style.height = `${Math.max(200, Math.round(vv.height + vv.offsetTop - Math.max(0, top) - sheetH))}px`;
    };
    apply();
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    return () => {
      wrap.style.height = '';
      wrap.style.flex = '';
      document.documentElement.style.removeProperty('--kb-inset');
      vv.removeEventListener('resize', apply);
      vv.removeEventListener('scroll', apply);
    };
  }, [stage.wrapRef, sheetOpen]);

  // The canvas must stop drawing the glyphs while the field is the visible text,
  // and it must do that before the field appears, or one frame shows both.
  useEffect(() => {
    editingRef.current = editingBlock;
    stage.invalidate(1);
  }, [editingBlock, editingRef, stage]);

  const dock = active && selected ? <TextDock studio={studio} size={size} onDone={leave} /> : null;

  return (
    <div className="stage" data-drag={gestures.dragging} data-mode={editing.mode} onDoubleClick={() => {
        if (editing.modeRef.current !== 'edit') stage.reset();
      }}>
      {sheetOpen && dock ? createPortal(
        <div className="dock-sheet">
          <span className="dock-sheet-grip" />
          {dock}
        </div>,
        document.body,
      ) : null}
      <div className="stage-body" ref={stage.wrapRef}>
      <canvas
        ref={stage.canvasRef}
        className="stage-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      {(() => {
        // the lines a dragged block lines up with: the page's margins and centre,
        // and the other text blocks' edges and centres
        const wrap = stage.wrapRef.current;
        if (!gestures.guides.length || !wrap) return null;
        const tr = stageTransform({ cw: wrap.clientWidth, ch: wrap.clientHeight, size, zoom: stage.view.zoom, panX: stage.view.panX, panY: stage.view.panY });
        const page = boxToStage({ left: 0, top: 0, right: size.w, bottom: size.h }, tr);
        const s = (page.right - page.left) / size.w;
        return gestures.guides.map((g) => (
          <span
            key={`${g.axis}${Math.round(g.at)}`}
            className="align-guide"
            style={
              g.axis === 'x'
                ? { left: page.left + g.at * s, top: page.top, width: 1, height: page.bottom - page.top }
                : { left: page.left, top: page.top + g.at * s, width: page.right - page.left, height: 1 }
            }
          />
        ));
      })()}
      {active && selected ? <SelectionFrame studio={studio} stage={stage} size={size} onNotice={setNotice} /> : null}
      {active && selected ? <BlockPill studio={studio} stage={stage} size={size} /> : null}
      {active && editingBlock === 'headline' ? <TextInput studio={studio} stage={stage} size={size} fieldRef={fieldRef} /> : null}
      {active && (editingBlock === 'appName' || editingBlock === 'tagline') ? (
        <LineInput studio={studio} stage={stage} size={size} block={editingBlock} fieldRef={fieldRef} onDone={leave} />
      ) : null}
      {active && editingBlock?.startsWith('free:') ? (
        <FreeInput studio={studio} stage={stage} size={size} block={editingBlock} fieldRef={fieldRef} onDone={leave} />
      ) : null}
      {!narrow ? dock : null}
      {active && overflow ? (
        <span className="overflow-mark" title={t('tbShortenWhy')} style={{ left: overflow.left, top: overflow.top }}>
          !
        </span>
      ) : null}
      <StageNotice text={notice} />
      {active && !selected ? (
        <div className="stage-hint">
          <span>{t('hint')}</span>
        </div>
      ) : null}
      {active ? null : (
        <div className="empty-stage">
          <div className="glyph">🖼️</div>
          <b>{t('emptyTitle')}</b>
          <p>{t('emptyBody')}</p>
        </div>
      )}
      </div>
    </div>
  );
}
