import type { Settings, StudioTheme } from '../../domain/model/types.ts';
import { generateBackground } from '../../data/image/generate.ts';
import { adviceFor, blockKind, isFatal } from '../../domain/rules/quota.ts';

export interface GenResult {
  bg: string | null;
  error?: string;
  /** One actionable line, only for errors no retry can fix. */
  advice?: string;
  fatal?: boolean;
}

/** Generates one background and returns it as a data URL; never throws. */
export async function generateFor(theme: StudioTheme, settings: Settings, landscape = false): Promise<GenResult> {
  try {
    return { bg: await generateBackground({ theme, settings, landscape }) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'generation failed';
    const kind = blockKind(message);
    const fatal = isFatal(kind);
    return { bg: null, error: message, advice: fatal ? adviceFor(kind, settings.provider) : undefined, fatal };
  }
}
