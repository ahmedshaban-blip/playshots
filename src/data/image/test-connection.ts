import type { Settings } from '../../domain/model/types.ts';
import { modelsEndpoint } from '../../domain/rules/endpoint.ts';
import { callViaProxy, proxyIsSet } from './proxy.ts';

export interface TestResult {
  ok: boolean;
  message: string;
}

const GEMINI_MODELS = 'https://generativelanguage.googleapis.com/v1beta/models';

async function readModels(res: Response): Promise<string[]> {
  const json = (await res.json().catch(() => ({}))) as {
    data?: { id?: string }[];
    models?: { name?: string }[];
  };
  if (Array.isArray(json.data)) return json.data.map((m) => String(m.id ?? '')).filter(Boolean);
  if (Array.isArray(json.models)) return json.models.map((m) => String(m.name ?? '').replace('models/', '')).filter(Boolean);
  return [];
}

/**
 * Checks a provider without spending anything: it lists models, which is free on
 * every provider here, and reports whether the configured model id is offered.
 */
export async function testConnection(settings: Settings): Promise<TestResult> {
  if (settings.provider === 'none') return { ok: false, message: 'Pick a provider first.' };

  try {
    if (settings.provider === 'gemini') {
      const key = settings.geminiKey.trim();
      if (!key) return { ok: false, message: 'Add the Gemini key first.' };
      const res = await fetch(`${GEMINI_MODELS}?key=${encodeURIComponent(key)}`);
      if (!res.ok) return { ok: false, message: `Gemini answered ${res.status}. The key was rejected.` };
      const models = await readModels(res);
      const wanted = settings.geminiModel.replace('models/', '');
      const found = models.some((m) => m === wanted);
      return {
        ok: true,
        message: found
          ? `Key works. ${models.length} models, ${wanted} is available.`
          : `Key works. ${models.length} models, but ${wanted} is not in the list.`,
      };
    }

    const base = settings.provider === 'openai' ? 'https://api.openai.com/v1' : settings.compatBaseUrl.trim();
    const key = settings.provider === 'openai' ? settings.openaiKey.trim() : settings.compatKey.trim();
    const model = settings.provider === 'openai' ? settings.openaiModel.trim() : settings.compatModel.trim();
    if (!base) return { ok: false, message: 'Add the base URL first.' };

    const url = modelsEndpoint(base);
    const res = proxyIsSet(settings.proxyUrl)
      ? await callViaProxy(settings.proxyUrl, { url, method: 'GET', key })
      : await fetch(url, { headers: { authorization: `Bearer ${key}` } }).catch(() => {
          return new Response(JSON.stringify({ error: 'cors' }), { status: 0 });
        });

    if (res.status === 0) return { ok: false, message: 'Blocked by the browser (CORS). Add the Worker URL and retry.' };
    if (res.status === 404) return { ok: false, message: '404 on /models. The base URL is probably wrong.' };
    if (!res.ok) return { ok: false, message: `Reachable, but the key was rejected (${res.status}).` };

    const models = await readModels(res);
    const found = model ? models.includes(model) : false;
    const who = key ? 'the key works' : 'no key entered yet';
    return {
      ok: true,
      message: found
        ? `Reachable, ${who}. ${models.length} models, ${model} is available.`
        : `Reachable, ${who}. ${models.length} models${model ? `, ${model} is not listed` : ''}.`,
    };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Connection test failed.' };
  }
}
