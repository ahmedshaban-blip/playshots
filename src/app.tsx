import { useEffect, useState } from 'react';
import { useI18n } from './i18n/use-i18n.ts';
import { useStudio } from './presentation/state/use-studio.ts';
import { useTheme } from './presentation/theme/use-theme.ts';
import { TopBar } from './presentation/layout/top-bar.tsx';
import { FootBar } from './presentation/layout/foot-bar.tsx';
import { Tabs } from './presentation/ui/tabs.tsx';
import { ShotsPane } from './presentation/features/shots/shots-pane.tsx';
import { TextPane } from './presentation/features/text/text-pane.tsx';
import { StylePane } from './presentation/features/style/style-pane.tsx';
import { GeneratePane } from './presentation/features/generate/generate-pane.tsx';
import { SettingsModal } from './presentation/features/settings/settings-modal.tsx';
import { Sidebar } from './presentation/layout/sidebar.tsx';
import { StagePanel } from './presentation/features/canvas/stage-panel.tsx';
import { StorePreview } from './presentation/features/preview/store-preview.tsx';

type TabKey = 'shots' | 'text' | 'style' | 'gen';

export function App() {
  const studio = useStudio();
  const { mode, toggle } = useTheme();
  const { t } = useI18n();
  const [tab, setTab] = useState<TabKey>('shots');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length) void studio.addFiles(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [studio]);

  return (
    <div className="shell">
      <TopBar mode={mode} onMenu={() => setSidebarOpen((v) => !v)} onTheme={toggle} settings={studio.settings} onSettings={() => setSettingsOpen(true)} />
      <div className="workspace">
        <div className="stage-col">
          <StagePanel studio={studio} />
        </div>
        <aside className="rail">
          <div className="rail-tabs">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'shots', label: t('tabShots') },
                { value: 'text', label: t('tabText') },
                { value: 'style', label: t('tabStyle') },
                { value: 'gen', label: t('tabGen') },
              ]}
            />
          </div>
          <div className="rail-body">
            {tab === 'shots' ? <ShotsPane studio={studio} /> : null}
            {tab === 'text' ? <TextPane studio={studio} /> : null}
            {tab === 'style' ? <StylePane studio={studio} /> : null}
            {tab === 'gen' ? <GeneratePane studio={studio} onOpenSettings={() => setSettingsOpen(true)} /> : null}
          </div>
        </aside>
      </div>
      <FootBar studio={studio} onPreview={() => setPreviewOpen(true)} />
      {sidebarOpen ? (
        <>
          <div className="scrim" onClick={() => setSidebarOpen(false)} />
          <Sidebar studio={studio} onClose={() => setSidebarOpen(false)} />
        </>
      ) : null}
      {settingsOpen ? <SettingsModal studio={studio} onClose={() => setSettingsOpen(false)} /> : null}
      {previewOpen ? <StorePreview studio={studio} onClose={() => setPreviewOpen(false)} /> : null}
      {studio.toast ? (
        <div className="toast">
          <span>
            {studio.toast.text.startsWith('export') || ['exportReady', 'blockDeleted', 'blockRestored'].includes(studio.toast.text)
              ? t(studio.toast.text)
              : studio.toast.text}
          </span>
          {studio.toast.action ? (
            <button type="button" className="toast-act" onClick={() => studio.toast?.action?.run()}>
              {t(studio.toast.action.label)}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
