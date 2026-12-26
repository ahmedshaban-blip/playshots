import { useRef, useState } from 'react';
import { projectTitle } from '../../domain/model/project.ts';
import { useI18n } from '../../i18n/use-i18n.ts';
import type { Studio } from '../state/use-studio.ts';
import { Button } from '../ui/button.tsx';

function ago(ts: number): string {
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

/** Project history: the app's list of things, the way a chat app lists threads. */
export function Sidebar({ studio, onClose }: { studio: Studio; onClose: () => void }) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState('');
  const [draft, setDraft] = useState('');
  const { projects } = studio;

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <b>{t('projects')}</b>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="close">
          ✕
        </Button>
      </div>

      <div className="sidebar-list">
        {projects.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`proj${item.id === projects.activeId ? ' is-on' : ''}`}
            onClick={() => {
              void projects.open(item.id);
              onClose();
            }}
          >
            <span className="proj-icon" style={{ backgroundImage: item.icon ? `url(${item.icon})` : undefined }}>
              {item.icon ? '' : '◻'}
            </span>
            <span className="proj-text">
              {editing === item.id ? (
                <input
                  className="input proj-rename"
                  autoFocus
                  value={draft}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={() => {
                    if (draft.trim()) void projects.rename(item.id, draft.trim());
                    setEditing('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (draft.trim()) void projects.rename(item.id, draft.trim());
                      setEditing('');
                    }
                    if (e.key === 'Escape') setEditing('');
                  }}
                />
              ) : (
                <b>{projectTitle(item)}</b>
              )}
              <span className="muted small">{ago(item.updatedAt)}</span>
            </span>
            <span
              className="proj-edit"
              role="button"
              tabIndex={0}
              aria-label="rename"
              onClick={(e) => {
                e.stopPropagation();
                setEditing(item.id);
                setDraft(projectTitle(item));
              }}
            >
              ✎
            </span>
          </button>
        ))}
        {projects.items.length === 0 ? <p className="muted small">{t('noProjects')}</p> : null}
      </div>

      <div className="sidebar-foot">
        <Button
          wide
          onClick={() => {
            void projects.create();
            onClose();
          }}
        >
          ＋ {t('newProject')}
        </Button>
        <div className="row2">
          <Button size="sm" variant="ghost" onClick={() => void studio.exportProject()}>
            {t('exportProject')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
            {t('importProject')}
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) await studio.importProject(file);
            onClose();
          }}
        />
      </div>
    </aside>
  );
}
