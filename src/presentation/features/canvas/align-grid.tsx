import { useI18n } from '../../../i18n/use-i18n.ts';
import type { PlaySize } from '../../../domain/model/types.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { BlockId } from '../../../domain/rules/text-runs.ts';
import { alignX, alignY } from '../../../domain/rules/block-align.ts';
import type { CopyRecord } from './text-selection.ts';

/** The page's margin, read from the composer's own record so every block uses it. */
export function pagePad(record: CopyRecord | null): number {
  const col = record?.column;
  if (!col) return 0;
  const w = col.pageW ?? 1080;
  return w - (col.safeRight ?? w);
}

/**
 * Align to page, as six cells: the page's two edges and its middle, both ways.
 *
 * The headline aligns through the column it was given; a block the user added has its
 * own box in page pixels. Both answer with the same numbers, so the two ways of
 * placing a block never disagree about where the page's edge is.
 */
export function AlignGrid({ studio, size, block, record, onClose }: {
  studio: Studio;
  size: PlaySize;
  block: BlockId;
  record: CopyRecord | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const pageW = record?.column?.pageW ?? size.w;
  const padX = pagePad(record);
  const place = (where: 'start' | 'middle' | 'end', axis: 'x' | 'y') => {
    const layout = record?.layout;
    if (!layout) return;
    if (block !== 'headline') {
      const box = record?.blocks?.[block];
      if (!box) return;
      if (axis === 'x') studio.moveBlock(block, box.left + alignX(box, pageW, padX, where), box.top);
      else studio.moveBlock(block, box.left, box.top + alignY(box, size.h, padX, where));
      onClose();
      return;
    }
    const b = layout.box;
    if (axis === 'x') {
      const active = studio.active;
      studio.updateShot(active.id, { textX: Math.round((active.textX ?? 0) + alignX(b, pageW, padX, where)) });
    } else {
      const colTop = b.top - (studio.active.textY ?? 0);
      studio.updateShot(studio.active.id, { textY: alignY(b, size.h, padX, where) + Math.round(b.top - colTop) });
    }
    onClose();
  };
  return (
    <div className="menu-grid">
      {(['start', 'middle', 'end'] as const).map((w) => (
        <button key={`x${w}`} type="button" className="menu-cell" onClick={() => place(w, 'x')}>
          {t(`menuAlign${w === 'start' ? 'Start' : w === 'middle' ? 'Middle' : 'End'}`)}
        </button>
      ))}
      {(['start', 'middle', 'end'] as const).map((w) => (
        <button key={`y${w}`} type="button" className="menu-cell" onClick={() => place(w, 'y')}>
          {t(`menuAlign${w === 'start' ? 'Top' : w === 'middle' ? 'VMiddle' : 'Bottom'}`)}
        </button>
      ))}
    </div>
  );
}
