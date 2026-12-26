import type { ProjectMeta } from '../model/project.ts';

/**
 * Which project the studio opens on load. It must be the one he was last working
 * on, not simply the most recently written record: a stale autosave from another
 * tab would otherwise swap his workspace, and his app name, out from under him.
 */
export function resumeProject(rows: ProjectMeta[], rememberedId: string): ProjectMeta | null {
  if (!rows.length) return null;
  const remembered = rememberedId ? rows.find((r) => r.id === rememberedId) : undefined;
  return remembered ?? rows[0];
}
