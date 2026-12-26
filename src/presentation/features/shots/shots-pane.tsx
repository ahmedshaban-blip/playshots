import { useI18n } from '../../../i18n/use-i18n.ts';
import type { Studio } from '../../state/use-studio.ts';
import { Button } from '../../ui/button.tsx';
import { DropZone } from './drop-zone.tsx';
import { ShotCard } from './shot-card.tsx';

export function ShotsPane({ studio }: { studio: Studio }) {
  const { t } = useI18n();
  const { suggest } = studio;
  return (
    <div className="pane">
      <DropZone onFiles={(files) => void studio.addFiles(files)} />
      <div className="shot-list">
        {studio.shots.map((shot, index) => (
          <ShotCard
            key={shot.id}
            index={index}
            shot={shot}
            active={shot.id === studio.activeId}
            suggesting={suggest.suggesting === shot.id}
            onSelect={() => studio.setActiveId(shot.id)}
            onPatch={(patch) => studio.updateShot(shot.id, patch)}
            onGenerate={() => void studio.generateOne(shot.id)}
            onSuggest={() => void suggest.suggestOne(shot.id, studio.shots.map((s) => s.badge).filter(Boolean))}
            onRemove={() => studio.removeShot(shot.id)}
          />
        ))}
      </div>
      {studio.shots.length ? (
        <Button variant="ghost" wide onClick={() => void suggest.suggestAll()} disabled={Boolean(suggest.suggesting)}>
          {t('suggestAll')}
        </Button>
      ) : null}
      <Button variant="ghost" wide onClick={studio.loadSample}>
        {t('loadSample')}
      </Button>
    </div>
  );
}
