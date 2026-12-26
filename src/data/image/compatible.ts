import type { Settings } from '../../domain/model/types.ts';
import { CORS_HINT, imagesEndpoint, parseImageResponse } from '../../domain/rules/endpoint.ts';
import { describeError } from './gemini.ts';
import { callViaProxy, proxyIsSet } from './proxy.ts';

async function urlToDataUrl(url: string): Promise<string> {
  const res = await fetch(url).catch(() => {
    throw new Error(`The provider returned an image URL the browser could not read. ${CORS_HINT}`);
  });
  if (!res.ok) throw new Error(`image download failed: ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('image could not be read'));
    reader.readAsDataURL(blob);
  });
}

/** Any provider that speaks the OpenAI image format. */
export async function generateCompatible(prompt: string, settings: Settings, landscape: boolean): Promise<string> {
  const base = settings.compatBaseUrl.trim();
  const model = settings.compatModel.trim();
  if (!base) throw new Error('Add the provider base URL first');
  if (!model) throw new Error('Add the model id first');

  const body: Record<string, unknown> = { model, prompt, n: 1 };
  const size = settings.compatSize.trim() || (landscape ? '1536x1024' : '1024x1536');
  body.size = size;

  const url = imagesEndpoint(base);
  const res = proxyIsSet(settings.proxyUrl)
    ? await callViaProxy(settings.proxyUrl, { url, key: settings.compatKey.trim(), body })
    : await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${settings.compatKey.trim()}` },
        body: JSON.stringify(body),
      }).catch(() => {
        throw new Error(CORS_HINT);
      });

  if (!res.ok) throw new Error(await describeError(res));
  const parsed = parseImageResponse(await res.json());
  if (!parsed) throw new Error('The provider answered without an image. Check the model supports image output.');
  if (parsed.b64) return `data:${parsed.mime ?? 'image/png'};base64,${parsed.b64}`;
  return urlToDataUrl(parsed.url as string);
}
