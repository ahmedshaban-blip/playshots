import { PRESETS } from '../../../domain/model/defaults.ts';
import type { PaletteSource } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Field, Slider, Toggle } from '../../ui/field.tsx';
import { Segmented } from '../../ui/segmented.tsx';
import { PresetGrid } from './preset-grid.tsx';
import { PaletteSwatches } from './palette-swatches.tsx';
import { usePalette } from '../../state/use-palette.ts';

export function StylePane({ studio }: { studio: Studio }) {
  const { t } = useI18n();
  const { theme, active, patchTheme, updateShot } = studio;
  const palette = usePalette(studio.settings.icon, theme);
  const iconReady = Boolean(studio.settings.icon);

  const applyPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    patchTheme({
      preset: id,
      paletteSource: 'preset',
      bg1: preset.bg1,
      bg2: preset.bg2,
      accent: preset.accent,
      textColor: preset.textColor,
    });
  };

  return (
    <div className="pane">
      <Field label={t('paletteSource')} value={t('paletteHint')}>
        <Segmented
          value={theme.paletteSource}
          onChange={(v: PaletteSource) => patchTheme({ paletteSource: v })}
          options={[
            { value: 'icon', label: t('fromIcon') },
            { value: 'preset', label: t('fromPreset') },
            { value: 'manual', label: t('manualColors') },
          ]}
        />
      </Field>

      {theme.paletteSource === 'icon' ? (
        <Field label={t('iconColors')} value={iconReady ? undefined : t('iconMissing')}>
          <PaletteSwatches palette={palette} />
        </Field>
      ) : null}

      {theme.paletteSource === 'preset' ? (
        <Field label={t('preset')}>
          <PresetGrid current={theme.preset} onPick={applyPreset} />
        </Field>
      ) : null}

      {theme.paletteSource === 'manual' ? (
        <>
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
        </>
      ) : null}

      <Slider
        label={t('screenInset')}
        value={Math.round((theme.screenInset ?? 0) * 1000) / 10}
        min={0}
        max={4}
        step={0.25}
        suffix="%"
        onChange={(v) => patchTheme({ screenInset: v / 100 })}
      />

      <Field label={t('latinFont')}>
        <select
          className="select"
          value={theme.latinFont ?? 'Plus Jakarta Sans'}
          onChange={(e) => patchTheme({ latinFont: e.target.value })}
        >
          <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
          <option value="Space Grotesk">Space Grotesk</option>
        </select>
      </Field>

      <Field label={t('arabicFont')}>
        <select
          className="select"
          value={theme.arabicFont ?? 'Cairo'}
          onChange={(e) => patchTheme({ arabicFont: e.target.value })}
        >
          <option value="Cairo">Cairo</option>
          <option value="Tajawal">Tajawal</option>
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

      <Field label={t('deviceChrome')}>
        <select
          className="select"
          value={theme.chrome ?? 'auto'}
          onChange={(e) => patchTheme({ chrome: e.target.value as 'auto' | 'on' | 'off' })}
        >
          <option value="auto">{t('chromeAuto')}</option>
          <option value="on">{t('chromeOn')}</option>
          <option value="off">{t('chromeOff')}</option>
        </select>
      </Field>
      <Toggle checked={theme.showBadge} onChange={(v) => patchTheme({ showBadge: v })} label={t('showBadge')} />
      <Toggle checked={theme.showShadow} onChange={(v) => patchTheme({ showShadow: v })} label={t('showShadow')} />
    </div>
  );
}
