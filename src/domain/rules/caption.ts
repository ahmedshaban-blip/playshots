export interface Segment {
  text: string;
  accent: boolean;
}

export interface Line {
  segments: Segment[];
  text: string;
}

/**
 * Splits a caption into accent and plain segments. Accent words come either from
 * the separate accent field (matched case-insensitively) or from *asterisks*.
 * A line break is "\n" or "|".
 */
export function captionLines(caption: string, accent: string): Line[] {
  const words = accent.trim().split(/\s+/).filter(Boolean);
  return caption
    .split(/\n|\|/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      const parts = raw.split(/(\*[^*]+\*)/g).filter(Boolean);
      const segments: Segment[] = [];
      for (const part of parts) {
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          segments.push({ text: part.slice(1, -1), accent: true });
          continue;
        }
        segments.push(...splitByWords(part, words));
      }
      return { segments, text: segments.map((s) => s.text).join('') };
    });
}

function splitByWords(text: string, accentWords: string[]): Segment[] {
  if (!accentWords.length) return [{ text, accent: false }];
  const lower = text.toLowerCase();
  const needle = accentWords.join(' ').toLowerCase();
  const at = lower.indexOf(needle);
  if (at < 0) return [{ text, accent: false }];
  const out: Segment[] = [];
  const before = text.slice(0, at);
  const hit = text.slice(at, at + needle.length);
  const after = text.slice(at + needle.length);
  if (before) out.push({ text: before, accent: false });
  out.push({ text: hit, accent: true });
  if (after) out.push({ text: after, accent: false });
  return out;
}

export function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}
