/**
 * The stage paints from the cache as it is at paint time. Resolving these here,
 * inside the paint path, is what makes a late-loading bitmap show up without an
 * interaction: a captured snapshot would still be the empty state.
 */
export interface StageImageSources {
  screen: string | null;
  background: string | null;
  icon: string | null;
  frame: string | null;
}

export interface StageImages {
  screen: HTMLImageElement | null;
  background: HTMLImageElement | null;
  icon: HTMLImageElement | null;
  frame: HTMLImageElement | null;
}

export function stageImages(
  srcs: StageImageSources,
  lookup: (src: string | null) => HTMLImageElement | null,
): StageImages {
  return {
    screen: lookup(srcs.screen),
    background: lookup(srcs.background),
    icon: lookup(srcs.icon),
    frame: lookup(srcs.frame),
  };
}
