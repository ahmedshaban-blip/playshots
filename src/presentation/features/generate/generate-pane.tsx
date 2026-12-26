import { copyLangOf } from '../../../domain/rules/copy-lang.ts';
import { hasKey } from '../../../data/storage/settings.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Button } from '../../ui/button.tsx';
import { Field, Toggle } from '../../ui/field.tsx';

export function GeneratePane({ studio, onOpenSettings }: { studio: Studio; onOpenSettings: () => void }) {
  const { t, lang } = useI18n();
  const keyed = hasKey(studio.settings);

  return (
    <div className="pane">
      {!keyed ? (
        <div className="notice">
          <b>{t('noKeyTitle')}</b>
          <span>{t('noKeyBody')}</span>
          <Button size="sm" onClick={onOpenSettings}>
            {t('openSettings')}
          </Button>
        </div>
      ) : null}

      {studio.block ? (
        <div className="notice is-block">
          <b>{t('stoppedTitle')}</b>
          <span>{studio.block}</span>
          <Button size="sm" variant="ghost" onClick={() => studio.setBlock('')}>
            {t('dismiss')}
          </Button>
        </div>
      ) : null}

      <Field label={t('copyLang')} value={t('copyLangHint')}>
        <select
          className="select"
          value={copyLangOf(studio.settings.copyLang, lang)}
          onChange={(e) => studio.patchSettings({ copyLang: e.target.value === 'en' ? 'en' : 'ar' })}
        >
          <option value="ar">عربي — Arabic</option>
          <option value="en">English — إنجليزي</option>
        </select>
      </Field>

      <Field label={t('textModel')} value={t('textModelHint')}>
        <input
          className="input"
          value={studio.settings.textModel}
          placeholder="gemini-2.5-flash"
          spellCheck={false}
          onChange={(e) => studio.patchSettings({ textModel: e.target.value })}
        />
      </Field>

      <Field label={t('promptExtra')}>
        <textarea
          className="textarea"
          rows={3}
          value={studio.settings.promptExtra}
          placeholder="soft glass shapes, deep gradient, studio light, cinematic"
          onChange={(e) => studio.patchSettings({ promptExtra: e.target.value })}
        />
      </Field>

      <Toggle
        checked={studio.settings.emptyBg}
        onChange={(v) => studio.patchSettings({ emptyBg: v })}
        label={t('emptyBg')}
      />

      <Button variant="primary" wide onClick={() => void studio.generateAll()} disabled={!keyed || studio.busy || !studio.shots.length}>
        {t('genAll')}
      </Button>

      <div className="gen-log">
        {studio.log.map((line) => (
          <div key={line.id} data-t={line.tone}>
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
