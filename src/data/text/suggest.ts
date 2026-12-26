import type { Settings } from '../../domain/model/types.ts';
import { buildHeadlinePrompt, cleanHeadline, splitDataUrl } from '../../domain/rules/headline-prompt.ts';
import { describeError } from '../image/gemini.ts';
import { callViaProxy, proxyIsSet } from '../image/proxy.ts';

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';

async function askGemini(prompt: string, image: string, settings: Settings): Promise<string> {
  const { mime, data } = splitDataUrl(image);
  const model = settings.textModel.trim() || 'gemini-2.5-flash';
  const res = await fetch(`${GEMINI}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': settings.geminiKey.trim() },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime, data } }] }],
      generationConfig: { temperature: 0.8, maxOutputTokens: 120 },
    }),
  });
  if (!res.ok) throw new Error(await describeError(res));
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join(' ') ?? '';
}

async function askChat(prompt: string, image: string, settings: Settings, base: string, key: string): Promise<string> {
  const url = `${base.replace(/\/+$/, '')}/chat/completions`;
  const body = {
    model: settings.textModel.trim(),
    max_tokens: 120,
    messages: [
      { role: 'system', content: 'You write short, concrete app store headlines. One line only.' },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: image } },
        ],
      },
    ],
  };
  const res = proxyIsSet(settings.proxyUrl)
    ? await callViaProxy(settings.proxyUrl, { url, key, body })
    : await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
      }).catch(() => {
        throw new Error('The provider refused the browser call (CORS). Add the Worker URL in Settings.');
      });
  if (!res.ok) throw new Error(await describeError(res));
  const json = (await res.json()) as {
    choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[];
  };
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((part) => part.text ?? '').join(' ');
  return '';
}

/** One suggested headline for one screenshot. Throws with a readable message. */
export async function suggestHeadline(opts: {
  image: string;
  appName: string;
  existing: string;
  arabic: boolean;
  settings: Settings;
}): Promise<string> {
  const { image, appName, existing, arabic, settings } = opts;
  const prompt = buildHeadlinePrompt(appName, existing, arabic);
  let raw = '';

  if (settings.provider === 'gemini') {
    if (!settings.geminiKey.trim()) throw new Error('Add the Gemini key in Settings first');
    raw = await askGemini(prompt, image, settings);
  } else if (settings.provider === 'openai') {
    if (!settings.openaiKey.trim()) throw new Error('Add the OpenAI key in Settings first');
    raw = await askChat(prompt, image, settings, 'https://api.openai.com/v1', settings.openaiKey.trim());
  } else if (settings.provider === 'compatible') {
    if (!settings.compatKey.trim() || !settings.compatBaseUrl.trim()) throw new Error('Fill the provider fields first');
    raw = await askChat(prompt, image, settings, settings.compatBaseUrl, settings.compatKey.trim());
  } else {
    throw new Error('Pick a provider in Settings first');
  }

  const headline = cleanHeadline(raw);
  if (!headline) throw new Error('The model returned an empty line');
  return headline;
}
