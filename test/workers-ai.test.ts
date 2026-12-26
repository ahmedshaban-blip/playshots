import test from 'node:test';
import assert from 'node:assert/strict';
import { describeWorkersAi, parseWorkersAi, workersAiUrl } from '../src/domain/rules/workers-ai.ts';

test('the REST route puts the model id after /ai/run/', () => {
  assert.equal(
    workersAiUrl('023e105f4ecef8ad9ca31a8372d0c353', '@cf/black-forest-labs/flux-1-schnell'),
    'https://api.cloudflare.com/client/v4/accounts/023e105f4ecef8ad9ca31a8372d0c353/ai/run/@cf/black-forest-labs/flux-1-schnell',
  );
});

test('the image is read out of result.image as base64 jpeg', () => {
  const image = parseWorkersAi({ result: { image: 'A'.repeat(200) }, success: true });
  assert.equal(image?.mime, 'image/jpeg');
  assert.equal(image?.b64.length, 200);
  assert.equal(parseWorkersAi({ result: { text: 'no image here' } }), null);
});

test('the spent daily allowance is fatal and names the UTC reset', () => {
  const failure = describeWorkersAi(
    429,
    { errors: [{ code: 3036, message: 'You have used up your daily free allocation of 10,000 neurons.' }] },
    new Date('2026-12-26T22:30:00Z'),
  );
  assert.equal(failure.fatal, true);
  assert.match(failure.message, /00:00 UTC/);
  assert.match(failure.message, /about 2 hours/);
});

test('a bad account id and a bad token read differently', () => {
  const account = describeWorkersAi(404, { errors: [{ code: 7003, message: 'Could not route to …' }] });
  const token = describeWorkersAi(401, { errors: [{ code: 10000, message: 'Authentication error' }] });
  assert.match(account.message, /account/i);
  assert.match(token.message, /token/i);
  assert.equal(account.fatal, true);
  assert.equal(token.fatal, true);
});

test('capacity is not fatal, so the batch keeps going', () => {
  const failure = describeWorkersAi(429, { errors: [{ code: 3040, message: 'Capacity temporarily exceeded' }] });
  assert.equal(failure.fatal, false);
});
