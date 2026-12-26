import { useI18n } from '../../i18n/use-i18n.ts';
import type { ThemeMode } from '../theme/use-theme.ts';
import { Button } from '../ui/button.tsx';
import { hasKey } from '../../data/storage/settings.ts';
import type { Settings } from '../../domain/model/types.ts';

interface Props {
  mode: ThemeMode;
  onMenu: () => void;
  onTheme: () => void;
  settings: Settings;
  onSettings: () => void;
}

export function TopBar({ mode, onMenu, onTheme, settings, onSettings }: Props) {
  const { t, lang, toggle } = useI18n();
  const keyed = hasKey(settings);
  return (
    <header className="topbar">
      <div className="brand">
        <Button size="sm" variant="ghost" onClick={onMenu} aria-label="projects">
          ☰
        </Button>
        <div className="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="7" y="2" width="10" height="20" rx="3" />
            <path d="M11 5h2" />
          </svg>
        </div>
        <div>
          <div className="brand-name">PlayShots</div>
          <div className="brand-meta">{t('tagline')} · Quvlox Studio</div>
        </div>
      </div>
      <div className="topbar-actions">
        <span className="status-pill" data-s={keyed ? 'done' : 'idle'}>
          {keyed ? t('savedKey') : t('noKey')}
        </span>
        <Button size="sm" variant="ghost" onClick={toggle} aria-label="Language">
          {lang === 'ar' ? 'EN' : 'ع'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onTheme} aria-label={t('theme')}>
          {mode === 'dark' ? '☾' : '☀'}
        </Button>
        <Button size="sm" onClick={onSettings}>
          {t('settings')}
        </Button>
      </div>
    </header>
  );
}
