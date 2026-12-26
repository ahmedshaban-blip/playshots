import type { Shot } from '../../../domain/model/types.ts';
import { useI18n } from '../../../i18n/use-i18n.ts';
import { GLYPHS } from '../../../render/canvas/glyphs.ts';
import { Button } from '../../ui/button.tsx';
import { useEffect, useState } from 'react';
import { analyzeCapture } from '../../../render/canvas/capture-profile.ts';
import { fitScreen } from '../../../domain/rules/screen-fit.ts';
import { frameForShot } from '../../../render/canvas/frames.ts';
import { getImage } from '../../../render/image-cache.ts';

interface Props {
  index: number;
  shot: Shot;
  active: boolean;
  suggesting: boolean;
  onSelect: () => void;
  onPatch: (patch: Partial<Shot>) => void;
  onGenerate: () => void;
  onSuggest: () => void;
  onRemove: () => void;
}

export function ShotCard({ index, shot, active, suggesting, onSelect, onPatch, onGenerate, onSuggest, onRemove }: Props) {
  const { t } = useI18n();
  const status = shot.bgStatus;
  const [fitNote, setFitNote] = useState('');

  // One plain line, only when the screen fit did something visible.
  useEffect(() => {
    const image = getImage(shot.src);
    if (!image) {
      setFitNote('');
      return;
    }
    const device = frameForShot(image);
    const profile = analyzeCapture(image, device.cutoutSpan);
    const fit = fitScreen(profile, device, 'auto');
    if (profile.ownBar) setFitNote(t('fitOwnBar'));
    else if (fit.bandTop > 0.002) setFitNote(t('fitHeaderClear'));
    else setFitNote('');
  }, [shot.src, t]);
  return (
    <div className={`shot-card${active ? ' is-active' : ''}`}>
      <img className="shot-thumb" src={shot.src} alt="" onClick={onSelect} draggable={false} />
      <div className="shot-fields">
        {shot.pills.filter((p) => p.trim()).length > 0 && (
          <div className="pill-icons">
            {shot.pills.filter((p) => p.trim()).map((_, i) => (
              <select
                key={i}
                className="select"
                aria-label={`${t('pillIcon')} ${i + 1}`}
                value={shot.pillIcons?.[i] ?? 'app'}
                onChange={(e) => {
                  const next = [...(shot.pillIcons ?? [])];
                  while (next.length < shot.pills.length) next.push('app');
                  next[i] = e.target.value;
                  onPatch({ pillIcons: next });
                }}
              >
                {GLYPHS.map((g) => (
                  <option key={g} value={g}>
                    {g === 'app' ? t('appIcon') : t(`glyph_${g}`)}
                  </option>
                ))}
              </select>
            ))}
          </div>
        )}
        {fitNote && <p className="muted small fit-note">{fitNote}</p>}
        <div className="shot-head">
          <span className="mono">#{index + 1}</span>
          <span className="status-pill" data-s={status} title={shot.bgError ?? ''}>
            {t(status === 'busy' ? 'generating' : status === 'done' ? 'done' : status === 'error' ? 'failed' : 'idle')}
          </span>
        </div>
        <div className="caption-row">
          <input
            className="input"
            value={shot.caption}
            placeholder={t('captionHint')}
            onFocus={onSelect}
            onChange={(e) => onPatch({ caption: e.target.value })}
          />
          <Button size="sm" variant="ghost" onClick={onSuggest} disabled={suggesting} title={t('suggest')}>
            {suggesting ? '…' : '✨'}
          </Button>
        </div>
        <div className="row2">
          <input
            className="input"
            value={shot.accent}
            placeholder={t('accent')}
            onChange={(e) => onPatch({ accent: e.target.value })}
          />
          <input
            className="input"
            value={shot.badge}
            placeholder={t('badge')}
            onChange={(e) => onPatch({ badge: e.target.value })}
          />
        </div>
        <textarea
          className="textarea pills-input"
          rows={3}
          value={shot.pills.join('\n')}
          placeholder={t('pills')}
          onChange={(e) => onPatch({ pills: e.target.value.split('\n').map((line) => line.trimStart()) })}
        />
        {shot.pills.filter((p) => p.trim()).length > 0 && (
          <div className="pill-icons">
            {shot.pills.filter((p) => p.trim()).map((_, i) => (
              <select
                key={i}
                className="select"
                aria-label={`${t('pillIcon')} ${i + 1}`}
                value={shot.pillIcons?.[i] ?? 'app'}
                onChange={(e) => {
                  const next = [...(shot.pillIcons ?? [])];
                  while (next.length < shot.pills.length) next.push('app');
                  next[i] = e.target.value;
                  onPatch({ pillIcons: next });
                }}
              >
                {GLYPHS.map((g) => (
                  <option key={g} value={g}>
                    {g === 'app' ? t('appIcon') : t(`glyph_${g}`)}
                  </option>
                ))}
              </select>
            ))}
          </div>
        )}
        {fitNote && <p className="muted small fit-note">{fitNote}</p>}
        <div className="shot-head">
          <Button size="sm" onClick={onGenerate} disabled={status === 'busy'}>
            {t('genThis')}
          </Button>
          <Button size="sm" variant="ghost" onClick={onRemove}>
            {t('remove')}
          </Button>
        </div>
      </div>
    </div>
  );
}
