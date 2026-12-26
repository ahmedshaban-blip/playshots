import { PRESETS } from '../../../domain/model/defaults.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';

export function PresetGrid({ current, onPick }: { current: string; onPick: (id: string) => void }) {
  const { lang } = useI18n();
  return (
    <div className="presets">
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          title={lang === 'ar' ? preset.labelAr : preset.labelEn}
          className={`preset${current === preset.id ? ' is-on' : ''}`}
          style={{ background: `linear-gradient(135deg, ${preset.bg1}, ${preset.bg2})` }}
          onClick={() => onPick(preset.id)}
        >
          <span
            style={{
              position: 'absolute',
              insetInlineStart: 8,
              bottom: 8,
              width: 14,
              height: 14,
              borderRadius: 99,
              background: preset.accent,
            }}
          />
        </button>
      ))}
    </div>
  );
}
