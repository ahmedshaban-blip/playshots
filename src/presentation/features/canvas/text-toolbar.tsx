import { useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import { toHex } from '../../../render/palette.ts';
import { STORE_MIN_PT, storeReadability } from '../../../domain/rules/store-preview.ts';
import { scaleForTarget, stepped } from '../../../domain/rules/text-scale.ts';
import { measureInkHeight } from '../../../render/text-metrics.ts';
import type { Studio } from '../../state/use-studio.ts';
import { usePalette } from '../../state/use-palette.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineLayout } from './text-selection.ts';

/** The floating bar over a selected headline: weight, size and colour. */
export function TextToolbar({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const { t } = useI18n();
  const barRef = useRef<HTMLDivElement | null>(null);
  const [barW, setBarW] = useState(366);
  const palette = usePalette(studio.settings.icon, studio.theme);
  // The bar is wider than the copy it floats over on a phone, so its own measured
  // width sets how far left it may sit; otherwise its right end runs off the stage.
  useLayoutEffect(() => {
    const w = barRef.current?.offsetWidth;
    if (w && Math.abs(w - barW) > 1) setBarW(w);
  });
  const layout = readHeadlineLayout();
  const wrap = stage.wrapRef.current;
  if (!layout || !wrap || studio.selected !== 'headline') return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(layout.box, tr);
  const above = b.top - 52;
  const style = { top: above > 6 ? above : b.bottom + 10, left: Math.max(6, Math.min(b.left, wrap.clientWidth - barW)) };

  // The drawn size, not the requested one: the composer shrinks the copy until it
  // fits its column, so the number on the bar is the size the eye can see.
  const px = layout.size;
  const ink = measureInkHeight(studio.active?.caption ?? '', studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
  const read = storeReadability(size, studio.theme, ink);
  // The column is full when the glyphs already sit at its ceiling - a property of
  // the copy, not of what was requested. Only then does + have nowhere to go.
  const capped = layout.size >= layout.maxFit - 0.5;
  const atFloor = layout.size <= layout.floor + 0.5;
  // Both buttons work through the drawn size, so a press moves the glyphs even
  // when the request had drifted above the ceiling.
  const ask = (target: number) => scaleForTarget(studio.theme.headlineScale, layout.base, target);
  const bold = (studio.theme.headlineWeight ?? 0) >= 900;
  const colors = [
    { key: 'ink', value: palette.ink, label: t('swPrimary') },
    { key: 'primary', value: palette.primary, label: t('swPrimary') },
    { key: 'accent', value: palette.accent ?? palette.primarySoft, label: t('swAccent') },
    { key: 'white', value: '#ffffff', label: 'white' },
  ];
  const current = (studio.theme.headlineColor || palette.ink).toLowerCase();

  return (
    <div
      ref={barRef}
      className="text-bar"
      style={style}
      // stopPropagation: a press here is not a press on the canvas behind it.
      // preventDefault on mousedown: the tap must not take the focus off the
      // inline editor, or the phone's keyboard closes on every press.
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className={bold ? 'tb-btn on' : 'tb-btn'}
        title={t('tbBold')}
        onClick={() => studio.patchTheme({ headlineWeight: bold ? 500 : 900 })}
      >
        B
      </button>
      <span className="tb-sep" />
      {colors.map((c) => (
        <button
          key={c.key}
          type="button"
          className={current === toHex(c.value).toLowerCase() ? 'tb-dot on' : 'tb-dot'}
          style={{ background: c.value }}
          title={c.label}
          onClick={() => studio.patchTheme({ headlineColor: toHex(c.value) })}
        />
      ))}
      <span className="tb-sep" />
      <button
        type="button"
        className="tb-btn"
        disabled={atFloor}
        title={t('tbSmaller')}
        onClick={() => studio.patchTheme({ headlineScale: ask(stepped(layout.size, -1)) })}
      >
        −
      </button>
      <span className="tb-size" dir="ltr">{px}</span>
      {capped ? (
        // The column is full, so a bigger size would be undone by the fit. The
        // button says so instead of moving a number nothing follows.
        <button type="button" className="tb-btn tb-max" disabled title={t('tbMaxWhy')}>
          MAX
        </button>
      ) : (
        <button
          type="button"
          className="tb-btn"
          title={t('tbBigger')}
          onClick={() => studio.patchTheme({ headlineScale: ask(stepped(layout.size, 1)) })}
        >
          +
        </button>
      )}
      <span className={read.pt < STORE_MIN_PT ? 'tb-pt under' : 'tb-pt'} dir="ltr" title={t('previewReadCard')}>
        {read.pt.toFixed(1)}pt
      </span>
      <button type="button" className="tb-done" onClick={() => studio.setSelected(null)}>
        ✓ {t('tbDone')}
      </button>
    </div>
  );
}
