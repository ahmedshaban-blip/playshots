import { useCallback, useMemo, useState } from 'react';
import { DEFAULT_THEME } from '../../domain/model/defaults.ts';
import type { Settings, Shot, SizeKey, StudioTheme } from '../../domain/model/types.ts';
import { loadSettings, loadTheme, saveSettings, saveTheme, hasKey } from '../../data/storage/settings.ts';
import { generateFor } from '../services/generate-service.ts';
import { exportAll, exportOne } from '../services/export-service.ts';
import { shotsFromFiles } from './shot-factory.ts';
import { sampleShots } from './sample-shots.ts';
import { useSuggest } from './use-suggest.ts';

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
  const [log, setLog] = useState<LogLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [block, setBlock] = useState('');

  const active = useMemo(() => shots.find((s) => s.id === activeId) ?? shots[0] ?? null, [shots, activeId]);

  const notify = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast(''), 2400);
  }, []);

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
    const sample = sampleShots();
    setShots(sample);
    setActiveId(sample[0].id);
  }, []);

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
      const result = await generateFor(theme, settings);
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
      await exportAll(shots, theme, active?.id ?? '', settings.icon);
      notify('exportReady');
    } finally {
      setBusy(false);
    }
  }, [shots, theme, active, notify]);

  const runExportOne = useCallback(async () => {
    if (!active) return notify('exportEmpty');
    await exportOne(active, theme, sizeKey, settings.icon);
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
    setBlock,
    setActiveId,
    setSizeKey,
    setToast,
    notify,
    addFiles,
    loadSample,
    removeShot,
    updateShot,
    patchTheme,
    patchSettings,
    generateOne,
    generateAll,
    runExportAll,
    runExportOne,
    suggest,
  };
}

export type Studio = ReturnType<typeof useStudio>;
