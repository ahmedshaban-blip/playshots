import type { Settings } from '../../../domain/model/types.ts';
import { Field } from '../../ui/field.tsx';

export function GeminiFields({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <>
      <Field label="Gemini API key">
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder="AIza…"
          value={settings.geminiKey}
          onChange={(e) => onChange({ geminiKey: e.target.value })}
        />
      </Field>
      <div className="row2">
        <Field label="Model">
          <select className="select" value={settings.geminiModel} onChange={(e) => onChange({ geminiModel: e.target.value })}>
            <option value="gemini-nano-banana-3">Nano Banana 3</option>
            <option value="gemini-nano-banana-2.1">Nano Banana 2.1</option>
            <option value="gemini-3.1-flash-image">Gemini 3.1 Flash Image</option>
            <option value="gemini-3-pro-image">Gemini 3 Pro Image</option>
            <option value="gemini-3.1-flash-lite-image">Nano Banana 2 Lite</option>
          </select>
        </Field>
        <Field label="Image size">
          <select className="select" value={settings.geminiSize} onChange={(e) => onChange({ geminiSize: e.target.value })}>
            <option value="1K">1K</option>
            <option value="2K">2K</option>
            <option value="4K">4K</option>
          </select>
        </Field>
      </div>
    </>
  );
}
