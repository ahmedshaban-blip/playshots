import type { Settings } from '../../../domain/model/types.ts';
import { Field } from '../../ui/field.tsx';

export function CloudflareFields({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}) {
  return (
    <>
      <p className="muted small">
        Free plan: 10,000 Neurons a day, reset at 00:00 UTC. flux-1-schnell costs about 58 Neurons for a 1024×1024
        image at 4 steps, so roughly 170 images a day. It needs the Worker proxy — Cloudflare sends no CORS headers.
      </p>
      <Field label="Account ID" value="dashboard → Workers & Pages">
        <input
          className="input"
          placeholder="023e105f4ecef8ad9ca31a8372d0c353"
          value={settings.cfAccountId}
          onChange={(e) => onChange({ cfAccountId: e.target.value.trim() })}
          spellCheck={false}
        />
      </Field>
      <Field label="API token" value="Workers AI permission">
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder="token with the Workers AI permission"
          value={settings.cfToken}
          onChange={(e) => onChange({ cfToken: e.target.value.trim() })}
        />
      </Field>
      <Field label="Model">
        <input
          className="input"
          placeholder="@cf/black-forest-labs/flux-1-schnell"
          value={settings.cfModel}
          onChange={(e) => onChange({ cfModel: e.target.value.trim() })}
          spellCheck={false}
        />
      </Field>
    </>
  );
}
