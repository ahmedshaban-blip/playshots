import type { Provider } from '../../../domain/model/types.ts';
import { clearStorage } from '../../../data/storage/settings.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Button } from '../../ui/button.tsx';
import { Field } from '../../ui/field.tsx';
import { Segmented } from '../../ui/segmented.tsx';

export function SettingsModal({ studio, onClose }: { studio: Studio; onClose: () => void }) {
  const { t } = useI18n();
  const { settings, patchSettings } = studio;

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

          <Field label={t('provider')}>
            <Segmented
              value={settings.provider}
              onChange={(v: Provider) => patchSettings({ provider: v })}
              options={[
                { value: 'gemini', label: 'Gemini' },
                { value: 'openai', label: 'OpenAI' },
                { value: 'none', label: t('provNone') },
              ]}
            />
          </Field>

          {settings.provider === 'gemini' ? (
            <>
              <Field label="Gemini API key">
                <input
                  className="input"
                  type="password"
                  autoComplete="off"
                  placeholder="AIza…"
                  value={settings.geminiKey}
                  onChange={(e) => patchSettings({ geminiKey: e.target.value })}
                />
              </Field>
              <div className="row2">
                <Field label={t('model')}>
                  <select
                    className="select"
                    value={settings.geminiModel}
                    onChange={(e) => patchSettings({ geminiModel: e.target.value })}
                  >
                    <option value="gemini-nano-banana-3">Nano Banana 3</option>
                    <option value="gemini-nano-banana-2.1">Nano Banana 2.1</option>
                    <option value="gemini-3.1-flash-image">Gemini 3.1 Flash Image</option>
                    <option value="gemini-3-pro-image">Gemini 3 Pro Image</option>
                    <option value="gemini-3.1-flash-lite-image">Nano Banana 2 Lite</option>
                  </select>
                </Field>
                <Field label={t('imgSize')}>
                  <select
                    className="select"
                    value={settings.geminiSize}
                    onChange={(e) => patchSettings({ geminiSize: e.target.value })}
                  >
                    <option value="1K">1K</option>
                    <option value="2K">2K</option>
                    <option value="4K">4K</option>
                  </select>
                </Field>
              </div>
              <p className="muted small">{t('geminiHint')}</p>
            </>
          ) : null}

          {settings.provider === 'openai' ? (
            <>
              <Field label="OpenAI API key">
                <input
                  className="input"
                  type="password"
                  autoComplete="off"
                  placeholder="sk-…"
                  value={settings.openaiKey}
                  onChange={(e) => patchSettings({ openaiKey: e.target.value })}
                />
              </Field>
              <Field label={t('proxyUrl')}>
                <input
                  className="input"
                  placeholder="https://playshots-proxy.example.workers.dev"
                  value={settings.proxyUrl}
                  onChange={(e) => patchSettings({ proxyUrl: e.target.value })}
                />
              </Field>
              <p className="muted small">{t('openaiHint')}</p>
            </>
          ) : null}

          <div className="row2">
            <Button
              variant="ghost"
              onClick={() => {
                clearStorage();
                patchSettings({ geminiKey: '', openaiKey: '', provider: 'none' });
                studio.notify(t('clear'));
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
