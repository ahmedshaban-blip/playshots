/** Cloudflare Workers AI: REST route, response shape and the errors worth naming. */

export const CF_API = 'https://api.cloudflare.com/client/v4';
export const CF_DEFAULT_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const CF_FREE_NEURONS = 10000;

export const CF_NEEDS_PROXY =
  'Cloudflare does not allow browser calls (no CORS). Deploy the Worker in worker/ once, then paste its URL under Proxy in Settings.';

export function workersAiUrl(accountId: string, model: string): string {
  const id = accountId.trim().replace(/\/+$/, '');
  const name = model.trim().replace(/^\/+/, '') || CF_DEFAULT_MODEL;
  return `${CF_API}/accounts/${id}/ai/run/${name}`;
}

export interface WorkersImage {
  b64: string;
  mime: string;
}

/** {result:{image:"<base64 jpeg>"}} — the model docs call it a data URI ready string. */
export function parseWorkersAi(json: unknown): WorkersImage | null {
  const body = json as { result?: { image?: string } | string; image?: string };
  const result = body?.result;
  if (typeof result === 'string' && result.length > 100) return { b64: result, mime: 'image/jpeg' };
  const image = (result as { image?: string } | undefined)?.image ?? body?.image;
  if (typeof image === 'string' && image.length > 100) return { b64: image, mime: 'image/jpeg' };
  return null;
}

export interface CfFailure {
  message: string;
  fatal: boolean;
}

function hoursToUtcMidnight(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  return Math.max(1, Math.round((next - now.getTime()) / 3600000));
}

/**
 * Cloudflare answers every failure as {errors:[{code,message}]}. The codes that
 * matter here: 10000 (token rejected), 7003 (account route not found), 3036
 * (daily neurons spent), 3040 (out of capacity).
 */
export function describeWorkersAi(status: number, json: unknown, now = new Date()): CfFailure {
  const body = json as { errors?: { code?: number; message?: string }[] };
  const first = body?.errors?.[0];
  const code = Number(first?.code ?? 0);
  const raw = String(first?.message ?? '');

  if (code === 3036 || /daily free allocation|neurons/i.test(raw)) {
    return {
      fatal: true,
      message: `Cloudflare's free allowance is spent for today (10,000 Neurons, code 3036). It resets at 00:00 UTC — in about ${hoursToUtcMidnight(now)} hours. The key is fine; nothing will generate until then unless the account moves to Workers Paid.`,
    };
  }
  if (code === 3040) {
    return { fatal: false, message: 'Cloudflare is out of capacity for this model right now (3040). Try again in a minute.' };
  }
  if (code === 7003 || (status === 404 && !raw)) {
    return {
      fatal: true,
      message: 'Cloudflare could not find that account (7003). Copy the 32-character Account ID from the dashboard sidebar under Workers & Pages.',
    };
  }
  if (status === 401 || status === 403 || code === 10000) {
    return {
      fatal: true,
      message: 'Cloudflare rejected the API token (10000). Create a token with the Workers AI permission on that same account.',
    };
  }
  return { fatal: status >= 400 && status < 500, message: `Cloudflare answered ${status}${raw ? ` · ${raw}` : ''}` };
}
