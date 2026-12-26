import { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { SIZES } from '../../../domain/model/sizes.ts';
import { floorFix, headlineScaleForFloor, sizeSlots, storeIssues, storeReadability } from '../../../domain/rules/store-preview.ts';
import { measureInkHeight } from '../../../render/text-metrics.ts';
import { headlineSize } from '../../../domain/rules/layout.ts';
import type { Studio } from '../../state/use-studio.ts';
import { renderThumbs } from '../../services/preview-thumbs.ts';
import { Button } from '../../ui/button.tsx';
import { StoreListing } from './store-listing.tsx';
import { IssuesCard, ReadabilityCard, SizeBar } from './preview-cards.tsx';

type View = 'page' | 'search';

export function StorePreview({ studio, onClose }: { studio: Studio; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [view, setView] = useState<View>('page');
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [shown, setShown] = useState(0);
  const phone = SIZES[0];
  const ink = useMemo(() => {
    const px = headlineSize(phone, studio.theme);
    return measureInkHeight(studio.active?.caption ?? '', studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
  }, [studio.active?.caption, studio.theme, phone]);
  const issues = useMemo(() => storeIssues(studio.shots, studio.theme, ink), [studio.shots, studio.theme, ink]);
  const slots = useMemo(() => sizeSlots(studio.shots), [studio.shots]);
  const read = useMemo(() => storeReadability(phone, studio.theme, ink), [studio.theme, ink]);
  // the landscape preset is read at the same row width, so it needs its own number
  const featureFix = useMemo(() => {
    const feature = SIZES.find((s) => s.landscape);
    if (!feature) return null;
    const px = headlineSize(feature, studio.theme);
    const fInk = measureInkHeight(studio.active?.caption ?? '', studio.theme.arabicFont, studio.theme.headlineWeight || 700, px);
    const fix = floorFix(feature, studio.theme, fInk);
    return fix && fix.reachable ? fix.pct : null;
  }, [studio.active?.caption, studio.theme]);
  const name = studio.settings.appName.trim() || studio.theme.appName || 'App';
  // no developer field exists yet, so the listing's sub-line is the tagline
  const dev = studio.settings.tagline.trim() || studio.theme.tagline || '';

  useEffect(() => {
    let live = true;
    void renderThumbs(studio.shots, studio.theme, studio.settings.icon, 270).then((urls) => {
      if (live) setThumbs(urls);
    });
    return () => {
      live = false;
    };
  }, [studio.shots, studio.theme, studio.settings.icon]);

  const jump = (shotId: string) => {
    studio.setActiveId(shotId);
    onClose();
  };
  const fixHeadline = () => studio.patchTheme({ headlineScale: headlineScaleForFloor(studio.theme) });

  return (
    <div className="modal pv" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="pv-card" onClick={(e) => e.stopPropagation()}>
        <div className="pv-handle" aria-hidden="true" />
        <div className="pv-head">
          <div className="pv-title">
            <b>{t('previewTitle')}</b>
            <span className="muted small">
              {t('previewSubtitle').replace('{view}', view === 'page' ? t('previewTabPage') : t('previewTabSearch')).replace('{size}', `\u2066${phone.w}×${phone.h}\u2069`).replace('{lang}', lang === 'ar' ? 'عربي' : 'English')}
            </span>
          </div>
          <div className="pv-tabs">
            <button type="button" className={view === 'page' ? 'pv-tab on' : 'pv-tab'} onClick={() => setView('page')}>
              {t('previewTabPage')}
            </button>
            <button type="button" className={view === 'search' ? 'pv-tab on' : 'pv-tab'} onClick={() => setView('search')}>
              {t('previewTabSearch')}
            </button>
            <span className="pv-lang">{lang === 'ar' ? 'عربي' : 'EN'}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="close">✕</Button>
        </div>

        <div className="pv-body">
          <div className="pv-main">
            <div className="pv-block">
              <div className="pv-block-head">
                <b>{t('previewReadHeading')}</b>
                <span className="muted small">{studio.shots.length} {t('previewShotsUnit')}</span>
              </div>
              <div className="pv-cards">
                {studio.shots.map((shot, i) => (
                  <button key={shot.id} type="button" className={i === shown ? 'pv-card-shot on' : 'pv-card-shot'} onClick={() => setShown(i)}>
                    {thumbs[i] ? <img src={thumbs[i]} alt="" /> : <span className="pv-thumb-wait" />}
                    <span className="pv-shot-text">
                      <span className="pv-shot-name">{i + 1} · {shot.caption.split('\n')[0] || t('previewNoCaption')}</span>
                      <span className={read.pt < 10 ? 'pv-pt under' : 'pv-pt'}>{read.pt.toFixed(1)}<em>pt</em></span>
                      <span className="muted small">{read.pt < 10 ? t('previewUnder') : t('previewPass')}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <SizeBar slots={slots} />
            <IssuesCard issues={issues} shotCount={studio.shots.length} onJump={jump} onFixHeadline={fixHeadline} onFixFeature={onClose} />
            <div className="pv-formula">{t('previewFormula')}</div>
          </div>
          <div className="pv-side">
            <span className="pv-mobile-note muted small">{t('previewShown')}</span>
            <StoreListing width={270} name={name} developer={dev} icon={studio.settings.icon} thumbs={thumbs} view={view} active={shown} />
            <ReadabilityCard read={read} featurePct={featureFix} />
          </div>
        </div>

        <div className="pv-foot">
          <span className="muted small">{t('previewFootNote')}</span>
          <div className="pv-foot-actions">
            <Button variant="ghost" size="sm" onClick={onClose}>{t('previewClose')}</Button>
            <Button variant="ghost" size="sm" onClick={() => void studio.runExportAll()} disabled={!studio.shots.length || studio.busy}>
              {t('previewExportAnyway')}
            </Button>
            <Button variant="primary" size="sm" onClick={() => void studio.runExportAll()} disabled={!studio.shots.length || studio.busy}>
              {t('previewExportAll')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
