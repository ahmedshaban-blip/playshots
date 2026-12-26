/**
 * Optional proxy for providers that block browser calls (OpenAI).
 * The API key travels with each request and is never stored here.
 *
 *   npx wrangler deploy
 */
const ALLOWED = new Set(['https://api.openai.com/v1/images/generations']);

export default {
  async fetch(request) {
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-max-age': '86400',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

    let payload;
    try {
      payload = await request.json();
    } catch {
      return new Response('Bad JSON', { status: 400, headers: cors });
    }

    const { url, key, body } = payload || {};
    if (!ALLOWED.has(url)) return new Response('Target not allowed', { status: 403, headers: cors });
    if (typeof key !== 'string' || key.length < 10) return new Response('Missing key', { status: 400, headers: cors });

    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify(body ?? {}),
    });

    return new Response(upstream.body, {
      status: upstream.status,
      headers: { ...cors, 'content-type': upstream.headers.get('content-type') || 'application/json' },
    });
  },
};
