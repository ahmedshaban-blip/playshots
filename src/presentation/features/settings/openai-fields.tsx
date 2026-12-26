import type { Settings } from '../../../domain/model/types.ts';
import { Field } from '../../ui/field.tsx';

export function OpenAiFields({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <>
      <Field label="OpenAI API key">
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder="sk-…"
          value={settings.openaiKey}
          onChange={(e) => onChange({ openaiKey: e.target.value })}
        />
      </Field>
      <Field label="Model">
        <input
          className="input"
          value={settings.openaiModel}
          onChange={(e) => onChange({ openaiModel: e.target.value })}
        />
      </Field>
    </>
  );
}
