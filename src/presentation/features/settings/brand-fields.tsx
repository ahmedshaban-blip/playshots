import { useRef } from 'react';
import type { Settings } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { Button } from '../../ui/button.tsx';
import { Field } from '../../ui/field.tsx';

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('icon could not be read'));
    reader.readAsDataURL(file);
  });
}

/** The app icon is the palette source, so it is a first-class input. */
export function BrandFields({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <div className="brand-row">
        <div className="brand-icon" style={{ backgroundImage: settings.icon ? `url(${settings.icon})` : undefined }}>
          {settings.icon ? null : <span>＋</span>}
        </div>
        <div className="brand-text">
          <b>{t('brandTitle')}</b>
          <span className="muted small">{t('brandHint')}</span>
        </div>
        <Button size="sm" onClick={() => inputRef.current?.click()}>
          {t('pickIcon')}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) onChange({ icon: await readFile(file) });
            e.target.value = '';
          }}
        />
      </div>

      <div className="row2">
        <Field label={t('appName')}>
          <input className="input" value={settings.appName} onChange={(e) => onChange({ appName: e.target.value })} />
        </Field>
        <Field label={t('taglineField')}>
          <input className="input" value={settings.tagline} onChange={(e) => onChange({ tagline: e.target.value })} />
        </Field>
      </div>
    </>
  );
}
