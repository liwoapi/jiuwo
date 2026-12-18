import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APP_ORDER, normalizeAppOrder, moveApp, splitAppPages } from '../src/desktop-layout.js';

test('normalizes saved order, removing unknowns and duplicates while restoring missing apps', () => {
  const result = normalizeAppOrder(['music', 'music', 'not-an-app', 'messages']);
  assert.deepEqual(result.slice(0, 2), ['music', 'messages']);
  assert.equal(result.length, DEFAULT_APP_ORDER.length);
  assert.equal(new Set(result).size, DEFAULT_APP_ORDER.length);
});

test('moves an app before the target, including across desktop pages', () => {
  const result = moveApp(DEFAULT_APP_ORDER, 'phone', 'contacts');
  assert.deepEqual(result.slice(0, 3), ['messages', 'phone', 'contacts']);
  assert.equal(result.length, DEFAULT_APP_ORDER.length);
});

test('splits the ordered apps into pages without losing entries', () => {
  const pages = splitAppPages(DEFAULT_APP_ORDER, 8);
  assert.equal(pages.length, 2);
  assert.equal(pages[0].length, 8);
  assert.equal(pages[1].length, 3);
  assert.deepEqual(pages.flat(), DEFAULT_APP_ORDER);
});
