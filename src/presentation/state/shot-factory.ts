import type { Shot } from '../../domain/model/types.ts';

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyShot(src: string, caption = '', accent = '', badge = ''): Shot {
  return {
    id: newId(),
    src,
    caption,
    accent,
    badge,
    bg: null,
    bgStatus: 'idle',
    pills: [],
    offsetX: 0,
    offsetY: 0,
    phoneScale: 1,
    tilt: 0,
  };
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('could not read file'));
    reader.readAsDataURL(file);
  });
}

export async function shotsFromFiles(files: File[]): Promise<Shot[]> {
  const images = files.filter((f) => f.type.startsWith('image/'));
  const out: Shot[] = [];
  for (const file of images) {
    const src = await readFile(file);
    const base = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
    out.push(emptyShot(src, base, ''));
  }
  return out;
}
