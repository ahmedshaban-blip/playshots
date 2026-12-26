import { COMPATIBLE_PROVIDERS } from '../../../domain/model/providers.ts';
import type { Settings } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { Field } from '../../ui/field.tsx';

export function CompatibleFields({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="field">
        <label className="field-label">
          <span>{t('knownProviders')}</span>
          <b>{t('tapToFill')}</b>
        </label>
        <div className="chips">
          {COMPATIBLE_PROVIDERS.map((provider) => (
            <button
              key={provider.id}
              type="button"
              className={`chip${settings.compatBaseUrl === provider.baseUrl ? ' is-on' : ''}`}
              title={provider.note}
              onClick={() => onChange({ compatBaseUrl: provider.baseUrl, compatModel: provider.modelHint })}
            >
              {provider.label}
            </button>
          ))}
        </div>
      </div>

      <Field label={t('baseUrl')} value="/images/generations">
        <input
          className="input"
          placeholder="https://openrouter.ai/api/v1"
          value={settings.compatBaseUrl}
          onChange={(e) => onChange({ compatBaseUrl: e.target.value })}
          spellCheck={false}
        />
      </Field>

      <div className="row2">
        <Field label={t('modelId')}>
          <input
            className="input"
            placeholder="google/gemini-2.5-flash-image"
            value={settings.compatModel}
            onChange={(e) => onChange({ compatModel: e.target.value })}
            spellCheck={false}
          />
        </Field>
        <Field label={t('sizeOptional')}>
          <input
            className="input"
            placeholder="1024x1536"
            value={settings.compatSize}
            onChange={(e) => onChange({ compatSize: e.target.value })}
            spellCheck={false}
          />
        </Field>
      </div>

      <Field label={t('apiKey')}>
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder="sk-…"
          value={settings.compatKey}
          onChange={(e) => onChange({ compatKey: e.target.value })}
        />
      </Field>
    </>
  );
}
