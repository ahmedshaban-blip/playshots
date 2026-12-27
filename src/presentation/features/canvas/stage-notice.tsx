import { useI18n } from '../../../i18n/use-i18n.ts';

/**
 * The one place the stage speaks: a small pill at the top centre of the canvas.
 *
 * It is where the column's minimum-width warning lives now. It used to sit over
 * the toolbar at the exact spot the finger was working in; up here it is out of
 * the way of both the copy and the controls, and it never covers what it is
 * talking about.
 */
export function StageNotice({ text }: { text: string }) {
  const { t } = useI18n();
  if (!text) return null;
  return (
    <div className="stage-notice" role="status">
      {t(text)}
    </div>
  );
}
