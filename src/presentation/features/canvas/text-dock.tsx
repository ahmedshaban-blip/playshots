import { useEffect, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import { toHex } from '../../../render/palette.ts';
import { STORE_MIN_PT, storeReadability } from '../../../domain/rules/store-preview.ts';
import { scaleForTarget, stepped } from '../../../domain/rules/text-scale.ts';
import { measureInkHeight } from '../../../render/text-metrics.ts';
import type { Studio } from '../../state/use-studio.ts';
import { usePalette } from '../../state/use-palette.ts';
import type { StageApi } from './use-stage-view.ts';
import { readCopy, readHeadlineLayout } from './text-selection.ts';
import { runsOf, runsText } from '../../../domain/rules/text-runs.ts';
import { applyToRange, runAt, wordRange } from '../../../domain/rules/run-edits.ts';
import type { TextRun } from '../../../domain/model/types.ts';

/**
 * The editing dock: one compact bar at the bottom edge of the stage.
 *
 * The floating bar it replaces was as wide as the design and covered the mockup
 * it was editing. This one is a fixed 44px row that scrolls sideways when it has
 * to, and it lifts itself when the keyboard covers the bottom of the stage, so
 * it is never under the thumb or off the screen.
 *
 * It shows one size: the size the glyphs are actually drawn at. The store
 * readability number lives in the store preview, where it belongs, and only
 * colours this value when it falls under the floor.
 */
export function TextDock({ studio, stage, size, onDone }: { studio: Studio; stage: StageApi; size: PlaySize; onDone: () => void }) {
  const { t } = useI18n();
  const [lift, setLift] = useState(0);
  const palette = usePalette(studio.settings.icon, studio.theme);
  const layout = readHeadlineLayout();
  const record = readCopy();

  // visualViewport, not window.innerHeight: only the visual viewport knows how
  // much of the stage the keyboard is sitting on.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const measure = () => {
      const wrap = stage.wrapRef.current;
      if (!wrap) return;
      const bottom = wrap.getBoundingClientRect().bottom;
      setLift(Math.max(0, Math.round(bottom - (vv.height + vv.offsetTop))));
    };
    measure();
    vv.addEventListener('resize', measure);
    vv.addEventListener('scroll', measure);
    return () => {
      vv.removeEventListener('resize', measure);
      vv.removeEventListener('scroll', measure);
    };
  }, [stage.wrapRef]);

  // the dock's controls are the headline's: size, weight, colour and the column
  if (!layout || !record || studio.selected !== 'headline' || !studio.active) return null;

  // The dock works on the piece the field has selected, or on the whole block
  // when nothing is selected - which is exactly what it did before the block had
  // pieces. Every number it shows is the one the glyphs are drawn at.
  const runs = runsOf(studio.active);
  const piece = studio.runRange && studio.selected === 'headline' ? wordRange(runs, studio.runRange.from, studio.runRange.to) : null;
  const pieceRun = piece ? runAt(runs, piece.from) : null;
  const applyPiece = (patch: Partial<Omit<TextRun, 'text'>>) => {
    if (!piece || !studio.active) return;
    const next = applyToRange(runs, piece.from, piece.to, patch);
    studio.updateShot(studio.active.id, { runs: next, caption: runsText(next) });
  };
  const clampScale = (scale: number) => Math.min(2.5, Math.max(0.4, Math.round(scale * 1000) / 1000));
  const pieceScale = pieceRun?.scale ?? 1;

  const px = piece ? Math.round(layout.size * pieceScale) : layout.size;
  const ink = measureInkHeight(studio.active.caption, studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
  const read = storeReadability(size, studio.theme, ink);
  const capped = piece ? pieceScale >= 2.5 : !layout.needsWider && layout.size >= layout.maxFit - 0.5;
  const atFloor = piece ? pieceScale <= 0.4 : layout.size <= layout.floor + 0.5;
  const ask = (target: number) => scaleForTarget(studio.theme.headlineScale, layout.base, target);
  const widen = () => {
    const baseWidth = record.column?.baseWidth ?? layout.widenTo;
    const share = Math.max(0.35, layout.widenTo / Math.max(1, baseWidth));
    studio.updateShot(studio.active!.id, { columnWidth: Math.round(share * 1000) / 1000 });
  };
  const bold = piece ? (pieceRun?.weight ?? 0) >= 900 : (studio.theme.headlineWeight ?? 0) >= 900;
  const colors = [
    { key: 'ink', value: palette.ink, label: t('swPrimary') },
    { key: 'primary', value: palette.primary, label: t('swPrimary') },
    { key: 'accent', value: palette.accent ?? palette.primarySoft, label: t('swAccent') },
    { key: 'white', value: '#ffffff', label: 'white' },
  ];
  // the dot that is on: the piece's own colour when a piece is selected
  const toneHex = (tone: string | undefined): string => {
    if (!tone || tone === 'ink') return toHex(palette.ink);
    if (tone === 'accent') return toHex(palette.accent ?? palette.primarySoft);
    return tone;
  };
  const current = (piece ? toneHex(pieceRun?.tone) : studio.theme.headlineColor || palette.ink).toLowerCase();

  return (
    <div className="dock" style={{ bottom: 8 + lift }} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.preventDefault()}>
      <button type="button" className="dock-done" onClick={onDone}>
        ✓ {t('tbDone')}
      </button>
      <span className="dock-sep" />
      {piece ? (
        <span className="dock-note" title={t('textSelected')}>
          {t('textSelected')}
        </span>
      ) : null}
      <button
        type="button"
        className={bold ? 'dock-btn on' : 'dock-btn'}
        title={t('tbBold')}
        onClick={() => (piece ? applyPiece({ weight: bold ? 500 : 900 }) : studio.patchTheme({ headlineWeight: bold ? 500 : 900 }))}
      >
        B
      </button>
      <span className="dock-sep" />
      <button
        type="button"
        className="dock-btn"
        disabled={atFloor}
        title={t('tbSmaller')}
        onClick={() => (piece ? applyPiece({ scale: clampScale(pieceScale * 0.9) }) : studio.patchTheme({ headlineScale: ask(stepped(px, -1)) }))}
      >
        −
      </button>
      <span className={read.pt < STORE_MIN_PT ? 'dock-size under' : 'dock-size'} dir="ltr" title={t('previewReadCard')}>
        {px}
        <small>px</small>
      </span>
      <button
        type="button"
        className="dock-btn"
        disabled={capped}
        title={capped ? t('tbMaxWhy') : t('tbBigger')}
        onClick={() => (piece ? applyPiece({ scale: clampScale(pieceScale * 1.1) }) : studio.patchTheme({ headlineScale: ask(stepped(px, 1)) }))}
      >
        +
      </button>
      {layout.needsWider ? (
        layout.cannotFit ? (
          <span className="dock-note" title={t('tbShortenWhy')}>
            {t('tbShorten')}
          </span>
        ) : (
          <button type="button" className="dock-widen" title={t('tbWidenWhy')} onClick={widen}>
            {t('tbWiden')}
          </button>
        )
      ) : null}
      <span className="dock-sep" />
      {colors.map((c) => (
        <button
          key={c.key}
          type="button"
          className={current === toHex(c.value).toLowerCase() ? 'dock-dot on' : 'dock-dot'}
          style={{ background: c.value }}
          title={c.label}
          onClick={() => (piece ? applyPiece({ tone: c.key === 'ink' ? 'ink' : toHex(c.value) }) : studio.patchTheme({ headlineColor: toHex(c.value) }))}
        />
      ))}
    </div>
  );
}
