import type { Settings } from '../../domain/model/types.ts';
import { describeError } from './gemini.ts';

const ENDPOINT = 'https://api.openai.com/v1/images/generations';

export async function generateOpenAI(prompt: string, settings: Settings, landscape: boolean): Promise<string> {
  const payload = {
    model: settings.openaiModel,
    prompt,
    n: 1,
    size: landscape ? '1536x1024' : '1024x1536',
  };

  const proxy = settings.proxyUrl.trim().replace(/\/+$/, '');
  const res = proxy
    ? await fetch(proxy, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: ENDPOINT, key: settings.openaiKey.trim(), body: payload }),
      })
    : await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.openaiKey.trim()}` },
        body: JSON.stringify(payload),
      }).catch(() => {
        throw new Error('OpenAI refused the browser call (CORS). Add the Worker URL in Settings and try again.');
      });

  if (!res.ok) throw new Error(await describeError(res));
  const json = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = json?.data?.[0]?.b64_json;
  if (!b64) throw new Error('OpenAI returned no image data');
  return `data:image/png;base64,${b64}`;
}
