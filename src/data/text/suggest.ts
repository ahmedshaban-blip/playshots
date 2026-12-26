import type { Settings } from '../../domain/model/types.ts';
import {
  buildSuggestionPrompt,
  languageOk,
  parseSuggestion,
  splitDataUrl,
  type PromptInput,
  type Suggestion,
} from '../../domain/rules/suggestion.ts';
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
      generationConfig: { temperature: 0.8, maxOutputTokens: 220 },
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
    max_tokens: 220,
    messages: [
      { role: 'system', content: 'You answer with one JSON object and nothing else.' },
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
  const json = (await res.json()) as { choices?: { message?: { content?: string | { text?: string }[] } }[] };
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((part) => part.text ?? '').join(' ');
  return '';
}

/** One suggestion for one screenshot: headline, accent word and badge together. */
export async function suggestText(opts: {
  image: string;
  input: PromptInput;
  settings: Settings;
}): Promise<Suggestion> {
  const { image, input, settings } = opts;
  const prompt = buildSuggestionPrompt(input);

  const ask = async (): Promise<string> => {
    if (settings.provider === 'gemini') {
      if (!settings.geminiKey.trim()) throw new Error('Add the Gemini key in Settings first');
      return askGemini(prompt, image, settings);
    }
    if (settings.provider === 'openai') {
      if (!settings.openaiKey.trim()) throw new Error('Add the OpenAI key in Settings first');
      return askChat(prompt, image, settings, 'https://api.openai.com/v1', settings.openaiKey.trim());
    }
    if (settings.provider === 'compatible') {
      if (!settings.compatKey.trim() || !settings.compatBaseUrl.trim()) throw new Error('Fill the provider fields first');
      return askChat(prompt, image, settings, settings.compatBaseUrl, settings.compatKey.trim());
    }
    throw new Error('Pick a provider in Settings first');
  };

  // The language is guaranteed here, not left to the model's goodwill: a reply
  // in the wrong script is thrown away and asked for again.
  const wanted = input.lang;
  let lastWrong = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const raw = await ask();
    const parsed = parseSuggestion(raw);
    if (!parsed) continue;
    const copy = [parsed.headline, parsed.accent, parsed.badge, ...parsed.pills].join(' ');
    if (languageOk(copy, wanted)) return parsed;
    lastWrong = parsed.headline;
  }
  const name = wanted === 'ar' ? 'Arabic' : 'English';
  throw new Error(
    lastWrong
      ? `The model answered in the wrong language three times (last try: "${lastWrong}"). Nothing was changed. Check the text model, or write the ${name} copy by hand.`
      : 'The model did not answer with JSON. Try again or write it by hand.',
  );
}
