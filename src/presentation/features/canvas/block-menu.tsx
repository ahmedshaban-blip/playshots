import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import type { Studio } from '../../state/use-studio.ts';
import { runsOf } from '../../../domain/rules/text-runs.ts';
import { retextRuns } from '../../../domain/rules/run-edits.ts';
import { isBlockLocked, toggleBlockLock } from '../../../domain/rules/block-lock.ts';
import { readCopy } from './text-selection.ts';
import { brandTheme } from '../../../domain/rules/brand.ts';
import { otherLangOf } from '../../../domain/rules/translate.ts';
import { AlignGrid } from './align-grid.tsx';

/** The submenu mark: drawn, not typed, so it cannot be read as a stray bracket. */
const Chevron = () => (
  <svg className="menu-chev" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5l7 7-7 7" />
  </svg>
);

/**
 * The block menu, behind the pill's three dots.
 *
 * Canva's menu for a text block has thirteen items; this one carries the ones that
 * mean something here - copy, paste, translate, align on the page, lock - in Canva's
 * shape: a 230px popover with 34px rows and the shortcut at the far edge on a wide
 * screen, a bottom sheet with 48px rows on a phone. The side it opens from follows
 * the interface language, so Arabic opens leftwards and English rightwards.
 */
export function BlockMenu({ studio, size, onClose }: { studio: Studio; size: PlaySize; onClose: () => void }) {
  const { lang, t } = useI18n();
  const [align, setAlign] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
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
  const free = block.startsWith('free:');
  const text = block === 'headline'
    ? active.caption
    : free
      ? active.texts?.find((t) => `free:${t.id}` === block)?.text ?? ''
      : block === 'appName' ? brandTheme(studio.theme, studio.settings).appName : brandTheme(studio.theme, studio.settings).tagline;
  const locked = isBlockLocked(active, block);
  // where the translate row would take this block, said on the row itself
  const target = otherLangOf(text) === 'ar' ? 'AR' : 'EN';
  // the name and the tagline are the project's, not the shot's: translating one would
  // rewrite that block on every shot, which is not the block the user picked
  const canTranslate = block === 'headline' || free;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote(t('menuCopied')); } catch { setNote(t('menuCopyDenied')); }
  };
  const paste = async () => {
    try {
      const next = (await navigator.clipboard.readText()).trim();
      if (!next) return;
      if (block === 'headline') studio.updateShot(active.id, { caption: next, runs: retextRuns(runsOf(active), next) });
      else if (free) studio.setText(block, next);
      else studio.commitBrand(block as 'appName' | 'tagline', next);
      onClose();
    } catch { setNote(t('menuPasteDenied')); }
  };
  const translate = async () => {
    setBusy(true);
    await studio.translateBlock(block);
    setBusy(false);
    onClose();
  };
  const lock = () => {
    studio.updateShot(active.id, { lockedBlocks: toggleBlockLock(active, block) });
    onClose();
  };
  return (
    <div ref={box} className={narrow ? 'block-menu sheet' : 'block-menu'} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {align ? (
        <AlignGrid studio={studio} size={size} block={block} record={record} onClose={onClose} />
      ) : (
        <>
          <button type="button" className="menu-row" onClick={() => void copy()}>
            <span className="menu-lbl">{t('menuCopy')}</span>
            <span className="menu-hint">Ctrl C</span>
          </button>
          <button type="button" className="menu-row" onClick={() => void paste()}>
            <span className="menu-lbl">{t('menuPaste')}</span>
            <span className="menu-hint">Ctrl V</span>
          </button>
          {canTranslate ? (
            <button type="button" className={busy ? 'menu-row on' : 'menu-row'} disabled={busy} onClick={() => void translate()}>
              <span className="menu-lbl">{busy ? t('menuTranslating') : t('menuTranslate')}</span>
              <span className="menu-hint">{target}</span>
            </button>
          ) : null}
          {record?.layout ? (
            <button type="button" className="menu-row" onClick={() => setAlign(true)}>
              <span className="menu-lbl">{t('menuAlign')}</span>
              <Chevron />
            </button>
          ) : null}
          <button type="button" className="menu-row" onClick={lock} aria-pressed={locked}>
            <span className="menu-lbl">{locked ? t('menuUnlock') : t('menuLock')}</span>
            <span className="menu-hint">{locked ? '✓' : ''}</span>
          </button>
          {note ? <p className="menu-note">{note}</p> : null}
        </>
      )}
    </div>
  );
}
