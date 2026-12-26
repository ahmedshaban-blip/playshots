/**
 * Images arrive asynchronously, but the canvas paints from whatever the cache
 * holds at paint time. Anything that paints must therefore read the cache when
 * it paints, and be told when an image lands - otherwise the last paint is the
 * one made while the bitmap was still missing.
 */
export interface ImageCache {
  ensure(src: string | null, onLoad?: () => void): HTMLImageElement | null;
  get(src: string | null): HTMLImageElement | null;
  subscribe(listener: () => void): () => void;
}

type Loader = (src: string) => HTMLImageElement;

export function createImageCache(load: Loader): ImageCache {
  const cache = new Map<string, HTMLImageElement>();
  const pending = new Map<string, Promise<HTMLImageElement>>();
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const l of listeners) l();
  };

  const ensure = (src: string | null, onLoad?: () => void): HTMLImageElement | null => {
    if (!src) return null;
    const hit = cache.get(src);
    if (hit) return hit.naturalWidth ? hit : null;
    if (pending.has(src)) {
      // already loading: the subscription below still tells this caller when it lands
      if (onLoad) listeners.add(onLoad);
      return null;
    }
    const img = load(src);
    const task = new Promise<HTMLImageElement>((resolve, reject) => {
      img.onload = () => {
        cache.set(src, img);
        pending.delete(src);
        resolve(img);
        onLoad?.();
        notify();
      };
      img.onerror = () => reject(new Error('image failed to load'));
    });
    pending.set(src, task);
    task.catch(() => pending.delete(src));
    return null;
  };

  const get = (src: string | null): HTMLImageElement | null => {
    if (!src) return null;
    const hit = cache.get(src);
    return hit && hit.naturalWidth ? hit : null;
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return { ensure, get, subscribe };
}

const browserCache = createImageCache((src) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.src = src;
  return img;
});

export const ensureImage = browserCache.ensure;
export const getImage = browserCache.get;
export const subscribeImages = browserCache.subscribe;
