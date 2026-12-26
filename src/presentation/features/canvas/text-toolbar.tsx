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
import { readCopy, readHeadlineLayout } from './text-selection.ts';

/** The floating bar over a selected headline: weight, size, colour and the column. */
export function TextToolbar({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const { t } = useI18n();
  const barRef = useRef<HTMLDivElement | null>(null);
  const [barW, setBarW] = useState(366);
  const palette = usePalette(studio.settings.icon, studio.theme);
  const layout = readHeadlineLayout();
  const record = readCopy();
  const wrap = stage.wrapRef.current;
  useLayoutEffect(() => {
    const w = barRef.current?.offsetWidth;
    if (w && Math.abs(w - barW) > 1) setBarW(w);
  });
  if (!layout || !wrap || !record || studio.selected !== 'headline' || !studio.active) return null;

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

  const px = layout.size;
  const ink = measureInkHeight(studio.active.caption, studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
  const read = storeReadability(size, studio.theme, ink);
  // MAX is only honest when the column is what stops the copy. If even the floor
  // does not fit, the column is the problem and the bar says so.
  const capped = !layout.needsWider && layout.size >= layout.maxFit - 0.5;
  const atFloor = layout.size <= layout.floor + 0.5;
  const ask = (target: number) => scaleForTarget(studio.theme.headlineScale, layout.base, target);
  const widen = () => {
    const baseWidth = record.column?.baseWidth ?? layout.widenTo;
    const share = Math.max(0.35, layout.widenTo / Math.max(1, baseWidth));
    studio.updateShot(studio.active!.id, { columnWidth: Math.round(share * 1000) / 1000 });
  };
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
      {layout.needsWider ? (
        layout.cannotFit ? (
          // widening cannot reach the floor for this copy, so the honest advice is
          // about the copy, not the column
          <span className="tb-shorten" title={t('tbShortenWhy')}>
            {t('tbShorten')}
          </span>
        ) : (
          <button type="button" className="tb-widen" title={t('tbWidenWhy')} onClick={widen}>
            {t('tbWiden')}
          </button>
        )
      ) : capped ? (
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
