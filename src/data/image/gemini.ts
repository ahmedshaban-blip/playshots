import type { Settings } from '../../domain/model/types.ts';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

interface ImageBlock {
  type?: string;
  data?: string;
  mime_type?: string;
}

/** Pulls the first generated image out of an Interactions API response. */
export function extractImage(json: unknown): { data: string; mime: string } | null {
  const body = json as { steps?: { type?: string; content?: ImageBlock[] }[]; output_image?: ImageBlock };
  for (const step of body?.steps ?? []) {
    if (step?.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block?.type === 'image' && block.data) return { data: block.data, mime: block.mime_type ?? 'image/png' };
    }
  }
  if (body?.output_image?.data) return { data: body.output_image.data, mime: body.output_image.mime_type ?? 'image/png' };
  return null;
}

export async function generateGemini(prompt: string, settings: Settings, landscape: boolean): Promise<string> {
  const body = {
    model: settings.geminiModel,
    input: prompt,
    response_format: {
      type: 'image',
      aspect_ratio: landscape ? '16:9' : '9:16',
      image_size: settings.geminiSize,
      mime_type: 'image/png',
    },
  };

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': settings.geminiKey.trim() },
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(await describeError(res));
  const json = (await res.json()) as unknown;
  const image = extractImage(json);
  if (!image) throw new Error('Gemini returned no image block');
  return `data:${image.mime};base64,${image.data}`;
}

export async function describeError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const json = JSON.parse(text) as { error?: { message?: string; status?: string } };
    if (json?.error?.message) return `${res.status} · ${json.error.message}`;
  } catch {
    /* not json */
  }
  return `${res.status} · ${text.slice(0, 180) || res.statusText}`;
}
