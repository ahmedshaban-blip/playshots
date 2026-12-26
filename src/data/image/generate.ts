import { buildBackgroundPrompt } from '../../domain/rules/prompt.ts';
import { CF_DEFAULT_MODEL } from '../../domain/rules/workers-ai.ts';
import type { Settings, StudioTheme } from '../../domain/model/types.ts';
import { generateGemini } from './gemini.ts';
import { generateOpenAI } from './openai.ts';
import { generateCompatible } from './compatible.ts';
import { generateCloudflare } from './cloudflare.ts';

export interface GenerateArgs {
  theme: StudioTheme;
  settings: Settings;
  landscape: boolean;
}

/** One background image, from whichever provider the settings point at. */
export async function generateBackground({ theme, settings, landscape }: GenerateArgs): Promise<string> {
  const p = settings.provider;
  if (p === 'none') throw new Error('No provider selected');
  if (p === 'gemini' && !settings.geminiKey.trim()) throw new Error('Add your Gemini key in Settings first');
  if (p === 'openai' && !settings.openaiKey.trim()) throw new Error('Add your OpenAI key in Settings first');
  if (p === 'compatible' && !settings.compatKey.trim()) throw new Error('Add the provider key in Settings first');
  if (p === 'compatible' && !settings.compatBaseUrl.trim()) throw new Error('Add the provider base URL in Settings first');
  if (p === 'cloudflare' && !settings.cfAccountId.trim()) throw new Error('Add your Cloudflare account ID in Settings first');
  if (p === 'cloudflare' && !settings.cfToken.trim()) throw new Error('Add your Cloudflare API token in Settings first');
  if (p === 'cloudflare' && !settings.cfModel.trim()) settings = { ...settings, cfModel: CF_DEFAULT_MODEL };

  const prompt = buildBackgroundPrompt(theme, settings, { landscape });
  if (p === 'gemini') return generateGemini(prompt, settings, landscape);
  if (p === 'openai') return generateOpenAI(prompt, settings, landscape);
  if (p === 'cloudflare') return generateCloudflare(prompt, settings);
  return generateCompatible(prompt, settings, landscape);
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
