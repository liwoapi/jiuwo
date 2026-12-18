import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PHOTO_BYTES, validatePhoto } from '../src/photo-store.js';

test('accepts a supported image within the size limit', () => {
  assert.deepEqual(validatePhoto({ type: 'image/webp', size: 1024 }), { ok: true, reason: '' });
});

test('rejects non-image files', () => {
  assert.equal(validatePhoto({ type: 'text/plain', size: 10 }).ok, false);
});

test('rejects images larger than 8 MB', () => {
  assert.equal(validatePhoto({ type: 'image/png', size: MAX_PHOTO_BYTES + 1 }).ok, false);
});
