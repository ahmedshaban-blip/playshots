import test from 'node:test';
import assert from 'node:assert/strict';
import { imagesEndpoint, joinUrl, modelsEndpoint, parseImageResponse } from '../src/domain/rules/endpoint.ts';

test('joinUrl normalises slashes on both sides', () => {
  assert.equal(joinUrl('https://openrouter.ai/api/v1/', '/images/generations'), 'https://openrouter.ai/api/v1/images/generations');
  assert.equal(joinUrl(' https://api.together.xyz/v1 ', 'images/generations'), 'https://api.together.xyz/v1/images/generations');
});

test('endpoints follow the OpenAI layout', () => {
  assert.equal(imagesEndpoint('https://api.x.ai/v1'), 'https://api.x.ai/v1/images/generations');
  assert.equal(modelsEndpoint('https://api.deepinfra.com/v1/openai'), 'https://api.deepinfra.com/v1/openai/models');
});

test('parses the images API shape with base64', () => {
  const out = parseImageResponse({ data: [{ b64_json: 'AAA', mime_type: 'image/webp' }] });
  assert.deepEqual(out, { b64: 'AAA', mime: 'image/webp' });
});

test('parses a url-only response', () => {
  assert.deepEqual(parseImageResponse({ data: [{ url: 'https://cdn.example/x.png' }] }), { url: 'https://cdn.example/x.png' });
});

test('parses a chat-completions image block', () => {
  const out = parseImageResponse({
    choices: [{ message: { images: [{ image_url: { url: 'data:image/png;base64,ZZZ' } }] } }],
  });
  assert.deepEqual(out, { b64: 'ZZZ', mime: 'image/png' });
});

test('returns null when there is no image', () => {
  assert.equal(parseImageResponse({ error: { message: 'nope' } }), null);
  assert.equal(parseImageResponse(null), null);
});
