import { useI18n } from '../../i18n/use-i18n.ts';
import type { Studio } from '../state/use-studio.ts';
import { Button } from '../ui/button.tsx';

export function FootBar({ studio, onPreview }: { studio: Studio; onPreview: () => void }) {
  const { t } = useI18n();
  const count = studio.shots.length;
  return (
    <footer className="footbar">
      <span className="mono">
        {count} {t('shots')} · {studio.sizeKey}
      </span>
      <span className="spacer" />
      <Button variant="ghost" size="sm" onClick={onPreview} disabled={!count}>
        {t('previewOpen')}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => void studio.runExportOne()} disabled={!studio.active}>
        {t('exportOne')}
      </Button>
      <Button variant="primary" size="sm" onClick={() => void studio.runExportAll()} disabled={!count || studio.busy}>
        {t('exportAll')}
      </Button>
    </footer>
  );
}
