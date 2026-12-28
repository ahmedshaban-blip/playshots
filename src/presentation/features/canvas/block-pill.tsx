import { useLayoutEffect, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readBlockBox, readHeadlineLayout } from './text-selection.ts';
import { isBlockLocked, toggleBlockLock } from '../../../domain/rules/block-lock.ts';

/** One button, and the gap the pill keeps above the block: Canva's measured sizes. */
const BTN = 32;
const GAP_ABOVE = 20;

const LockIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="10" width="14" height="10" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 7-2.6" />
  </svg>
);
const SparkIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4l1.8 4.6L18 10l-4.2 1.4L12 16l-1.8-4.6L6 10l4.2-1.4z" />
  </svg>
);

/**
 * The pill above the selected block.
 *
 * Canva floats a small bar over the block it belongs to - 32px buttons, no gaps,
 * white, stadium, 20px above the block's top edge, centred on it - and this is that
 * bar. It is the only control the app name and the tagline have: the property bar is
 * the headline's.
 *
 * The order follows the interface language, not the design's script: Arabic reads
 * right to left, so the first button is the rightmost one and the bar mirrors.
 */
export function BlockPill({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const { lang, t } = useI18n();
  const block = studio.selected;
  const active = studio.active;
  const wrap = stage.wrapRef.current;
  // The pill hangs off the frame the user sees, measured after it is laid out: the
  // frame is the column widened to hold the ink, and repeating that rule here is how
  // the pill ended up 2px off it. One box, read from the one element that draws it.
  const [anchor, setAnchor] = useState<{ top: number; left: number; right: number } | null>(null);
  useLayoutEffect(() => {
    const frame = document.querySelector('.sel-frame');
    const stageEl = stage.wrapRef.current;
    if (!frame || !stageEl) return;
    const f = frame.getBoundingClientRect();
    const w = stageEl.getBoundingClientRect();
    setAnchor({ top: f.top - w.top, left: f.left - w.left, right: f.right - w.left });
  }, [block, stage.view.zoom, stage.view.panX, stage.view.panY, size.key, studio.active?.id]);
  const layout = block === 'headline' ? readHeadlineLayout() : null;
  const ink = block && block === 'headline' ? layout?.tight ?? layout?.box ?? null : block ? readBlockBox(block) : null;
  if (!block || !active || !wrap || !ink || !anchor) return null;
  const locked = isBlockLocked(active, block);
  const busy = studio.suggest.suggesting === active.id;
  // the headline is the only block the copy generator writes
  const canSuggest = block === 'headline';
  const width = BTN * (canSuggest ? 2 : 1);
  const left = Math.min(Math.max(anchor.left + (anchor.right - anchor.left) / 2 - width / 2, 4), Math.max(4, wrap.clientWidth - width - 4));
  // 20px above the block is the rule, but a block at the very top of the stage has no
  // 52px to give: the gap shrinks to what the stage has, and when even that is gone
  // the pill sits on the block's top edge rather than leaving the stage.
  const room = anchor.top - 4;
  const gap = Math.min(GAP_ABOVE, Math.max(0, room - BTN));
  const top = Math.max(4, anchor.top - gap - BTN);
  return (
    <div
      className="block-pill"
      style={{ left, top, width }}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {canSuggest ? (
        <button type="button" className="block-pill-btn" title={t('suggest')} disabled={busy}
          onClick={() => { if (!busy) void studio.suggest.suggestOne(active.id, studio.shots.map((s) => s.badge).filter(Boolean)); }}>
          {busy ? <span className="block-pill-busy">…</span> : <SparkIcon />}
        </button>
      ) : null}
      <button
        type="button"
        className={locked ? 'block-pill-btn on' : 'block-pill-btn'}
        title={locked ? t('pillUnlock') : t('pillLock')}
        aria-pressed={locked}
        onClick={() => studio.updateShot(active.id, { lockedBlocks: toggleBlockLock(active, block) })}
      >
        <LockIcon />
      </button>
    </div>
  );
}
