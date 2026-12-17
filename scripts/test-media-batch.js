const fs = require('node:fs');
const assert = require('node:assert/strict');

const app = fs.readFileSync('app.js', 'utf8');
const start = app.indexOf('async function importMediaBatch(');
const end = app.indexOf('\nasync function mediaExportAll', start);
assert.ok(start >= 0 && end > start, 'media batch helper must exist');
const helper = app.slice(start, end);

function createHarness({ failAt = 0, saveResult = true } = {}) {
  let state = { videos: [{ id: 'existing' }] };
  let writes = 0;
  let saveCalls = 0;
  let renders = 0;
  const deleted = [];
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaPut', 'save', 'render',
    'localStorage', 'mediaDelete', 'KEY',
    helper + ';return {run:importMediaBatch,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => {
      writes++;
      if (failAt && writes === failAt) throw new Error('simulated write failure');
    },
    () => { saveCalls++; return saveResult; },
    () => { renders++; },
    { setItem: (key, value) => stored.push({ key, value }) },
    async id => { deleted.push(id); },
    'JIUWO_TEST_KEY'
  );
  return { api, deleted, stored, counts: () => ({ writes, saveCalls, renders }) };
}

function createPhotoHarness({ saveResult = true, failRenderAt = 0 } = {}) {
  let state = { photos: [{ key: 'desktop_0', name: 'old.jpg', media: true }] };
  let renders = 0;
  const oldBlob = { value: 'old' };
  const media = new Map([['photo_desktop_0', oldBlob]]);
  const stored = [];
  const api = new Function(
    'structuredClone', 'state', 'mediaGet', 'mediaPut', 'save', 'render',
    'localStorage', 'KEY', 'mediaDelete',
    app.slice(app.indexOf('async function setPhotoSlot('), app.indexOf('async function importMediaBatch(')) +
      ';return {run:setPhotoSlot,getState:()=>state}'
  )(
    structuredClone,
    state,
    async id => media.get(id) || null,
    async (id, blob) => { media.set(id, blob); },
    () => saveResult,
    () => { renders++; if (renders === failRenderAt) throw new Error('simulated render failure'); },
    { setItem: (key, value) => stored.push({ key, value }) },
    'JIUWO_TEST_KEY',
    async id => { media.delete(id); }
  );
  return { api, media, oldBlob, stored, renders: () => renders };
}

async function testPhotoSlotReplacement() {
  {
    const h = createPhotoHarness({ saveResult: false });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /照片未能保存/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness({ failRenderAt: 1 });
    await assert.rejects(h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' }), /simulated render failure/);
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'old.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0'), h.oldBlob);
    assert.equal(h.stored.length, 1);
  }
  {
    const h = createPhotoHarness();
    await h.api.run('desktop_0', { name: 'new.jpg' }, { value: 'new' });
    assert.deepEqual(h.api.getState().photos, [{ key: 'desktop_0', name: 'new.jpg', media: true }]);
    assert.equal(h.media.get('photo_desktop_0').value, 'new');
  }
}

async function main() {
  {
    const h = createHarness({ failAt: 2 });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /simulated write failure/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 1, 'only the already-written media item is rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after rollback');
  }
  {
    const h = createHarness({ saveResult: false });
    await assert.rejects(
      h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id),
      /本机存储空间不足/
    );
    assert.deepEqual(h.api.getState().videos, [{ id: 'existing' }]);
    assert.equal(h.deleted.length, 3, 'all newly written media items are rolled back');
    assert.equal(h.stored.length, 1, 'previous state is persisted after quota failure');
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([{}, {}, {}], 'videos', id => ({ id }), id => 'video_' + id), 3);
    assert.equal(h.api.getState().videos.length, 4);
    assert.deepEqual(h.counts(), { writes: 3, saveCalls: 1, renders: 1 });
    assert.equal(h.deleted.length, 0);
  }
  {
    const h = createHarness();
    assert.equal(await h.api.run([], 'videos', id => ({ id }), id => 'video_' + id), 0);
    assert.deepEqual(h.counts(), { writes: 0, saveCalls: 0, renders: 0 });
  }
  await testPhotoSlotReplacement();
  process.stdout.write('PASS media batch and photo slot runtime tests (batch rollback, quota rollback, success, empty batch, photo replace rollback)\\n');
}

main().catch(error => {
  process.stderr.write(error.stack + '\\n');
  process.exitCode = 1;
});
