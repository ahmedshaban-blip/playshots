import type { Provider } from '../../../domain/model/types.ts';
import { clearStorage } from '../../../data/storage/settings.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Button } from '../../ui/button.tsx';
import { Field } from '../../ui/field.tsx';
import { Segmented } from '../../ui/segmented.tsx';
import { GeminiFields } from './gemini-fields.tsx';
import { OpenAiFields } from './openai-fields.tsx';
import { CompatibleFields } from './compatible-fields.tsx';
import { CloudflareFields } from './cloudflare-fields.tsx';
import { ConnectionTest } from './connection-test.tsx';
import { BrandFields } from './brand-fields.tsx';

export function SettingsModal({ studio, onClose }: { studio: Studio; onClose: () => void }) {
  const { t } = useI18n();
  const { settings, patchSettings } = studio;
  const needsProxy = ['openai', 'compatible', 'cloudflare'].includes(settings.provider);

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <b>{t('settingsTitle')}</b>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="close">
            ✕
          </Button>
        </div>
        <div className="modal-body">
          <p className="muted small">{t('keyPrivacy')}</p>

          <BrandFields settings={settings} onChange={patchSettings} />

          <Field label={t('provider')}>
            <Segmented
              value={settings.provider}
              onChange={(v: Provider) => patchSettings({ provider: v })}
              options={[
                { value: 'gemini', label: 'Gemini' },
                { value: 'openai', label: 'OpenAI' },
                { value: 'cloudflare', label: t('cfProvider') },
                { value: 'compatible', label: t('compatProvider') },
                { value: 'none', label: t('provNone') },
              ]}
            />
          </Field>

          {settings.provider === 'gemini' ? <GeminiFields settings={settings} onChange={patchSettings} /> : null}
          {settings.provider === 'openai' ? <OpenAiFields settings={settings} onChange={patchSettings} /> : null}
          {settings.provider === 'cloudflare' ? <CloudflareFields settings={settings} onChange={patchSettings} /> : null}
          {settings.provider === 'compatible' ? <CompatibleFields settings={settings} onChange={patchSettings} /> : null}

          {needsProxy ? (
            <Field label={t('proxyUrl')} value={t('optional')}>
              <input
                className="input"
                placeholder="https://playshots-proxy.example.workers.dev"
                value={settings.proxyUrl}
                onChange={(e) => patchSettings({ proxyUrl: e.target.value })}
                spellCheck={false}
              />
            </Field>
          ) : null}

          <ConnectionTest settings={settings} />

          <div className="row2">
            <Button
              variant="ghost"
              onClick={() => {
                clearStorage();
                patchSettings({
                  geminiKey: '',
                  openaiKey: '',
                  compatKey: '',
                  compatBaseUrl: '',
                  compatModel: '',
                  cfAccountId: '',
                  cfToken: '',
                  provider: 'none',
                });
                studio.notify(t('saved'));
              }}
            >
              {t('clearAll')}
            </Button>
            <Button variant="primary" onClick={onClose}>
              {t('saved')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
