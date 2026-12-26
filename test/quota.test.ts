import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceFor, blockKind, isFatal } from '../src/domain/rules/quota.ts';

const ZERO = '429 · limit: 0 requests per day on Free Tier. Please upgrade your tier.';

test('the Gemini zero-allowance 429 is recognised as its own case', () => {
  assert.equal(blockKind(ZERO), 'free-tier-zero');
  assert.equal(isFatal('free-tier-zero'), true);
  assert.match(adviceFor('free-tier-zero', 'gemini'), /Cloudflare Workers AI/);
});

test('a spent Cloudflare allowance gets the reset message, not a retry', () => {
  assert.equal(blockKind("Cloudflare's free allowance is spent for today (10,000 Neurons, code 3036)"), 'allowance-spent');
  assert.match(adviceFor('allowance-spent', 'cloudflare'), /00:00 UTC/);
});

test('rejected keys are fatal, CORS and stray failures are not', () => {
  assert.equal(blockKind('401 · Invalid API key'), 'auth');
  assert.equal(blockKind('The provider refused the browser call (CORS)'), 'cors');
  assert.equal(isFatal('cors'), false);
  assert.equal(blockKind('image failed to load'), '');
});
