import type { Project } from '../../domain/model/project.ts';
import { allRecords, deleteRecord, getRecord, putRecord } from './db.ts';

const FILE_KIND = 'playshots.project';
const FILE_VERSION = 1;

export async function listProjects(): Promise<Project[]> {
  try {
    const rows = await allRecords<Project>();
    return rows.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function loadProject(id: string): Promise<Project | null> {
  try {
    return (await getRecord<Project>(id)) ?? null;
  } catch {
    return null;
  }
}

export async function saveProject(project: Project): Promise<void> {
  try {
    await putRecord({ ...project, updatedAt: Date.now() });
  } catch {
    /* private mode or quota: the session keeps working, nothing is persisted */
  }
}

export async function removeProject(id: string): Promise<void> {
  try {
    await deleteRecord(id);
  } catch {
    /* ignore */
  }
}

/** One file, everything inside: shots and icon are data URLs, so nothing is lost. */
export function exportProjectFile(project: Project): string {
  return JSON.stringify({ kind: FILE_KIND, version: FILE_VERSION, project }, null, 2);
}

export function parseProjectFile(text: string): Project {
  const parsed = JSON.parse(text) as { kind?: string; project?: Project };
  if (parsed?.kind !== FILE_KIND || !parsed.project) throw new Error('This is not a PlayShots project file');
  const p = parsed.project;
  if (!p.id || !Array.isArray(p.shots) || !p.theme) throw new Error('The project file is missing its shots or style');
  return p;
}
