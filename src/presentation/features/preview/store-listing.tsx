import { useI18n } from '../../../i18n/use-i18n.ts';

interface Props {
  width: number;
  name: string;
  developer: string;
  icon: string;
  thumbs: string[];
  view: 'page' | 'search';
  active: number;
}

/** The Play listing as the eye meets it: icon, name, install, the row of shots. */
export function StoreListing({ width, name, developer, icon, thumbs, view, active }: Props) {
  const { t } = useI18n();
  const s = width / 270;
  const tile = width * 0.268;
  return (
    <div className="store-phone" style={{ width, fontSize: 11 * s }}>
      <div className="store-phone-bar" style={{ paddingInline: 14 * s, height: 26 * s }}>
        <span style={{ fontSize: 10 * s }}>9:41</span>
        <span className="store-phone-glyphs">
          <i style={{ width: 11 * s, height: 7 * s }} />
          <i style={{ width: 10 * s, height: 8 * s, borderRadius: 3 * s }} />
          <i style={{ width: 14 * s, height: 7 * s, borderRadius: 2 * s }} />
        </span>
      </div>
      <div className="store-phone-head" style={{ paddingInline: 12 * s, paddingTop: 4 * s }}>
        <span className="store-phone-ic" style={{ width: 15 * s }}>⋮</span>
        <span className="store-phone-title">{view === 'search' ? t('previewSearchTitle') : name}</span>
        <span className="store-phone-ic" style={{ width: 15 * s }}>↗</span>
      </div>
      {view === 'search' ? (
        <div className="store-search" style={{ margin: `${8 * s}px ${12 * s}px` }}>
          <div className="store-search-field" style={{ height: 24 * s, borderRadius: 12 * s, fontSize: 9 * s }}>
            {name}
          </div>
        </div>
      ) : null}
      <div className="store-app" style={{ padding: `${6 * s}px ${12 * s}px`, gap: 9 * s }}>
        <div className="store-app-text">
          <b style={{ fontSize: 14 * s }}>{name}</b>
          <span style={{ fontSize: 9 * s }}>{developer}</span>
        </div>
        <span className="store-app-icon" style={{ width: 44 * s, height: 44 * s, borderRadius: 10 * s }}>
          {icon ? <img src={icon} alt="" /> : <em style={{ fontSize: 18 * s }}>{name.slice(0, 1)}</em>}
        </span>
      </div>
      <div style={{ padding: `0 ${12 * s}px` }}>
        <div className="store-install" style={{ height: 26 * s, borderRadius: 13 * s, fontSize: 11 * s }}>
          {t('previewInstall')}
        </div>
      </div>
      <div className="store-row" style={{ margin: `${10 * s}px ${12 * s}px 0`, gap: 4 * s }}>
        {thumbs.slice(0, 3).map((src, i) => (
          <img
            key={i}
            src={src}
            alt=""
            className={i === active ? 'store-tile on' : 'store-tile'}
            style={{ width: tile, height: tile * 1.78, borderRadius: 4 * s }}
          />
        ))}
        {thumbs.length === 0 ? <div className="store-tile empty" style={{ width: '100%', height: tile * 1.4 }}>{t('previewNoShots')}</div> : null}
      </div>
      <div className="store-dots" style={{ margin: `${7 * s}px 0`, gap: 3 * s }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={i === active ? 'on' : ''} style={{ width: 4 * s, height: 4 * s }} />
        ))}
      </div>
      <div className="store-about" style={{ padding: `0 ${12 * s}px` }}>
        <b style={{ fontSize: 10 * s }}>{t('previewAbout')}</b>
        <i style={{ width: '86%', height: 5 * s }} />
        <i style={{ width: '100%', height: 5 * s }} />
        <i style={{ width: '72%', height: 5 * s }} />
        <i style={{ width: '94%', height: 5 * s }} />
        <i style={{ width: '60%', height: 5 * s }} />
      </div>
    </div>
  );
}
