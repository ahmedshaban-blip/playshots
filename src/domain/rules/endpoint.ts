export interface ImagePayload {
  b64?: string;
  url?: string;
  mime?: string;
}

export function joinUrl(base: string, path: string): string {
  return `${base.trim().replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/** OpenAI-compatible image route: <base>/images/generations */
export function imagesEndpoint(base: string): string {
  return joinUrl(base, 'images/generations');
}

/** Model discovery route used by the connection test: <base>/models */
export function modelsEndpoint(base: string): string {
  return joinUrl(base, 'models');
}

/**
 * Reads an image out of the several shapes OpenAI-compatible providers return:
 * {data:[{b64_json|url}]}, {choices:[{message:{images:[{image_url:{url}}]}}]},
 * or a bare {b64_json|url}.
 */
export function parseImageResponse(json: unknown): ImagePayload | null {
  const body = json as {
    data?: { b64_json?: string; url?: string; mime_type?: string }[];
    choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[];
    b64_json?: string;
    url?: string;
  };
  const first = body?.data?.[0];
  if (first?.b64_json) return { b64: first.b64_json, mime: first.mime_type };
  if (first?.url) return { url: first.url };
  const chatImage = body?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (chatImage) {
    if (chatImage.startsWith('data:')) {
      const [meta, data] = chatImage.split(',');
      return { b64: data, mime: meta.slice(5).replace(';base64', '') };
    }
    return { url: chatImage };
  }
  if (body?.b64_json) return { b64: body.b64_json };
  if (body?.url) return { url: body.url };
  return null;
}

export const CORS_HINT =
  'The provider refused the browser call (CORS). Add the Worker URL in Settings and try again.';
