import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import type { Studio } from '../../state/use-studio.ts';
import { runsOf } from '../../../domain/rules/text-runs.ts';
import { retextRuns } from '../../../domain/rules/run-edits.ts';
import { alignX, alignY } from '../../../domain/rules/block-align.ts';
import { readCopy } from './text-selection.ts';

/**
 * The block menu, behind the pill's three dots.
 *
 * Canva's menu for a text block has thirteen items; this one carries the three that
 * mean something here - copy, paste, and aligning the block on the page. The shape is
 * Canva's: a 230px popover with 34px rows and the shortcut at the far edge on a wide
 * screen, and a bottom sheet with 48px rows on a phone. The side it opens from follows
 * the interface language, so Arabic opens leftwards and English rightwards.
 */
export function BlockMenu({ studio, size, onClose }: { studio: Studio; size: PlaySize; onClose: () => void }) {
  const { lang, t } = useI18n();
  const [align, setAlign] = useState(false);
  const [note, setNote] = useState('');
  // a phone gets a sheet, a wide screen a popover: the viewport decides, not the design canvas
  const narrow = typeof window !== 'undefined' && window.innerWidth < 700;
  const box = useRef<HTMLDivElement | null>(null);
  const block = studio.selected;
  const active = studio.active;
  const record = readCopy();
  useEffect(() => {
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [onClose]);
  if (!block || !active) return null;
  const text =
    block === 'headline'
      ? active.caption
      : block.startsWith('free:')
        ? active.texts?.find((t) => `free:${t.id}` === block)?.text ?? ''
        : block === 'appName'
          ? studio.theme.appName
          : studio.theme.tagline;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote(t('menuCopied')); } catch { setNote(t('menuCopyDenied')); }
  };
  const paste = async () => {
    try {
      const next = (await navigator.clipboard.readText()).trim();
      if (!next) return;
      if (block === 'headline') studio.updateShot(active.id, { caption: next, runs: retextRuns(runsOf(active), next) });
      else if (!block.startsWith('free:')) studio.commitBrand(block as 'appName' | 'tagline', next);
      else studio.setText(block, next);
      onClose();
    } catch { setNote(t('menuPasteDenied')); }
  };
  // Aligning the block on the page is the headline's: the name and the tagline are
  // the lockup's, placed by the layout and not the user's to move.
  const col = block === 'headline' ? record?.column : undefined;
  // the headline aligns through its column; a block the user added has its own box
  const canAlign = Boolean(record?.layout) && (block === 'headline' ? Boolean(col) : true);
  const pageW = record?.column?.pageW ?? size.w;
  // the margin the composer keeps, read from its own record so a block the user
  // added aligns to the same edges the copy does
  const padX = record?.column ? pageW - (record.column.safeRight ?? pageW) : 0;
  const place = (where: 'start' | 'middle' | 'end', axis: 'x' | 'y') => {
    if (!record?.layout) return;
    // a block the user added is placed in page pixels: it is already where it says
    if (!col) {
      const box = record.blocks?.[block];
      if (!box) return;
      // alignX/alignY answer with the move; a free block is written where it stands
      if (axis === 'x') studio.moveBlock(block, box.left + alignX(box, pageW, padX, where), box.top);
      else studio.moveBlock(block, box.left, box.top + alignY(box, size.h, padX, where));
      onClose();
      return;
    }
    const b = record.layout.box;
    if (axis === 'x') {
      const dx = alignX(b, pageW, padX, where);
      studio.updateShot(active.id, { textX: Math.round((active.textX ?? 0) + dx) });
    } else {
      // the block's own offset is measured from the column it sits in, so the page
      // target is translated back through that column's top
      const colTop = b.top - (active.textY ?? 0);
      studio.updateShot(active.id, { textY: alignY(b, size.h, padX, where) + Math.round(b.top - colTop) });
    }
    onClose();
  };
  const rows = (
    <>
      <button type="button" className="menu-row" onClick={() => void copy()}>
        <span className="menu-lbl">{t('menuCopy')}</span>
        <span className="menu-hint">Ctrl C</span>
      </button>
      <button type="button" className="menu-row" onClick={() => void paste()}>
        <span className="menu-lbl">{t('menuPaste')}</span>
        <span className="menu-hint">Ctrl V</span>
      </button>
      {canAlign ? (
        <button type="button" className={align ? 'menu-row on' : 'menu-row'} onClick={() => setAlign((v) => !v)}>
          <span className="menu-lbl">{t('menuAlign')}</span>
          <span className="menu-chev" aria-hidden="true">›</span>
        </button>
      ) : null}
      {note ? <p className="menu-note">{note}</p> : null}
    </>
  );
  const grid = (
    <div className="menu-grid">
      {(['start', 'middle', 'end'] as const).map((w) => (
        <button key={`x${w}`} type="button" className="menu-cell" onClick={() => place(w, 'x')}>{t(`menuAlign${w === 'start' ? 'Start' : w === 'middle' ? 'Middle' : 'End'}`)}</button>
      ))}
      {(['start', 'middle', 'end'] as const).map((w) => (
        <button key={`y${w}`} type="button" className="menu-cell" onClick={() => place(w, 'y')}>{t(`menuAlign${w === 'start' ? 'Top' : w === 'middle' ? 'VMiddle' : 'Bottom'}`)}</button>
      ))}
    </div>
  );
  return (
    <div ref={box} className={narrow ? 'block-menu sheet' : 'block-menu'} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {align ? <>{grid}</> : rows}
    </div>
  );
}
