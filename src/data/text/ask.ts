import type { Settings } from '../../domain/model/types.ts';
import { describeError } from '../image/gemini.ts';
import { callViaProxy, proxyIsSet } from '../image/proxy.ts';

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * One plain-text question to the model the project is already set up with.
 *
 * The picture generator and the copy generator each own their own call; this is the
 * one a text-only job uses, so translating a block does not have to pretend it has a
 * screenshot to send.
 */
export async function askPlain(prompt: string, settings: Settings): Promise<string> {
  const gemini = async (): Promise<string> => {
    const model = settings.textModel.trim() || 'gemini-2.5-flash';
    const res = await fetch(`${GEMINI}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': settings.geminiKey.trim() },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
      }),
    });
    if (!res.ok) throw new Error(await describeError(res));
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join(' ') ?? '';
  };
  const chat = async (base: string, key: string): Promise<string> => {
    const url = `${base.replace(/\/+$/, '')}/chat/completions`;
    const body = {
      model: settings.textModel.trim(),
      max_tokens: 400,
      messages: [
        { role: 'system', content: 'You answer with the translation and nothing else.' },
        { role: 'user', content: prompt },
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
  };
  if (settings.provider === 'gemini') {
    if (!settings.geminiKey.trim()) throw new Error('noKey');
    return gemini();
  }
  if (settings.provider === 'openai') {
    if (!settings.openaiKey.trim()) throw new Error('noKey');
    return chat('https://api.openai.com/v1', settings.openaiKey.trim());
  }
  if (settings.provider === 'compatible') {
    if (!settings.compatKey.trim() || !settings.compatBaseUrl.trim()) throw new Error('noKey');
    return chat(settings.compatBaseUrl, settings.compatKey.trim());
  }
  throw new Error('noProvider');
}
