import test from 'node:test';
import assert from 'node:assert/strict';
import { makeZip } from '../src/render/export/zip.ts';

test('zip starts with a local file header and ends with an end-of-central-directory record', () => {
  const zip = makeZip([{ name: 'a.png', data: new Uint8Array([1, 2, 3, 4]) }]);
  const view = new DataView(zip.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(zip.length - 22, true), 0x06054b50);
});

test('entry count and offsets are consistent', () => {
  const entries = [
    { name: '01-phone.png', data: new Uint8Array(10) },
    { name: '02-phone.png', data: new Uint8Array(20) },
  ];
  const zip = makeZip(entries);
  const view = new DataView(zip.buffer);
  const eocd = zip.length - 22;
  assert.equal(view.getUint16(eocd + 8, true), 2);
  assert.equal(view.getUint16(eocd + 10, true), 2);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  assert.equal(centralOffset + centralSize + 22, zip.length);
  assert.equal(view.getUint32(centralOffset, true), 0x02014b50);
});

test('payload bytes survive the round trip', () => {
  const data = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const zip = makeZip([{ name: 'x.png', data }]);
  const at = zip.indexOf(0x89);
  assert.deepEqual(Array.from(zip.slice(at, at + data.length)), Array.from(data));
});
