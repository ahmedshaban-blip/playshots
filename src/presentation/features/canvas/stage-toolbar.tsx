import { SIZES } from '../../../domain/model/sizes.ts';
import type { SizeKey } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { Segmented } from '../../ui/segmented.tsx';
import { Button } from '../../ui/button.tsx';

interface Props {
  sizeKey: SizeKey;
  onSize: (key: SizeKey) => void;
  safeZone: boolean;
  onSafeZone: (next: boolean) => void;
  zoomPct: number;
  onReset: () => void;
}

export function StageToolbar({ sizeKey, onSize, safeZone, onSafeZone, zoomPct, onReset }: Props) {
  const { t } = useI18n();
  return (
    <div className="stage-toolbar">
      <Segmented
        ariaLabel={t('size')}
        value={sizeKey}
        onChange={onSize}
        options={SIZES.map((s) => ({ value: s.key, label: `${s.w}×${s.h}` }))}
      />
      <div className="spacer" />
      <label className="check">
        <input type="checkbox" checked={safeZone} onChange={(e) => onSafeZone(e.target.checked)} />
        <span>{t('safeZone')}</span>
      </label>
      <span className="zoom-readout mono">{zoomPct}%</span>
      <span className="stage-fit">
        <Button size="sm" variant="ghost" onClick={onReset}>
          {t('fit')}
        </Button>
      </span>
    </div>
  );
}
