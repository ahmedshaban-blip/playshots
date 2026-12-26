const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement>>();

export function ensureImage(src: string | null, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const hit = cache.get(src);
  if (hit) return hit.complete && hit.naturalWidth ? hit : null;
  if (pending.has(src)) return null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  const task = new Promise<HTMLImageElement>((resolve, reject) => {
    img.onload = () => {
      cache.set(src, img);
      resolve(img);
      onLoad?.();
    };
    img.onerror = () => reject(new Error('image failed to load'));
  });
  pending.set(src, task);
  img.src = src;
  task.catch(() => pending.delete(src));
  return null;
}

export function getImage(src: string | null): HTMLImageElement | null {
  if (!src) return null;
  const hit = cache.get(src);
  return hit && hit.naturalWidth ? hit : null;
}
