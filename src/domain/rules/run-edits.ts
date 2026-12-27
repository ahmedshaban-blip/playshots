import type { TextRun } from '../model/types.ts';

/**
 * Editing one piece of a text block.
 *
 * A block is a list of runs, and the dock works on the piece the user has
 * selected. Everything here is a pure list operation, so the same rules hold for
 * a colour, a weight, a size and a typed character: a piece can only be changed
 * by splitting it at the boundaries of what was selected, and two neighbours with
 * the same style are one piece again.
 */

function sameStyle(a: TextRun, b: TextRun): boolean {
  return (a.weight ?? null) === (b.weight ?? null) && (a.tone ?? null) === (b.tone ?? null) && (a.scale ?? null) === (b.scale ?? null);
}

/** Neighbours with the same style are one piece: the list never grows for free. */
export function mergeRuns(runs: TextRun[]): TextRun[] {
  const out: TextRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = out[out.length - 1];
    if (last && sameStyle(last, run)) {
      out[out.length - 1] = { ...last, text: last.text + run.text };
    } else {
      out.push({ ...run });
    }
  }
  return out;
}

export function runsLength(runs: TextRun[]): number {
  return runs.reduce((n, r) => n + r.text.length, 0);
}

/** The piece a character index falls in, or the last piece when it is past the end. */
export function runAt(runs: TextRun[], index: number): TextRun | null {
  let cursor = 0;
  for (const run of runs) {
    const end = cursor + run.text.length;
    if (index < end || (index === end && run === runs[runs.length - 1])) return run;
    cursor = end;
  }
  return runs[runs.length - 1] ?? null;
}

/** The characters between two caption indexes, copied piece by piece. */
function slice(runs: TextRun[], from: number, to: number): TextRun[] {
  const out: TextRun[] = [];
  let cursor = 0;
  for (const run of runs) {
    const start = cursor;
    const end = cursor + run.text.length;
    cursor = end;
    if (end <= from || start >= to) continue;
    const text = run.text.slice(Math.max(0, from - start), Math.min(run.text.length, to - start));
    if (text) out.push({ ...run, text });
  }
  return out;
}

/**
 * Apply a style to the characters between two indexes, splitting the pieces at
 * the edges of the selection. The rest of the block keeps the style it had.
 */
export function applyToRange(runs: TextRun[], from: number, to: number, patch: Partial<Omit<TextRun, 'text'>>): TextRun[] {
  const total = runsLength(runs);
  const a = Math.max(0, Math.min(from, to, total));
  const b = Math.min(total, Math.max(from, to));
  if (a === b) return runs;
  const out: TextRun[] = [];
  let cursor = 0;
  for (const run of runs) {
    const start = cursor;
    const end = cursor + run.text.length;
    cursor = end;
    if (end <= a || start >= b) {
      out.push({ ...run });
      continue;
    }
    const head = run.text.slice(0, Math.max(0, a - start));
    const middle = run.text.slice(Math.max(0, a - start), Math.min(run.text.length, b - start));
    const tail = run.text.slice(Math.min(run.text.length, Math.max(0, b - start)));
    if (head) out.push({ ...run, text: head });
    if (middle) out.push({ ...run, ...patch, text: middle });
    if (tail) out.push({ ...run, text: tail });
  }
  return mergeRuns(out);
}

/**
 * The whole words a selection touches.
 *
 * A piece is a word or a run of words, never half a word: the layout sets a line
 * by joining its words, so a style boundary inside a word would split it in two.
 * Growing the selection out to the whitespace keeps the text as it reads and is
 * what the eye already treats as selected.
 */
export function wordRange(runs: TextRun[], from: number, to: number): { from: number; to: number } {
  const text = runs.map((r) => r.text).join('');
  let a = Math.max(0, Math.min(from, to));
  let b = Math.min(text.length, Math.max(from, to));
  if (a === b) return { from: a, to: b };
  while (a > 0 && !/\s/.test(text[a - 1])) a -= 1;
  while (b < text.length && !/\s/.test(text[b])) b += 1;
  return { from: a, to: b };
}

/**
 * The same text after a keystroke, keeping the styles the user typed over.
 *
 * The field hands back the whole line after every input, so the change is found
 * by its common prefix and suffix: what was replaced is the middle, and the new
 * characters take the style of the piece they were typed into - the plan's rule
 * that a typed word belongs to the piece next to it. This is what keeps a styled
 * block from losing its styling the first time the user corrects a letter.
 */
export function retextRuns(runs: TextRun[], text: string): TextRun[] {
  const old = runs.map((r) => r.text).join('');
  if (old === text) return runs;
  if (!runs.length) return text ? [{ text, tone: 'ink' }] : [];
  let head = 0;
  while (head < old.length && head < text.length && old[head] === text[head]) head += 1;
  let tail = 0;
  while (tail < old.length - head && tail < text.length - head && old[old.length - 1 - tail] === text[text.length - 1 - tail]) tail += 1;
  const inserted = text.slice(head, text.length - tail);
  const style: TextRun = runAt(runs, head > 0 ? head - 1 : 0) ?? { text: '', tone: 'ink' };
  const out: TextRun[] = [
    ...slice(runs, 0, head),
    ...(inserted ? [{ text: inserted, tone: style.tone, weight: style.weight, scale: style.scale }] : []),
    ...slice(runs, old.length - tail, old.length),
  ];
  return mergeRuns(out);
}
