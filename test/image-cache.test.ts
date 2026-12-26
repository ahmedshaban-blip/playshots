import test from 'node:test';
import assert from 'node:assert/strict';
import { createImageCache } from '../src/render/image-cache.ts';
import { stageImages } from '../src/presentation/features/canvas/stage-args.ts';

type Fake = { naturalWidth: number; onload: (() => void) | null };

/** An image that only finishes loading when the test says so. */
function deferred() {
  const made: { src: string; img: Fake }[] = [];
  const cache = createImageCache((src) => {
    const img: Fake = { naturalWidth: 0, onload: null };
    made.push({ src, img });
    return img as unknown as HTMLImageElement;
  });
  const land = (src: string) => {
    const hit = made.find((m) => m.src === src);
    assert.ok(hit, `no load started for ${src}`);
    hit.img.naturalWidth = 640;
    hit.img.onload?.();
  };
  return { cache, land, made };
}

test('a late image notifies its subscribers and then reads back', () => {
  const { cache, land } = deferred();
  let notified = 0;
  cache.subscribe(() => (notified += 1));

  assert.equal(cache.ensure('shot-1'), null, 'nothing is painted before the bitmap lands');
  assert.equal(cache.get('shot-1'), null);
  assert.equal(notified, 0);

  land('shot-1');

  assert.equal(notified, 1, 'the paint that was made too early has to be redone');
  assert.equal(cache.get('shot-1')?.naturalWidth, 640);
  assert.equal(cache.ensure('shot-1')?.naturalWidth, 640, 'a loaded image is not fetched twice');
});

test('the stage reads the cache when it paints, not when the shot was added', () => {
  const { cache, land } = deferred();
  const srcs = { screen: 'shot-2', background: null, icon: 'icon', frame: 'frame' };

  cache.ensure('shot-2');
  cache.ensure('icon');
  cache.ensure('frame');
  const first = stageImages(srcs, cache.get);
  assert.equal(first.screen, null, 'the paint before the bitmap lands sees nothing');

  land('shot-2');
  const second = stageImages(srcs, cache.get);
  assert.equal(second.screen?.naturalWidth, 640, 'the repaint sees the capture without any pointer event');
});
