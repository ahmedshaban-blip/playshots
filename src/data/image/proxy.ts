export interface ProxyCall {
  url: string;
  method?: 'GET' | 'POST';
  key?: string;
  body?: unknown;
}

/**
 * Sends a provider call through the optional Worker (worker/index.js). The key
 * travels with the request and the Worker stores nothing.
 */
export function callViaProxy(proxy: string, call: ProxyCall): Promise<Response> {
  return fetch(proxy.trim().replace(/\/+$/, ''), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ method: 'POST', ...call }),
  });
}

export function proxyIsSet(proxy: string | undefined): boolean {
  return Boolean(proxy && proxy.trim().length > 8);
}
