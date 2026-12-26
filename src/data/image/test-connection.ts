import type { Settings } from '../../domain/model/types.ts';
import { modelsEndpoint } from '../../domain/rules/endpoint.ts';
import { CF_API, CF_NEEDS_PROXY } from '../../domain/rules/workers-ai.ts';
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
/**
 * Cloudflare has no free "list models" shortcut in the browser: both checks go
 * through the proxy. tokens/verify proves the token, ai/models proves the
 * account and its Workers AI permission. Neither generates an image.
 */
async function testCloudflare(settings: Settings): Promise<TestResult> {
  const account = settings.cfAccountId.trim();
  const token = settings.cfToken.trim();
  if (!token) return { ok: false, message: 'Add the Cloudflare API token first.' };
  if (!account) return { ok: false, message: 'Add the Cloudflare account ID first.' };
  if (!proxyIsSet(settings.proxyUrl)) return { ok: false, message: CF_NEEDS_PROXY };

  const verify = await callViaProxy(settings.proxyUrl, { url: `${CF_API}/user/tokens/verify`, method: 'GET', key: token });
  if (verify.status === 401 || verify.status === 403) return { ok: false, message: 'Cloudflare rejected the token (401).' };
  const status = ((await verify.json().catch(() => null)) as { result?: { status?: string } } | null)?.result?.status;

  const list = await callViaProxy(settings.proxyUrl, {
    url: `${CF_API}/accounts/${account}/ai/models/search?per_page=200`,
    method: 'GET',
    key: token,
  });
  if (list.status === 404) return { ok: false, message: 'Token is valid, but that account ID was not found (404).' };
  if (list.status === 401 || list.status === 403) {
    return { ok: false, message: `Token is ${status ?? 'valid'}, but it has no Workers AI permission on that account.` };
  }
  const names = (((await list.json().catch(() => null)) as { result?: { name?: string }[] } | null)?.result ?? [])
    .map((m) => String(m.name ?? ''))
    .filter(Boolean);
  const wanted = settings.cfModel.trim();
  const found = wanted ? names.some((n) => n === wanted) : false;
  const head = `Token is ${status ?? 'valid'}, account found. ${names.length} Workers AI models`;
  return {
    ok: true,
    message: found ? `${head}, ${wanted} is available.` : `${head}${wanted ? `, ${wanted} is not listed` : ''}.`,
  };
}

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

    if (settings.provider === 'cloudflare') return await testCloudflare(settings);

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
