/**
 * The errors no retry can fix. One clear line beats a wall of 429s: the batch
 * stops on the first of these and the fix is named once.
 */
export type BlockKind = 'free-tier-zero' | 'allowance-spent' | 'auth' | 'cors' | '';

export function blockKind(message: string): BlockKind {
  const m = message.toLowerCase();
  if (/limit: 0 (requests|input tokens)|limit: 0 per day/.test(m)) return 'free-tier-zero';
  if (/allowance|neurons|quota|rate limit|\b429\b|exceeded your current/.test(m)) return 'allowance-spent';
  if (/\b401\b|\b403\b|rejected|unauthor|invalid api key|incorrect api key/.test(m)) return 'auth';
  if (/cors|blocked by the browser/.test(m)) return 'cors';
  return '';
}

export function isFatal(kind: BlockKind): boolean {
  return kind === 'free-tier-zero' || kind === 'allowance-spent' || kind === 'auth';
}

const FREE_TIER_ZERO =
  "This Google project has no image allowance at all. The Gemini free tier gives 0 image requests per day, so every image model fails the same way and no retry helps. Free fix: Cloudflare Workers AI (10,000 Neurons a day, no card). Paid fix: link billing to this key's project and prepay $5.";

const ALLOWANCE =
  'The daily allowance for this account is spent. It resets at 00:00 UTC. Nothing will generate until then; the key itself is fine.';

const AUTH = 'The provider rejected the key. Fix it in Settings before generating again.';

const CORS = 'The browser was blocked by the provider (CORS). Add the Worker URL under Proxy in Settings.';

export function adviceFor(kind: BlockKind, provider: string): string {
  if (kind === 'free-tier-zero') return provider === 'gemini' ? FREE_TIER_ZERO : ALLOWANCE;
  if (kind === 'allowance-spent') return ALLOWANCE;
  if (kind === 'auth') return AUTH;
  if (kind === 'cors') return CORS;
  return '';
}
