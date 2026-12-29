import type { PlaySize } from '../../../domain/model/types.ts';
import { boxToStage, stageTransform } from '../../../domain/rules/stage-transform.ts';
import type { Studio } from '../../state/use-studio.ts';
import type { StageApi } from './use-stage-view.ts';
import { readBlockBox, readCopy } from './text-selection.ts';
import type { BlockId } from '../../../domain/rules/text-runs.ts';

/**
 * The field for a block the user added.
 *
 * Same bargain as the lockup's field: the canvas stops drawing that block, and this
 * element is the text - same face, same size, same place, same width it wraps to -
 * so the caret sits in the glyphs the eye is reading. It is uncontrolled, and the
 * edit lands in the project once, when the field closes.
 */
export function FreeInput({
  studio,
  stage,
  size,
  block,
  fieldRef,
  onDone,
}: {
  studio: Studio;
  stage: StageApi;
  size: PlaySize;
  block: BlockId;
  fieldRef: React.RefObject<HTMLDivElement | null>;
  onDone: () => void;
}) {
  const record = readCopy();
  const wrap = stage.wrapRef.current;
  const ink = readBlockBox(block);
  const text = studio.active?.texts?.find((t) => `free:${t.id}` === block);
  if (!record || !wrap || !ink || !text) return null;
  const tr = stageTransform({
    cw: wrap.clientWidth,
    ch: wrap.clientHeight,
    size,
    zoom: stage.view.zoom,
    panX: stage.view.panX,
    panY: stage.view.panY,
  });
  const box = boxToStage(ink, tr);
  const fontPx = (record.size ?? 16) * tr.scale;
  const lineH = fontPx * 1.12;
  const width = Math.max(40, box.right - box.left);
  return (
    <div
      ref={fieldRef}
      className="text-edit"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={block}
      dir={record.rtl ? 'rtl' : 'ltr'}
      spellCheck={false}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
        if (e.key === 'Escape') {
          e.currentTarget.textContent = text.text;
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        studio.setText(block, e.currentTarget.innerText.replace(/\s+\n/g, '\n').trim());
        onDone();
      }}
      style={{
        left: box.left,
        top: box.top,
        width,
        fontFamily: `"${record.font ?? 'Cairo'}", system-ui, sans-serif`,
        fontSize: fontPx,
        fontWeight: 700,
        lineHeight: `${lineH}px`,
        textAlign: (record.rtl ? 'right' : 'left') as 'right' | 'left',
        whiteSpace: 'pre-wrap',
        color: record.ink ?? '#141926',
        caretColor: record.ink ?? '#141926',
      }}
    >
      {text.text}
    </div>
  );
}
