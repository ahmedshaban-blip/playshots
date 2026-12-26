import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import { headlineSize } from '../../../domain/rules/layout.ts';
import { toHex } from '../../../render/palette.ts';
import { STORE_MIN_PT, storeReadability } from '../../../domain/rules/store-preview.ts';
import { measureInkHeight } from '../../../render/text-metrics.ts';
import type { Studio } from '../../state/use-studio.ts';
import { usePalette } from '../../state/use-palette.ts';
import type { StageApi } from './use-stage-view.ts';
import { readHeadlineBox } from './text-selection.ts';

/** The floating bar over a selected headline: weight, size and colour. */
export function TextToolbar({ studio, stage, size }: { studio: Studio; stage: StageApi; size: PlaySize }) {
  const { t } = useI18n();
  const palette = usePalette(studio.settings.icon, studio.theme);
  const box = readHeadlineBox();
  const wrap = stage.wrapRef.current;
  if (!box || !wrap || studio.selected !== 'headline') return null;

  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const b = boxToStage(box, tr);
  const above = b.top - 52;
  const style = { top: above > 6 ? above : b.bottom + 10, left: Math.max(6, Math.min(b.left, wrap.clientWidth - 320)) };

  const px = headlineSize(size, studio.theme);
  // the number the whole text editor exists for: what the eye reads in the store row
  const ink = measureInkHeight(studio.active?.caption ?? '', studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
  const read = storeReadability(size, studio.theme, ink);
  const bold = (studio.theme.headlineWeight ?? 0) >= 900;
  const colors = [
    { key: 'ink', value: palette.ink, label: t('swPrimary') },
    { key: 'primary', value: palette.primary, label: t('swPrimary') },
    { key: 'accent', value: palette.accent ?? palette.primarySoft, label: t('swAccent') },
    { key: 'white', value: '#ffffff', label: 'white' },
  ];
  const current = (studio.theme.headlineColor || palette.ink).toLowerCase();

  return (
    <div className="text-bar" style={style} onPointerDown={(e) => e.stopPropagation()}>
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
        onClick={() => studio.patchTheme({ headlineScale: Math.max(0.7, Math.round((studio.theme.headlineScale - 0.05) * 100) / 100) })}
      >
        −
      </button>
      <span className="tb-size" dir="ltr">{px}</span>
      <button
        type="button"
        className="tb-btn"
        onClick={() => studio.patchTheme({ headlineScale: Math.min(1.3, Math.round((studio.theme.headlineScale + 0.05) * 100) / 100) })}
      >
        +
      </button>
      <span className={read.pt < STORE_MIN_PT ? 'tb-pt under' : 'tb-pt'} dir="ltr" title={t('previewReadCard')}>
        {read.pt.toFixed(1)}pt
      </span>
      <button type="button" className="tb-done" onClick={() => studio.setSelected(null)}>
        ✓ {t('tbDone')}
      </button>
    </div>
  );
}
