import { useI18n } from '../../../i18n/use-i18n.ts';
import { toHex, type Palette } from '../../../render/palette.ts';

/** The colours the icon actually produced, with their hex, so they can be checked. */
export function PaletteSwatches({ palette }: { palette: Palette }) {
  const { t } = useI18n();
  const rows: { key: string; label: string; color: string }[] = [
    { key: 'primary', label: t('swPrimary'), color: palette.primary },
    { key: 'soft', label: t('swSoft'), color: palette.primarySoft },
    { key: 'pastel', label: t('swPastel'), color: palette.pastel },
  ];
  if (palette.accent) rows.push({ key: 'accent', label: t('swAccent'), color: palette.accent });
  if (palette.deep) rows.push({ key: 'deep', label: t('swDeep'), color: palette.deep });
  return (
    <div className="swatches">
      {rows.map((row) => (
        <div key={row.key} className="swatch">
          <span className="swatch-chip" style={{ background: row.color }} />
          <b dir="ltr">{toHex(row.color)}</b>
          <span className="muted small">{row.label}</span>
        </div>
      ))}
    </div>
  );
}
