import type { Shot, StudioTheme } from './types.ts';

/** The unit of work: one app listing. Icon, copy, shots and style all belong to it. */
export interface Project {
  id: string;
  name: string;
  icon: string;
  appName: string;
  tagline: string;
  theme: StudioTheme;
  shots: Shot[];
  updatedAt: number;
  createdAt: number;
}

export function newProjectId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function projectTitle(p: Pick<Project, 'name' | 'appName'>): string {
  return p.name.trim() || p.appName.trim() || 'Untitled project';
}
