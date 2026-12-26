import { useI18n } from '../../../i18n/use-i18n.ts';
import { headlineSize } from '../../../domain/rules/layout.ts';
import { storeReadability } from '../../../domain/rules/store-preview.ts';
import { measureInkHeight } from '../../../render/text-metrics.ts';
import { toHex } from '../../../render/palette.ts';
import { sizeByKey } from '../../../domain/model/sizes.ts';
import type { Studio } from '../../state/use-studio.ts';
import { usePalette } from '../../state/use-palette.ts';
import { Field, Slider } from '../../ui/field.tsx';
import { Segmented } from '../../ui/segmented.tsx';

const FONTS = ['Cairo', 'Tajawal'];
const WEIGHTS = [400, 600, 700, 900];

/** The text pane: everything about the headline, in one place. */
export function TextPane({ studio }: { studio: Studio }) {
  const { t } = useI18n();
  const { theme, active, patchTheme, updateShot } = studio;
  const palette = usePalette(studio.settings.icon, theme);
  if (!active) return <div className="pane"><p className="hint">{t('exportEmpty')}</p></div>;

  const size = sizeByKey('phone');
  const px = Math.round(headlineSize(size, theme));
  const ink = measureInkHeight(active.caption, theme.arabicFont, theme.headlineWeight || 700, px);
  const read = storeReadability(size, theme, ink);
  const weight = theme.headlineWeight ?? 0;

  return (
    <div className="pane">
      <Field label={t('headlineText')}>
        <textarea
          className="textarea"
          rows={3}
          value={active.caption}
          onChange={(e) => updateShot(active.id, { caption: e.target.value })}
        />
      </Field>

      <Field label={t('headlineFont')}>
        <select className="select" value={theme.arabicFont} onChange={(e) => patchTheme({ arabicFont: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </Field>

      <Field label={t('headlineWeight')}>
        <Segmented
          value={String(weight)}
          onChange={(v: string) => patchTheme({ headlineWeight: Number(v) })}
          options={WEIGHTS.map((w) => ({ value: String(w), label: String(w) }))}
        />
      </Field>

      <Field label={t('headlineSize')} value={`${px}px`}>
        <Slider
          label={`${px}px`}
          min={60}
          max={160}
          suffix="%"
          value={Math.round(theme.headlineScale * 100)}
          onChange={(v) => patchTheme({ headlineScale: v / 100 })}
        />
      </Field>

      <Field label={t('textColor')}>
        <div className="row2">
          <input
            type="color"
            value={toHex(theme.headlineColor || palette.ink)}
            onChange={(e) => patchTheme({ headlineColor: e.target.value })}
          />
          <button type="button" className="btn-ghost" onClick={() => patchTheme({ headlineColor: '' })}>
            {t('resetColor')}
          </button>
        </div>
      </Field>

      <p className={read.pt < 10 ? 'hint warn' : 'hint'}>{t('previewReadCard')}: {read.pt.toFixed(1)}pt</p>
    </div>
  );
}
