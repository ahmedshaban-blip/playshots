import type { Settings, StudioTheme } from '../../domain/model/types.ts';
import { generateBackground } from '../../data/image/generate.ts';

export interface GenResult {
  bg: string | null;
  error?: string;
}

/** Generates one background and returns it as a data URL; never throws. */
export async function generateFor(theme: StudioTheme, settings: Settings, landscape = false): Promise<GenResult> {
  try {
    const bg = await generateBackground({ theme, settings, landscape });
    return { bg };
  } catch (error) {
    return { bg: null, error: error instanceof Error ? error.message : 'generation failed' };
  }
}
