import { PRESETS } from '../../../domain/model/defaults.ts';
import type { PropsMode } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Field, Slider, Toggle } from '../../ui/field.tsx';
import { PresetGrid } from './preset-grid.tsx';

export function StylePane({ studio }: { studio: Studio }) {
  const { t } = useI18n();
  const { theme, active, patchTheme, updateShot } = studio;

  const applyPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    patchTheme({
      preset: id,
      bg1: preset.bg1,
      bg2: preset.bg2,
      accent: preset.accent,
      textColor: preset.textColor,
    });
  };

  return (
    <div className="pane">
      <Field label={t('preset')}>
        <PresetGrid current={theme.preset} onPick={applyPreset} />
      </Field>

      <div className="row2">
        <Field label={t('bg1')}>
          <input type="color" value={theme.bg1} onChange={(e) => patchTheme({ bg1: e.target.value, preset: 'custom' })} />
        </Field>
        <Field label={t('bg2')}>
          <input type="color" value={theme.bg2} onChange={(e) => patchTheme({ bg2: e.target.value, preset: 'custom' })} />
        </Field>
      </div>
      <div className="row2">
        <Field label={t('accentColor')}>
          <input type="color" value={theme.accent} onChange={(e) => patchTheme({ accent: e.target.value, preset: 'custom' })} />
        </Field>
        <Field label={t('textColor')}>
          <input
            type="color"
            value={theme.textColor}
            onChange={(e) => patchTheme({ textColor: e.target.value, preset: 'custom' })}
          />
        </Field>
      </div>

      <Field label={t('font')}>
        <select className="select" value={theme.font} onChange={(e) => patchTheme({ font: e.target.value })}>
          <option value="Cairo">Cairo — عربي</option>
          <option value="Tajawal">Tajawal — عربي</option>
          <option value="Space Grotesk">Space Grotesk — Latin</option>
          <option value="Plus Jakarta Sans">Plus Jakarta Sans — Latin</option>
        </select>
      </Field>

      <Slider
        label={t('headlineSize')}
        value={Math.round(theme.headlineScale * 100)}
        min={70}
        max={130}
        suffix="%"
        onChange={(v) => patchTheme({ headlineScale: v / 100 })}
      />

      <Slider
        label={t('tilt')}
        value={active?.tilt ?? 0}
        min={-30}
        max={30}
        suffix="°"
        onChange={(v) => active && updateShot(active.id, { tilt: v })}
      />

      <Slider
        label={t('phoneScale')}
        value={Math.round((active?.phoneScale ?? 1) * 100)}
        min={60}
        max={120}
        suffix="%"
        onChange={(v) => active && updateShot(active.id, { phoneScale: v / 100 })}
      />

      <Field label={t('props')}>
        <select
          className="select"
          value={theme.props}
          onChange={(e) => patchTheme({ props: e.target.value as PropsMode })}
        >
          <option value="local">{t('propsLocal')}</option>
          <option value="ai">{t('propsAi')}</option>
          <option value="none">{t('propsNone')}</option>
        </select>
      </Field>

      <Toggle checked={theme.showBadge} onChange={(v) => patchTheme({ showBadge: v })} label={t('showBadge')} />
      <Toggle checked={theme.showShadow} onChange={(v) => patchTheme({ showShadow: v })} label={t('showShadow')} />
    </div>
  );
}
