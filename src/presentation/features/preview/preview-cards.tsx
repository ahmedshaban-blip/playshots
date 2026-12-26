import { useI18n } from '../../../i18n/use-i18n.ts';
import { STORE_MIN_PT, type PreviewIssue, type Readability, type SizeSlot } from '../../../domain/rules/store-preview.ts';
import { Button } from '../../ui/button.tsx';

/** The four Play sizes the export writes, with the one that has nothing behind it. */
export function SizeBar({ slots }: { slots: SizeSlot[] }) {
  const { t } = useI18n();
  return (
    <div className="pv-block">
      <div className="pv-block-head">
        <b>{t('previewSizes')}</b>
        <span className="muted small">{slots.length} {t('previewSizesUnit')}</span>
      </div>
      <div className="pv-sizes">
        {slots.map((s) => (
          <div key={s.key} className={s.ok ? 'pv-size' : 'pv-size miss'}>
            <span className="pv-size-n" dir="ltr">{s.w}×{s.h}</span>
            <span className="pv-size-tag">{s.ok ? '✓' : t('previewMissing')}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The number the preview exists for: what the eye reads in the store row. */
export function ReadabilityCard({ read, featurePct }: { read: Readability; featurePct?: number | null }) {
  const { t } = useI18n();
  const scale = 12;
  const under = read.pt < STORE_MIN_PT;
  return (
    <div className="pv-read">
      <div className="pv-read-head">
        <b>{t('previewReadCard')}</b>
        <span className={under ? 'pv-pt under' : 'pv-pt'}>{read.pt.toFixed(1)}<em>pt</em></span>
      </div>
      <div className="pv-track">
        <div className="pv-fill" style={{ width: `${Math.min(100, (read.pt / scale) * 100)}%` }} />
        <div className="pv-tick" style={{ insetInlineStart: `${(STORE_MIN_PT / scale) * 100}%` }} />
        <span className="pv-tick-label" style={{ insetInlineStart: `${(STORE_MIN_PT / scale) * 100}%` }}>{STORE_MIN_PT}pt</span>
      </div>
      <div className="pv-read-foot muted small">
        {(read.pct * 100).toFixed(1)}% {t('previewReadOf')} · {t('previewReadMin')} {STORE_MIN_PT}pt
        {featurePct ? <b className="pv-grow"> · {t('previewGrowFeature').replace('{pct}', String(featurePct))}</b> : null}
      </div>
    </div>
  );
}

interface IssuesProps {
  issues: PreviewIssue[];
  shotCount: number;
  onJump: (shotId: string) => void;
  onFixHeadline: () => void;
  onFixFeature: () => void;
}

export function IssuesCard({ issues, shotCount, onJump, onFixHeadline, onFixFeature }: IssuesProps) {
  const { t } = useI18n();
  if (!issues.length) return null;
  const title = issues.length === 1 ? t('previewIssuesOne') : t('previewIssuesTwo').replace('{n}', String(issues.length));
  return (
    <div className="pv-issues">
      <div className="pv-issues-head">
        <span className="pv-badge">{issues.length}</span>
        <b>{title}</b>
      </div>
      {issues.map((issue) => {
        const headline = issue.kind === 'headline';
        return (
          <div key={issue.kind} className="pv-issue">
            <Button variant="ghost" size="sm" onClick={headline ? onFixHeadline : onFixFeature}>
              {headline ? t('previewFixHeadline') : t('previewFixFeature')}
            </Button>
            <div className="pv-issue-text">
              <b>
                {headline ? t('previewIssueHeadline') : t('previewIssueFeature')}
                <span className="pv-flag">!</span>
              </b>
              <span className="muted small">
                {headline
                  ? t('previewIssueHeadlineBody').replace('{pt}', issue.pt.toFixed(1)).replace('{n}', String(shotCount))
                  : t('previewIssueFeatureBody')}
                {headline && issue.fix ? (
                  <b className={issue.fix.reachable ? 'pv-grow' : 'pv-grow cant'}>
                    {' '}
                    {issue.fix.reachable
                      ? t('previewGrowTo').replace('{pct}', String(issue.fix.pct))
                      : t('previewGrowCant').replace('{max}', '130')}
                  </b>
                ) : null}
              </span>
            </div>
            {headline && issue.shotIds[0] ? (
              <button type="button" className="pv-jump" onClick={() => onJump(issue.shotIds[0])}>
                {t('previewJump')}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
