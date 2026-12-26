export interface Suggestion {
  headline: string;
  accent: string;
  badge: string;
  pills: string[];
}

export interface PromptInput {
  appName: string;
  caption: string;
  accent: string;
  badge: string;
  arabic: boolean;
  usedBadges: string[];
}

export function normalise(text: string): string {
  return text
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function cleanLine(raw: string, max = 52): string {
  const first = raw.split('\n').map((l) => l.trim()).filter(Boolean)[0] ?? '';
  const stripped = first
    .replace(/^[-*•\d.\s]+/, '')
    .replace(/^["'«»“”]+|["'«»“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.،,]$/g, '')
    .trim();
  return stripped.length > max ? `${stripped.slice(0, max - 1).trimEnd()}…` : stripped;
}

/** The accent must exist inside the headline or the highlight cannot find it. */
export function ensureAccent(headline: string, accent: string): string {
  const words = headline.split(/\s+/).filter(Boolean);
  const wanted = normalise(accent);
  if (wanted) {
    for (const size of [3, 2, 1]) {
      for (let i = 0; i + size <= words.length; i++) {
        const slice = words.slice(i, i + size).join(' ');
        if (normalise(slice) === wanted) return slice;
      }
    }
  }
  const longest = words.filter((w) => w.length > 2).sort((a, b) => b.length - a.length)[0];
  return longest ?? words[words.length - 1] ?? '';
}

export function clampBadge(badge: string, maxWords = 2): string {
  return cleanLine(badge, 24)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, maxWords)
    .join(' ');
}

export function clampPills(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split('\n') : [];
  return list
    .map((item) => cleanLine(String(item ?? ''), 44))
    .filter(Boolean)
    .slice(0, 4)
    .map((item) => item.split(/\s+/).slice(0, 5).join(' '));
}

export function buildSuggestionPrompt(input: PromptInput): string {
  const language = input.arabic ? 'Arabic' : 'English';
  const used = input.usedBadges.filter(Boolean).slice(0, 8);
  return [
    `You are writing the text that sits above a phone screenshot on a Google Play listing for "${input.appName || 'this app'}".`,
    'Look at the screenshot and say what the user can actually do on it.',
    `Answer with JSON only: {"headline": string, "accent": string, "badge": string, "pills": string[]}. No prose, no markdown.`,
    `- headline: ONE line in ${language}, at most 40 characters, no ending punctuation.`,
    `- accent: the single word or two-word phrase copied EXACTLY from the headline that deserves the highlight colour.`,
    `- badge: one or two words in ${language} that add a fact, not a slogan.`,
    `- pills: 3 short benefit lines in ${language}, 3 to 5 words each, one per feature visible in the screen.`,
    'Be concrete: name the action or the object visible on screen.',
    'Banned words: seamless, powerful, easy to use, experience, effortless, revolutionary, unlock, elevate, تجربة سلسة, قوية وسهلة, بكل سهولة, تجربة فريدة, اكتشف, استمتع.',
    used.length ? `Do not reuse these badges, they are already on other shots: ${used.join(' / ')}.` : '',
    input.caption.trim() ? `The current headline is "${input.caption.trim()}" — improve it, keep the subject.` : '',
    input.badge.trim() ? `The current badge is "${input.badge.trim()}".` : '',
    input.accent.trim() ? `The current accent word is "${input.accent.trim()}".` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Reads the model answer, tolerating code fences and stray prose around the JSON. */
export function parseSuggestion(raw: string): Suggestion | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const headline = cleanLine(String(obj.headline ?? obj.title ?? ''));
  if (!headline) return null;
  const accent = ensureAccent(headline, String(obj.accent ?? obj.highlight ?? ''));
  const badge = clampBadge(String(obj.badge ?? ''));
  const pills = clampPills(obj.pills);
  return { headline, accent, badge, pills };
}

export function splitDataUrl(dataUrl: string): { mime: string; data: string } {
  const [meta, data] = dataUrl.split(',');
  const mime = meta.slice(5).split(';')[0] || 'image/png';
  return { mime, data: data ?? '' };
}
