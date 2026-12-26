import { useCallback, useEffect, useState } from 'react';
import { blankProject, type Project, type ProjectMeta } from '../../domain/model/project.ts';
import { listProjects, loadProject, removeProject, saveProject } from '../../data/storage/project-store.ts';
import { DEFAULT_THEME } from '../../domain/model/defaults.ts';
import { resumeProject } from '../../domain/rules/resume-project.ts';
import { loadRememberedProject, saveRememberedProject } from '../../data/storage/settings.ts';

function toMeta(p: Project): ProjectMeta {
  return { id: p.id, name: p.name, appName: p.appName, icon: p.icon, updatedAt: p.updatedAt };
}

/**
 * The project list. Switching flushes the open project first, so an edit made a
 * second before the click is never lost.
 */
export function useProjects(snapshot: () => Project, load: (project: Project) => void) {
  const [items, setItems] = useState<ProjectMeta[]>([]);
  const [activeId, setActiveId] = useState('');

  const refresh = useCallback(async () => {
    const rows = await listProjects();
    setItems(rows.map(toMeta));
    return rows;
  }, []);

  const open = useCallback(
    async (id: string) => {
      const current = snapshot();
      if (current.id && current.id !== id) await saveProject(current);
      const project = await loadProject(id);
      if (!project) return;
      load(project);
      setActiveId(project.id);
      saveRememberedProject(project.id);
      await refresh();
    },
    [snapshot, load, refresh],
  );

  const create = useCallback(async () => {
    const current = snapshot();
    if (current.id) await saveProject(current);
    const project = blankProject({ ...DEFAULT_THEME });
    await saveProject(project);
    load(project);
    setActiveId(project.id);
    await refresh();
    return project.id;
  }, [snapshot, load, refresh]);

  const remove = useCallback(
    async (id: string) => {
      await removeProject(id);
      const rows = await refresh();
      if (id === activeId) {
        const next = rows[0];
        if (next) await open(next.id);
        else await create();
      }
    },
    [activeId, refresh, open, create],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      const project = await loadProject(id);
      if (!project) return;
      await saveProject({ ...project, name });
      await refresh();
    },
    [refresh],
  );

  useEffect(() => {
    void refresh().then(async (rows) => {
      // Reopen the project he was last editing, not whichever record was written
      // last - a stale write from another tab must not swap his workspace.
      const resume = resumeProject(rows.map(toMeta), loadRememberedProject());
      if (resume) {
        const project = await loadProject(resume.id);
        if (project) {
          load(project);
          setActiveId(project.id);
          saveRememberedProject(project.id);
          return;
        }
      }
      // nothing stored yet: the open document becomes the first project, so the
      // sidebar always lists what he is working on
      void create();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { items, activeId, setActiveId, refresh, open, create, remove, rename };
}
