/**
 * Optional proxy for providers that block browser calls.
 * The API key travels with each request and is never stored here.
 *
 *   npx wrangler deploy
 *
 * Set ALLOWED_HOSTS (comma separated) in wrangler.toml [vars] to pin it to the
 * providers you actually use. With no ALLOWED_HOSTS every https host is allowed,
 * but only on the three OpenAI-compatible routes below.
 */
const ROUTES = ['/images/generations', '/chat/completions', '/models'];
// Cloudflare Workers AI (and its token/model lookups) live under prefixes.
const PREFIXES = ['/ai/run/', '/ai/models/', '/user/tokens/verify'];

function cors(origin) {
  return {
    'access-control-allow-origin': origin || '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
  };
}

function allowedTarget(url, env) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const routed =
    ROUTES.some((route) => parsed.pathname.endsWith(route)) ||
    PREFIXES.some((prefix) => parsed.pathname.includes(prefix));
  if (!routed) return false;
  const hosts = (env.ALLOWED_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean);
  return hosts.length === 0 || hosts.includes(parsed.host);
}

export default {
  async fetch(request, env) {
    const headers = cors(request.headers.get('origin'));
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });

    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response('Bad JSON', { status: 400, headers });
    }

    const { url, key, body, method } = payload || {};
    if (!allowedTarget(url, env)) return new Response('Target not allowed', { status: 403, headers });

    const upstream = await fetch(url, {
      method: method === 'GET' ? 'GET' : 'POST',
      headers: {
        'content-type': 'application/json',
        ...(key ? { authorization: `Bearer ${key}` } : {}),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: { ...headers, 'content-type': upstream.headers.get('content-type') || 'application/json' },
    });
  },
};
