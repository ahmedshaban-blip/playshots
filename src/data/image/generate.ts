import { buildBackgroundPrompt } from '../../domain/rules/prompt.ts';
import type { Settings, StudioTheme } from '../../domain/model/types.ts';
import { generateGemini } from './gemini.ts';
import { generateOpenAI } from './openai.ts';

export interface GenerateArgs {
  theme: StudioTheme;
  settings: Settings;
  landscape: boolean;
}

/** One background image, from whichever provider the settings point at. */
export async function generateBackground({ theme, settings, landscape }: GenerateArgs): Promise<string> {
  if (settings.provider === 'gemini' && !settings.geminiKey.trim()) throw new Error('Add your Gemini key in Settings first');
  if (settings.provider === 'openai' && !settings.openaiKey.trim()) throw new Error('Add your OpenAI key in Settings first');
  if (settings.provider === 'none') throw new Error('No provider selected');

  const prompt = buildBackgroundPrompt(theme, settings, { landscape });
  return settings.provider === 'gemini'
    ? generateGemini(prompt, settings, landscape)
    : generateOpenAI(prompt, settings, landscape);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed to load'));
    img.src = src;
  });
}
