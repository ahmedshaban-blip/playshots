import type { Settings } from '../../domain/model/types.ts';
import {
  CF_DEFAULT_MODEL,
  CF_NEEDS_PROXY,
  describeWorkersAi,
  parseWorkersAi,
  workersAiUrl,
} from '../../domain/rules/workers-ai.ts';
import { callViaProxy, proxyIsSet } from './proxy.ts';

/**
 * Cloudflare Workers AI over the Worker proxy: its REST API sends no CORS
 * headers, so the browser cannot reach it directly.
 */
export async function generateCloudflare(prompt: string, settings: Settings): Promise<string> {
  const account = settings.cfAccountId.trim();
  const token = settings.cfToken.trim();
  const model = settings.cfModel.trim() || CF_DEFAULT_MODEL;
  if (!account) throw new Error('Add your Cloudflare account ID in Settings first');
  if (!token) throw new Error('Add a Cloudflare API token with the Workers AI permission first');
  if (!proxyIsSet(settings.proxyUrl)) throw new Error(CF_NEEDS_PROXY);

  const body = { prompt: prompt.slice(0, 2048), steps: 4, seed: Math.floor(Math.random() * 1_000_000) };
  const res = await callViaProxy(settings.proxyUrl, { url: workersAiUrl(account, model), key: token, body });

  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new Error(describeWorkersAi(res.status, json).message);
  }
  const image = parseWorkersAi(await res.json().catch(() => null));
  if (!image) throw new Error(`Cloudflare answered without an image. ${model} may not be an image model.`);
  return `data:${image.mime};base64,${image.b64}`;
}
