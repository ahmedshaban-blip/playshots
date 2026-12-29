import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { migrateTheme } from '../../domain/model/migrate.ts';
import { DEFAULT_THEME, SAMPLE_BRAND } from '../../domain/model/defaults.ts';
import { brandTheme } from '../../domain/rules/brand.ts';
import { exportProjectFile, parseProjectFile, saveProject } from '../../data/storage/project-store.ts';
import type { Project } from '../../domain/model/project.ts';
import { useProjects } from './use-projects.ts';
import type { Settings, Shot, SizeKey, StudioTheme } from '../../domain/model/types.ts';
import { loadSettings, loadTheme, saveSettings, saveTheme, hasKey } from '../../data/storage/settings.ts';
import { generateFor } from '../services/generate-service.ts';
import { exportAll, exportOne } from '../services/export-service.ts';
import { shotsFromFiles } from './shot-factory.ts';
import { sampleShots } from './sample-shots.ts';
import { useSuggest } from './use-suggest.ts';
import type { BlockId } from '../../domain/rules/text-runs.ts';
import { useBlockActions } from './use-block-actions.ts';

export interface LogLine {
  id: string;
  text: string;
  tone: 'ok' | 'err' | 'info';
}
export function useStudio() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [activeId, setActiveId] = useState('');
  const [theme, setTheme] = useState<StudioTheme>(() => loadTheme(DEFAULT_THEME));
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [sizeKey, setSizeKey] = useState<SizeKey>('phone');
  // which text element on the canvas is selected. Every element is a block id -
  // the headline, the app name, the tagline - so the frame, the dock and the field
  // ask the same question of any of them instead of knowing about one.
  const [selected, setSelected] = useState<BlockId | null>(null);
  // the characters selected inside the open field, in the block's own index space:
  // the dock styles this piece instead of the whole block
  const [runRange, setRunRange] = useState<{ from: number; to: number } | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; action?: { label: string; run: () => void } } | null>(null);
  const [block, setBlock] = useState('');
  const [projectId, setProjectId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const createdRef = useRef(Date.now());

  // A toast carries an optional action: the one thing the user may want to undo is
  // the change that just took something away, so the offer lives next to the words.
  const notify = useCallback((text: string, action?: { label: string; run: () => void }) => {
    setToast({ text, action });
    window.setTimeout(() => setToast(null), action ? 7000 : 2400);
  }, []);

  const snapshot = useCallback(
    (): Project => ({
      id: projectId,
      name: projectName,
      icon: settings.icon,
      // what he typed wins over the theme's copy: the brand fields are the input
      appName: settings.appName.trim() || theme.appName,
      tagline: settings.tagline.trim() || theme.tagline,
      theme,
      copyLang: settings.copyLang,
      shots,
      createdAt: createdRef.current,
      updatedAt: Date.now(),
    }),
    [projectId, projectName, settings.icon, settings.appName, settings.tagline, settings.copyLang, theme, shots],
  );

  const loadIntoState = useCallback((p: Project) => {
    setProjectId(p.id);
    setProjectName(p.name ?? '');
    createdRef.current = p.createdAt ?? Date.now();
    setShots((p.shots ?? []).map((s) => ({ ...s, bgStatus: s.bg ? 'done' : 'idle' })));
    setTheme(migrateTheme({ ...DEFAULT_THEME, ...p.theme }));
    setActiveId(p.shots?.[0]?.id ?? '');
    setSettings((prev) => {
      const next = {
        ...prev,
        icon: p.icon ?? '',
        appName: p.appName ?? '',
        tagline: p.tagline ?? '',
        // the project's language is the single source for every generated text
        copyLang: p.copyLang ?? prev.copyLang,
      };
      saveSettings(next);
      return next;
    });
    setHydrated(true);
  }, []);

  const projects = useProjects(snapshot, loadIntoState);

  const exportProject = useCallback(async () => {
    const text = exportProjectFile(snapshot());
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(projectName || theme.appName || 'project').replace(/[^\w\u0600-\u06FF -]+/g, '')}.playshots.json`;
    link.click();
    URL.revokeObjectURL(url);
    notify('exportReady');
  }, [snapshot, projectName, theme.appName, notify]);

  const importProject = useCallback(
    async (file: File) => {
      try {
        const project = parseProjectFile(await file.text());
        await saveProject(project);
        await projects.refresh();
        await projects.open(project.id);
        notify('importReady');
      } catch (error) {
        notify(error instanceof Error ? error.message : 'import failed');
      }
    },
    [projects, notify],
  );

  /** Autosave: one debounced write per edit burst, images included. */
  useEffect(() => {
    if (!hydrated || !projectId) return;
    const timer = setTimeout(() => {
      void saveProject({
        id: projectId,
        name: projectName || theme.appName,
        icon: settings.icon,
        appName: settings.appName.trim() || theme.appName,
        tagline: settings.tagline.trim() || theme.tagline,
        theme,
        copyLang: settings.copyLang,
        shots,
        createdAt: createdRef.current,
        updatedAt: Date.now(),
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [hydrated, projectId, projectName, settings.icon, settings.appName, settings.tagline, settings.copyLang, theme, shots]);

  const active = useMemo(() => shots.find((s) => s.id === activeId) ?? shots[0] ?? null, [shots, activeId]);

  const pushLog = useCallback((text: string, tone: LogLine['tone'] = 'info') => {
    setLog((prev) => {
      if (prev[0]?.text === text) return prev;
      return [{ id: Math.random().toString(36).slice(2), text, tone }, ...prev].slice(0, 40);
    });
  }, []);

  const updateShot = useCallback((id: string, patch: Partial<Shot>) => {
    setShots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const addFiles = useCallback(
    async (files: File[]) => {
      const created = await shotsFromFiles(files);
      if (!created.length) return;
      setShots((prev) => [...prev, ...created]);
      setActiveId((prev) => prev || created[0].id);
      notify(`${created.length}`);
    },
    [notify],
  );

  const loadSample = useCallback(() => {
    void sampleShots().then((sample) => {
      setShots(sample);
      setActiveId(sample[0].id);
      // The sample is a news app, so its lockup is that app: with an empty brand the
      // painter draws an 'App name' placeholder that is not a block and cannot be
      // selected or edited. A project that already has a name keeps it.
      const brand: { appName?: string; tagline?: string } = {};
      if (!settings.appName.trim()) brand.appName = SAMPLE_BRAND.appName;
      if (!settings.tagline.trim()) brand.tagline = SAMPLE_BRAND.tagline;
      if (!brand.appName && !brand.tagline) return;
      setSettings((prev) => {
        const next = { ...prev, ...brand };
        saveSettings(next);
        return next;
      });
      setTheme((prev) => {
        const next = { ...prev, ...brand };
        saveTheme(next);
        return next;
      });
    });
  }, [settings.appName, settings.tagline]);

  const removeShot = useCallback((id: string) => {
    setShots((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const patchTheme = useCallback((patch: Partial<StudioTheme>) => {
    setTheme((prev) => {
      const next = { ...prev, ...patch };
      saveTheme(next);
      return next;
    });
  }, []);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  /**
   * A lockup line edited on the canvas.
   *
   * The name and the tagline are the project's, not the shot's, and they live in
   * the settings fields. An edit on the canvas writes the field and the theme's
   * copy in one go, when the field closes - not on every keystroke - so the panel
   * and the canvas never show two different names, and one edit is one change.
   */
  const commitBrand = useCallback(
    (block: 'appName' | 'tagline', text: string) => {
      const clean = text.replace(/\s+/g, ' ').trim();
      patchSettings(block === 'appName' ? { appName: clean } : { tagline: clean });
      patchTheme(block === 'appName' ? { appName: clean } : { tagline: clean });
    },
    [patchSettings, patchTheme],
  );

  const blockActions = useBlockActions({
    active,
    theme,
    settings,
    commitBrand,
    appName: settings.appName.trim() || theme.appName,
    tagline: settings.tagline.trim() || theme.tagline,
    updateShot,
    setSelected,
    notify,
  });

  const suggest = useSuggest({ shots, settings, updateShot, pushLog, notify });

  const generateOne = useCallback(
    async (id: string): Promise<'ok' | 'stop'> => {
      const shot = shots.find((s) => s.id === id);
      if (!shot) return 'ok';
      if (!hasKey(settings)) {
        pushLog('no API key — using the drawn background', 'info');
        updateShot(id, { bg: null, bgStatus: 'idle' });
        return 'stop';
      }
      updateShot(id, { bgStatus: 'busy', bgError: undefined });
      const result = await generateFor(brandTheme(theme, settings), settings);
      updateShot(id, result.bg ? { bg: result.bg, bgStatus: 'done' } : { bgStatus: 'error', bgError: result.error });
      pushLog(result.bg ? `✓ ${shot.caption.slice(0, 22)}` : `✕ ${result.error}`, result.bg ? 'ok' : 'err');
      if (result.fatal && result.advice) {
        setBlock(result.advice);
        notify('stopped — see the note above');
        return 'stop';
      }
      return 'ok';
    },
    [shots, settings, theme, pushLog, updateShot, notify],
  );

  /** Stops at the first error no retry can fix, so one cause reads as one line. */
  const generateAll = useCallback(async () => {
    if (!shots.length) return;
    setBusy(true);
    setBlock('');
    for (const shot of shots) {
      if ((await generateOne(shot.id)) === 'stop') break;
    }
    setBusy(false);
  }, [shots, generateOne]);

  const runExportAll = useCallback(async () => {
    if (!shots.length) return notify('exportEmpty');
    setBusy(true);
    try {
      await exportAll(shots, brandTheme(theme, settings), active?.id ?? '', settings.icon);
      notify('exportReady');
    } finally {
      setBusy(false);
    }
  }, [shots, theme, active, notify]);

  const runExportOne = useCallback(async () => {
    if (!active) return notify('exportEmpty');
    await exportOne(active, brandTheme(theme, settings), sizeKey, settings.icon);
    notify('exportReady');
  }, [active, theme, sizeKey, notify]);

  return {
    shots,
    active,
    activeId: active?.id ?? '',
    theme,
    settings,
    sizeKey,
    log,
    busy,
    toast,
    block,
    projectId,
    projectName,
    setProjectName,
    projects,
    exportProject,
    importProject,
    setBlock,
    setActiveId,
    setSizeKey,
    selected,
    setSelected,
    runRange,
    setRunRange,
    setToast,
    notify,
    addFiles,
    loadSample,
    removeShot,
    updateShot,
    patchTheme,
    patchSettings,
    commitBrand,
    generateOne,
    generateAll,
    runExportAll,
    runExportOne,
    suggest,
    deleteBlock: blockActions.deleteBlock,
    duplicateBlock: blockActions.duplicateBlock,
    moveBlock: blockActions.moveBlock,
    setText: blockActions.setText,
    translateBlock: blockActions.translateBlock,
  };
}

export type Studio = ReturnType<typeof useStudio>;
